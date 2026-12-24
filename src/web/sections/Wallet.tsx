import { motion, MotionConfig } from 'motion/react';
import { type SyntheticEvent, useMemo, useState } from 'react';
import { formatUnits, isAddress, parseEther, toHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { broadcast, type Transfer } from '../../core/broadcast';
import { DEFAULT_NETWORK, type Network, NETWORKS } from '../../core/networks';
import { createRpc, type RpcArgs, RpcError } from '../../core/rpc';
import { walletReads } from '../../core/wallet';
import { LOGOS } from '../logos';
import { Proof } from './Proof';
import { logFlow, message, mixSend, openTunnel, useNet } from '../net';

const KEY = 'quietpipe.testnet-key';

/** Falls back to a key for this page only when storage is blocked. */
const isKey = (value: string | null): value is `0x${string}` => value !== null && /^0x[0-9a-fA-F]{64}$/.test(value);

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

async function sha256(path: string): Promise<`0x${string}`> {
  const bytes = await (await fetch(path)).arrayBuffer();
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

function show(label: string, value: unknown, network: Network): string {
  const hex = String(value);
  if (label.startsWith('Latest block') || label === 'Nonce') return BigInt(hex).toLocaleString('en-US');
  if (label === 'Gas price') return `${formatUnits(BigInt(hex), 9)} gwei`;
  const symbol = label.startsWith('BNB') ? 'BNB' : network.token.symbol;
  return `${formatUnits(BigInt(hex), network.token.decimals)} ${symbol}`;
}

function field(form: FormData, name: string): string {
  const value = form.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

export function Wallet() {
  const { tunnel } = useNet();
  const [network, setNetwork] = useState<Network>(DEFAULT_NETWORK);
  const [account] = useState(() => privateKeyToAccount(loadKey()));
  const [values, setValues] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [quiet, setQuiet] = useState(false);
  const [sent, setSent] = useState<{ hash?: string; status: string }>();

  const request = useMemo(() => {
    const rpc = createRpc({ url: network.rpcUrl, send: mixSend, onFlow: logFlow });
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
  }, [network]);

  async function refresh() {
    setBusy(true);
    setValues({});
    try {
      // Start the tunnel first so its setup time is not billed to the first call.
      await openTunnel();
      for (const read of walletReads(network, account.address)) {
        const value = await request(read).then((v) => show(read.label, v, network), (error: unknown) => {
          // On a quiet route the remaining reads would each wait as long, so stop here.
          return error instanceof RpcError ? message(error) : undefined;
        });
        if (value === undefined) return;
        setValues((current) => ({ ...current, [read.label]: value }));
      }
    } catch {
      // The tunnel status line already says why.
    } finally {
      setBusy(false);
    }
  }

  async function send(transfer: Transfer) {
    setBusy(true);
    setSent({ status: 'Signing here, broadcasting through the mixnet' });
    let hash: `0x${string}` | undefined;
    try {
      const receipt = await broadcast(request, network, account, transfer, (signed) => {
        hash = signed;
        setSent({ hash, status: 'Broadcasting, then waiting for the receipt' });
      });
      const result = receipt.status === 'success' ? 'Confirmed' : 'Reverted';
      setSent({ hash, status: `${result} in block ${receipt.blockNumber.toLocaleString('en-US')}, ${receipt.gasUsed.toLocaleString('en-US')} gas. Receipt read over the mixnet` });
    } catch (error) {
      setSent({ hash, status: message(error) });
    } finally {
      setBusy(false);
    }
  }

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const to = field(form, 'to');
    const amount = field(form, 'amount');
    if (!isAddress(to) || !/^\d+(\.\d{1,18})?$/.test(amount)) {
      setSent({ status: 'Enter a 0x address and an amount such as 0.001' });
      return;
    }
    void send({ to, value: parseEther(amount) });
  }

  const line = { off: 'Not connected. Nothing has been sent', starting: 'Connecting to Nym. This takes 10 to 50 seconds', up: '', failed: '' }[tunnel.status];
  return (
    <section className="desk" id="wallet" aria-labelledby="wallet-title">
      <div className="desk-head">
        <h2 id="wallet-title">Try the wallet on testnet</h2>
        <p>It makes a throwaway key in this browser and sends every request through Nym. If Nym is down, the request fails; it never goes direct</p>
      </div>
      <div className="desk-grid">
        <section className="board" aria-label="Balances">
          <div className="who">
            <img src={LOGOS.bnb} alt="BNB Chain" width="32" height="32" />
            <select aria-label="Network" value={network.id} disabled={busy} onChange={(e) => { setNetwork(NETWORKS.find((n) => n.id === e.target.value) ?? DEFAULT_NETWORK); setValues({}); setSent(undefined); }}>
              {NETWORKS.map((n) => <option key={n.id} value={n.id}>{n.name}{n.testnet ? '' : ' (read only)'}</option>)}
            </select>
            <code>{account.address}</code>
          </div>
          <MotionConfig reducedMotion="user">
            <dl>{walletReads(network, account.address).map(({ label }) => (
              <div key={label}><dt>{label}</dt><dd>{values[label] && <motion.span initial={{ x: 90 }} animate={{ x: 0 }} transition={{ type: 'spring', stiffness: 240, damping: 24 }}>{values[label]}</motion.span>}</dd></div>
            ))}</dl>
          </MotionConfig>
          <div className="go">
            {tunnel.status === 'failed' || quiet
              ? <button type="button" className="send" onClick={() => { location.reload(); }}>Reload and try another route</button>
              : <button type="button" className="send" disabled={busy} onClick={() => void refresh()}>{tunnel.status === 'up' ? 'Read again' : 'Connect and read balances'}</button>}
            <p role="status" className="status">{tunnel.status === 'up' && <img src={LOGOS.nym} alt="" width="26" height="26" />}{' '}{quiet ? 'This Nym route stopped answering. Reload to get a new one; nothing went direct' : tunnel.status === 'up' ? `Connected through Nym in ${(tunnel.setupMs / 1000).toFixed(1)} s` : tunnel.status === 'failed' ? `Could not connect: ${tunnel.error}` : line}</p>
          </div>
        </section>
        <section className="form" aria-labelledby="form-title">
          <h3 id="form-title">Send test BNB</h3>
          {network.testnet ? (
            <form onSubmit={submit}>
              <label>To<input name="to" defaultValue={account.address} spellCheck={false} autoComplete="off" required /></label>
              <label>Amount in {network.chainId === 97 ? 'tBNB' : 'opBNB testnet BNB'}<input name="amount" defaultValue="0.0001" inputMode="decimal" autoComplete="off" required /></label>
              <button type="submit" className="send" disabled={busy}>Send through Nym</button>
              <button type="button" className="plain" disabled={busy} onClick={() => void sha256('./report.json').then((hash) => send({ to: account.address, value: 0n, data: hash }), (e: unknown) => { setSent({ status: message(e) }); })}>Record the report’s hash onchain</button>
            </form>
          ) : <p>Mainnet is read only here. Never send real funds to this address</p>}
          {network.testnet && !sent && values['BNB balance'] === '0 BNB' && <p>This new address has no test BNB, so the chain will refuse a payment. Reading works without it</p>}
          {sent && (
            <p role="status" className="sent">
              {sent.status}
              {sent.hash && <> <a href={`${network.explorer}/tx/${sent.hash}`} rel="noreferrer" target="_blank">View on the explorer (leaves Nym)</a></>}
            </p>
          )}
        </section>
        <Proof />
      </div>
    </section>
  );
}
