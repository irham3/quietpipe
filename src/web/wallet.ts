import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BaseError, formatUnits } from 'viem';
import { generatePrivateKey, type PrivateKeyAccount, privateKeyToAccount } from 'viem/accounts';
import { broadcast, type Transfer } from '../core/broadcast';
import { ECHO_URL, type Network } from '../core/networks';
import { createRpc, type FetchLike, type RpcArgs, RpcError } from '../core/rpc';
import { walletReads } from '../core/wallet';
import { type Ask, handOver, takeAsk } from './handoff';
import { logFlow, message, mixSend, nativeFetch, openTunnel } from './net';
import { onLookupCleared, saveLookup, savePayment, savedLookup, savedPayment } from './saved';

const KEY = 'quietpipe.testnet-key';
/** First answers have taken up to 38 s, so a route silent for this long is dead. */
const READ_LIMIT = 60_000;
const REFRESH_EVERY = 60_000;
/** How many dead routes the page replaces by itself before it asks. */
const MAX_TRIES = 2;
const isKey = (value: string | null): value is `0x${string}` => value !== null && /^0x[0-9a-fA-F]{64}$/.test(value);

/** Falls back to a key for this page only when storage is blocked. */
function loadKey(): `0x${string}` {
  try {
    const saved = localStorage.getItem(KEY);
    if (isKey(saved)) return saved;
    const key = generatePrivateKey();
    localStorage.setItem(KEY, key);
    return key;
  } catch {
    return generatePrivateKey();
  }
}

/** Six decimals are plenty to read, and two for large amounts. Anything smaller is shown as such. */
function amount(value: bigint, decimals: number): string {
  const number = Number(formatUnits(value, decimals));
  return number > 0 && number < 0.000001 ? '<0.000001' : number.toLocaleString('en-US', { maximumFractionDigits: number < 1000 ? 6 : 2 });
}

function show(label: string, value: unknown, network: Network): string {
  const number = BigInt(String(value));
  if (label === 'Latest block' || label === 'Nonce') return number.toLocaleString('en-US');
  if (label === 'Gas price') return `${formatUnits(number, 9)} gwei`;
  return label === 'BNB balance' ? `${amount(number, 18)} BNB` : `${amount(number, network.token.decimals)} ${network.token.symbol}`;
}

export async function sourceIp(send: typeof mixSend): Promise<string> {
  const ip = (await (await send(ECHO_URL, { signal: AbortSignal.timeout(READ_LIMIT) })).text()).trim();
  if (!/^[0-9a-f.:]{3,45}$/i.test(ip)) throw new Error('the test server did not answer with an IP address');
  return ip;
}

/** One question and its answer, as the bytes the server handles. Times count from the first request. */
export interface Exchange { label: string; request: string; sentAt: number; response?: string; gotAt?: number; value?: string }
export interface Lookup {
  run: number;
  address: `0x${string}`;
  network: Network;
  exchanges: Exchange[];
  ip?: string;
  /** How many silent routes came before this one. */
  tries?: number;
  /** When the last answer arrived. Missing until all of them have. */
  at?: string;
}
export interface Payment { network: Network; status: string; hash?: `0x${string}`; done?: boolean; empty?: boolean }

export interface WalletState {
  account: PrivateKeyAccount;
  busy: boolean;
  /** The route stopped answering. Only a reload brings a new one. */
  quiet: boolean;
  lookup?: Lookup;
  ownIp?: string;
  payment?: Payment;
  look: (network: Network, address: `0x${string}`) => void;
  forget: () => void;
  /** Reloads the page for another route, and asks there: for `next`, or for the lookup that was cut short. */
  retry: (next?: Omit<Ask, 'tries'>) => void;
  revealOwnIp: () => Promise<void>;
  pay: (network: Network, transfer: Transfer) => Promise<void>;
  /** Looks for the receipt of a payment whose outcome is still open. */
  checkPayment: () => Promise<void>;
}

