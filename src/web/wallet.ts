import { useMemo, useState } from 'react';
import { formatUnits } from 'viem';
import { generatePrivateKey, type PrivateKeyAccount, privateKeyToAccount } from 'viem/accounts';
import { broadcast, type Transfer } from '../core/broadcast';
import { ECHO_URL, type Network } from '../core/networks';
import { createRpc, type FetchLike, type RpcArgs, RpcError } from '../core/rpc';
import { walletReads } from '../core/wallet';
import { logFlow, message, mixSend, nativeFetch, openTunnel } from './net';

const KEY = 'quietpipe.testnet-key';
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

/** Six decimals are plenty to read; anything smaller is shown as such. */
function amount(value: bigint, decimals: number): string {
  const number = Number(formatUnits(value, decimals));
  return number > 0 && number < 0.000001 ? '<0.000001' : number.toLocaleString('en-US', { maximumFractionDigits: 6 });
}

function show(label: string, value: unknown, network: Network): string {
  const number = BigInt(String(value));
  if (label === 'Latest block' || label === 'Nonce') return number.toLocaleString('en-US');
  if (label === 'Gas price') return `${formatUnits(number, 9)} gwei`;
  return label === 'BNB balance' ? `${amount(number, 18)} BNB` : `${amount(number, network.token.decimals)} ${network.token.symbol}`;
}

export async function sourceIp(send: typeof mixSend): Promise<string> {
  const ip = (await (await send(ECHO_URL)).text()).trim();
  if (!/^[0-9a-f.:]{3,45}$/i.test(ip)) throw new Error('the test server did not answer with an IP address');
  return ip;
}

/** The trimmed text of one form field. */
export function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

/** One question and its answer, as the bytes the server handles. Times count from the first request. */
export interface Exchange { label: string; request: string; sentAt: number; response?: string; gotAt?: number; value?: string }
export interface Lookup { run: number; address: `0x${string}`; network: Network; exchanges: Exchange[]; ip?: string }
export interface Payment { status: string; hash?: string; done?: boolean; empty?: boolean; explorer: string }

export interface WalletState {
  account: PrivateKeyAccount;
  busy: boolean;
  /** The route stopped answering. Only a reload brings a new one. */
  quiet: boolean;
  lookup?: Lookup;
  ownIp?: string;
  payment?: Payment;
  look: (network: Network, address: `0x${string}`) => Promise<void>;
  revealOwnIp: () => Promise<void>;
  pay: (network: Network, transfer: Transfer) => Promise<void>;
}

export function useWallet(): WalletState {
  const [account] = useState(() => privateKeyToAccount(loadKey()));
  const [busy, setBusy] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [lookup, setLookup] = useState<Lookup>();
  const [ownIp, setOwnIp] = useState<string>();
  const [payment, setPayment] = useState<Payment>();

  const requestOn = useMemo(() => (network: Network, send: FetchLike = mixSend) => {
    const rpc = createRpc({ url: network.rpcUrl, send, onFlow: logFlow });
    return async (args: RpcArgs) => {
      try {
        const result = await rpc(args);
        setQuiet(false);
        return result;
      } catch (error) {
        // An RPC error is still an answer. Anything else means the route went quiet.
        setQuiet(!(error instanceof RpcError));
        throw error;
      }
    };
  }, []);

  async function look(network: Network, address: `0x${string}`) {
    setBusy(true);
    setLookup((last) => ({ run: (last?.run ?? 0) + 1, network, address, exchanges: [] }));
    try {
      // Start the tunnel first so its setup time is not billed to the first call.
      await openTunnel();
      const host = new URL(ECHO_URL).host;
      await sourceIp(mixSend).then(
        (ip) => {
          logFlow({ label: 'source IP', host, route: 'mixnet', ms: 0, ok: true });
          setLookup((current) => current && { ...current, ip });
        },
        // The lookup itself does not depend on the test server.
        () => { logFlow({ label: 'source IP', host, route: 'mixnet', ms: 0, ok: false }); },
      );
      const started = performance.now();
      const clock = () => Math.round(performance.now() - started);
      const update = (label: string, change: Partial<Exchange>) => {
        setLookup((current) => current && { ...current, exchanges: current.exchanges.map((e) => (e.label === label ? { ...e, ...change } : e)) });
      };
      for (const read of walletReads(network, address)) {
        const { label } = read;
        // Keeps the exact bodies, so the page can show what the server handled.
        const recorded: FetchLike = async (url, init) => {
          const request = typeof init?.body === 'string' ? init.body : '';
          setLookup((current) => current && { ...current, exchanges: [...current.exchanges, { label, request, sentAt: clock() }] });
          const reply = await mixSend(url, init);
          const response = await reply.text();
          update(label, { response, gotAt: clock() });
          return new Response(response, { status: reply.status });
        };
        const value = await requestOn(network, recorded)(read).then((v) => show(label, v, network), (error: unknown) => {
          // On a quiet route the remaining reads would each wait as long, so stop here.
          return error instanceof RpcError ? message(error) : undefined;
        });
        if (value === undefined) return;
        update(label, { value });
      }
    } catch {
      // The tunnel status line already says why.
    } finally {
      setBusy(false);
    }
  }

  async function revealOwnIp() {
    const host = new URL(ECHO_URL).host;
    try {
      const ip = await sourceIp(nativeFetch);
      logFlow({ label: 'source IP', host, route: 'clearnet', reason: 'Direct baseline you asked for.', ms: 0, ok: true });
      setOwnIp(ip);
    } catch (error) {
      setOwnIp(`unknown (${message(error)})`);
    }
  }

  async function pay(network: Network, transfer: Transfer) {
    const { explorer } = network;
    let hash: `0x${string}` | undefined;
    setBusy(true);
    setPayment({ explorer, status: 'Connecting to Nym, then checking the balance' });
    try {
      await openTunnel();
      const request = requestOn(network);
      const balance = BigInt(String(await request({ method: 'eth_getBalance', params: [account.address, 'latest'] })));
      if (balance === 0n) {
        setPayment({ explorer, empty: true, status: 'Not sent. This wallet has no test BNB yet.' });
        return;
      }
      const receipt = await broadcast(request, network, account, transfer, (signed) => {
        hash = signed;
        setPayment({ explorer, hash, status: 'Signed here and sent through Nym. Waiting for a block' });
      });
      const result = receipt.status === 'success' ? 'Confirmed' : 'Reverted';
      setPayment({ explorer, hash, done: true, status: `${result} in block ${receipt.blockNumber.toLocaleString('en-US')}` });
    } catch (error) {
      setPayment({ explorer, hash, status: message(error) });
    } finally {
      setBusy(false);
    }
  }

  return { account, busy, quiet, lookup, ownIp, payment, look, revealOwnIp, pay };
}