/** Asks for every read in turn. Resolves to false when the route went quiet on the way. */
async function readAll(network: Network, address: `0x${string}`, report: (exchanges: Exchange[]) => void): Promise<boolean> {
  const started = performance.now();
  const clock = () => Math.round(performance.now() - started);
  let exchanges: Exchange[] = [];
  const change = (label: string, next: Partial<Exchange>) => {
    exchanges = exchanges.map((e) => (e.label === label ? { ...e, ...next } : e));
    report(exchanges);
  };
  for (const read of walletReads(network, address)) {
    const { label } = read;
    // Keeps the exact bodies, so the page can show what the server handled.
    const recorded: FetchLike = async (url, init) => {
      exchanges = [...exchanges, { label, request: typeof init?.body === 'string' ? init.body : '', sentAt: clock() }];
      report(exchanges);
      const reply = await mixSend(url, init);
      const response = await reply.text();
      change(label, { response, gotAt: clock() });
      return new Response(response, { status: reply.status });
    };
    try {
      const value = await createRpc({ url: network.rpcUrl, send: recorded, onFlow: logFlow, timeoutMs: READ_LIMIT })(read);
      change(label, { value: show(label, value, network) });
    } catch (error) {
      // An RPC error is still an answer. Anything else means the route went quiet.
      if (!(error instanceof RpcError)) return false;
      change(label, { value: message(error) });
    }
  }
  return true;
}

export function useWallet(): WalletState {
  const [account] = useState(() => privateKeyToAccount(loadKey()));
  const [busy, setBusy] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [lookup, setLookup] = useState(savedLookup);
  const [ownIp, setOwnIp] = useState<string>();
  const [payment, setPayment] = useState(savedPayment);
  const cutShort = useRef<Ask>(undefined);
  /** Counts lookups and clears, so an older one that is still running can tell it was replaced. */
  const turn = useRef(0);
  const refreshing = useRef(false);

  const requestOn = useMemo(() => (network: Network) => {
    const rpc = createRpc({ url: network.rpcUrl, send: mixSend, onFlow: logFlow });
    return async (args: RpcArgs) => {
      try {
        const result = await rpc(args);
        setQuiet(false);
        return result;
      } catch (error) {
        setQuiet(!(error instanceof RpcError));
        throw error;
      }
    };
  }, []);

  const retry = useCallback((next?: Omit<Ask, 'tries'>) => {
    const ask = next ? { ...next, tries: 0 } : cutShort.current;
    if (ask) handOver(ask);
    window.location.reload();
  }, []);

  /** `refresh` keeps the last answers on screen until every new one is in. */
  const ask = useCallback(async ({ network, address, tries }: Ask, refresh = false) => {
    const mine = ++turn.current;
    const current = () => turn.current === mine;
    if (refresh) refreshing.current = true;
    else setBusy(true);
    setLookup((last) => (refresh && last ? last : { run: (last?.run ?? 0) + 1, network, address, tries, exchanges: [] }));
    try {
      // Start the tunnel first so its setup time is not billed to the first call.
      await openTunnel();
      const host = new URL(ECHO_URL).host;
      // Asked alongside: the lookup does not depend on the test server.
      const seen = sourceIp(mixSend).then(
        (ip) => {
          logFlow({ label: 'source IP', host, route: 'mixnet', ms: 0, ok: true });
          if (!refresh && current()) setLookup((last) => last && { ...last, ip });
          return ip;
        },
        () => {
          logFlow({ label: 'source IP', host, route: 'mixnet', ms: 0, ok: false });
          return undefined;
        },
      );
      let answers: Exchange[] = [];
      const answered = await readAll(network, address, (exchanges) => {
        answers = exchanges;
        if (!refresh && current()) setLookup((last) => last && { ...last, exchanges });
      });
      if (!answered) throw new Error('the route went quiet');
      const ip = await seen;
      const at = new Date().toISOString();
      // Cleared or replaced in the meantime: then these answers must not come back.
      if (!current()) return;
      setLookup((last) => last && { run: last.run + (refresh ? 1 : 0), network, address, exchanges: answers, ip, at });
      setQuiet(false);
    } catch {
      if (!current()) return;
      setQuiet(true);
      if (refresh) return;
      cutShort.current = { network, address, tries: tries + 1 };
      // Without a connection every route fails, so another one would not help.
      if (tries < MAX_TRIES && navigator.onLine) retry();
    } finally {
      if (refresh) refreshing.current = false;
      else setBusy(false);
    }
  }, [retry]);

  // An address handed over by the landing page, or by this page before it changed routes.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      const handed = takeAsk();
      if (handed) void ask(handed);
    });
    return () => { window.clearTimeout(timer); };
  }, [ask]);

  useEffect(() => {
    if (lookup?.at) saveLookup(lookup);
  }, [lookup]);

  // Answers age, so they are read again while someone is looking. Only on a route that is already open.
  const { run, at, network, address } = lookup ?? {};
  useEffect(() => {
    if (!run || !at || busy || quiet || !network || !address) return;
    const timer = window.setInterval(() => {
      if (!document.hidden && !refreshing.current) void ask({ network, address, tries: 0 }, true);
    }, REFRESH_EVERY);
    return () => { window.clearInterval(timer); };
  }, [run, at, busy, quiet, network, address, ask]);

  const forget = useCallback(() => {
    turn.current += 1;
    saveLookup(undefined);
    setLookup(undefined);
  }, []);

  // Cleared in another tab: this one would otherwise save it again with its next refresh.
  useEffect(() => onLookupCleared(forget), [forget]);

  async function revealOwnIp() {
    const host = new URL(ECHO_URL).host;
    try {
      const ip = await sourceIp(nativeFetch);
      logFlow({ label: 'source IP', host, route: 'clearnet', reason: 'Direct baseline you asked for.', ms: 0, ok: true });
      setOwnIp(ip);
    } catch (error) {
      console.warn('Direct check failed:', message(error));
      setOwnIp('not known, ipify.org did not answer');
    }
  }

  /** A payment is kept once it has a hash. Without one, nothing left the page. */
  function update(next: Payment) {
    if (next.hash) savePayment(next);
    setPayment(next);
  }

  async function pay(network: Network, transfer: Transfer) {
    let hash: `0x${string}` | undefined;
    const earlier = payment?.hash && !payment.done ? payment : undefined;
    // A payment that never left must not hide an earlier one that is still on its way.
    const notSent = (reason: string, empty?: boolean) => {
      savePayment(earlier);
      setPayment(earlier ? { ...earlier, status: `Not sent. ${reason} Your earlier payment is not in a block yet` } : { network, empty, status: `Not sent. ${reason}` });
    };
    setBusy(true);
    update({ network, status: 'Opening a Nym route, then checking the balance. This can take a minute' });
    try {
      await openTunnel();
      const request = requestOn(network);
      const balance = BigInt(String(await request({ method: 'eth_getBalance', params: [account.address, 'latest'] })));
      if (balance === 0n) {
        notSent('This wallet has no test BNB yet.', true);
        return;
      }
      if (transfer.value >= balance) {
        notSent(`The wallet has ${amount(balance, 18)} test BNB, and the network fee comes out of it too.`);
        return;
      }
      const receipt = await broadcast(request, network, account, transfer, (signed) => {
        hash = signed;
        update({ network, hash, status: 'Signed here and sent through Nym. Waiting for a block' });
      });
      update({ network, hash, done: true, status: outcome(receipt) });
    } catch (error) {
      console.warn('Payment:', message(error));
      if (hash && !(error instanceof RpcError)) {
        update({ network, hash, status: 'Sent, but not seen in a block yet. Check for the receipt before you send again' });
        return;
      }
      // Without a hash nothing was sent, and an RPC error after one means the network refused it.
      const reason = error instanceof RpcError || error instanceof BaseError ? message(error).replace(/\.$/, '') : 'This Nym route went silent, so try another';
      notSent(`${reason}.`);
    } finally {
      setBusy(false);
    }
  }

  async function checkPayment() {
    if (!payment?.hash) return;
    const { network, hash } = payment;
    setBusy(true);
    setPayment({ ...payment, status: 'Asking for the receipt through Nym' });
    try {
      await openTunnel();
      const receipt = (await requestOn(network)({ method: 'eth_getTransactionReceipt', params: [hash] })) as { status: string; blockNumber: string } | null;
      update(receipt ? { network, hash, done: true, status: outcome({ status: receipt.status === '0x1' ? 'success' : 'reverted', blockNumber: BigInt(receipt.blockNumber) }) } : { ...payment, status: 'Not in a block yet. Check again in a minute' });
    } catch (error) {
      console.warn('Receipt:', message(error));
      setPayment({ ...payment, status: 'No answer from the server. Your payment is unchanged, so check again' });
    } finally {
      setBusy(false);
    }
  }

  const look = (on: Network, of: `0x${string}`) => { void ask({ network: on, address: of, tries: 0 }); };
  return { account, busy, quiet, lookup, ownIp, payment, look, forget, retry, revealOwnIp, pay, checkPayment };
}

const outcome = ({ status, blockNumber }: { status: 'success' | 'reverted'; blockNumber: bigint }) => `${status === 'success' ? 'Confirmed' : 'Reverted'} in block ${blockNumber.toLocaleString('en-US')}`;
