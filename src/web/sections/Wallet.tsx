import { motion, MotionConfig } from 'motion/react';
import { type SyntheticEvent, useMemo, useState } from 'react';
import { createPublicClient, createWalletClient, custom, defineChain, formatUnits, isAddress, parseEther, toHex } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { DEFAULT_NETWORK, type Network, NETWORKS } from '../../core/networks';
import { createRpc } from '../../core/rpc';
import { walletReads } from '../../core/wallet';
import { logFlow, message, mixSend, openTunnel, useNet } from '../net';

/** Signing needs only the id and the gas currency; `viem/chains` would ship every chain. */
const chainFor = (network: Network) =>
  defineChain({ id: network.chainId, name: network.name, nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 }, rpcUrls: { default: { http: [network.rpcUrl] } } });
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
  const [sent, setSent] = useState<{ hash?: string; status: string }>();

  const request = useMemo(() => createRpc({ url: network.rpcUrl, send: mixSend, onFlow: logFlow }), [network]);

  async function refresh() {
    setBusy(true);
    setValues({});
    try {
      // Start the tunnel first so its setup time is not billed to the first call.
      await openTunnel();
      for (const read of walletReads(network, account.address)) {
        const value = await request(read).then((v) => show(read.label, v, network), message);
        setValues((current) => ({ ...current, [read.label]: value }));
      }
    } catch {
      // The tunnel status line already says why.
    } finally {
      setBusy(false);
    }
  }

  async function broadcast(to: `0x${string}`, value: bigint, data?: `0x${string}`) {
    setBusy(true);
    setSent({ status: 'Signing here, broadcasting through the mixnet' });
    let hash: `0x${string}` | undefined;
    try {
      const chain = chainFor(network);
      const transport = custom({ request }, { retryCount: 0 });
      hash = await createWalletClient({ account, chain, transport }).sendTransaction({ to, value, data });
      setSent({ hash, status: 'Broadcast. Waiting for the receipt' });
      const receipt = await createPublicClient({ chain, transport, pollingInterval: 4000 }).waitForTransactionReceipt({ hash });
      setSent({ hash, status: receipt.status === 'success' ? `Confirmed in block ${receipt.blockNumber}` : 'Reverted' });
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
    void broadcast(to, parseEther(amount));
  }

  return (
    <section id="wallet" aria-labelledby="wallet-title">
      <div>
      <h2 id="wallet-title">A wallet that only speaks through the mixnet</h2>
      <p className="lede">A throwaway testnet key, made in this browser. Every read and broadcast goes through Nym, or it fails. There is no direct fallback.</p>
      <div className="bar">
        <label>
          Network
          <select value={network.id} disabled={busy} onChange={(e) => { setNetwork(NETWORKS.find((n) => n.id === e.target.value) ?? DEFAULT_NETWORK); setValues({}); setSent(undefined); }}>
            {NETWORKS.map((n) => (
              <option key={n.id} value={n.id}>
                {n.name}
                {n.testnet ? '' : ' (read only)'}
              </option>
            ))}
          </select>
        </label>
        <button type="button" className="primary" disabled={busy || tunnel.status === 'failed'} onClick={() => void refresh()}>
          {tunnel.status === 'up' ? 'Read balances' : 'Start tunnel and read'}
        </button>
        <p role="status" className={`status ${tunnel.status}`}>
          {tunnel.status === 'off' && 'Tunnel off. Nothing has been sent.'}
          {tunnel.status === 'starting' && 'Building the tunnel, usually 5 to 30 s'}
          {tunnel.status === 'up' && `Tunnel up after ${(tunnel.setupMs / 1000).toFixed(1)} s`}
          {tunnel.status === 'failed' && `Tunnel failed: ${tunnel.error}`}
        </p>
        {tunnel.status === 'failed' && (
          <button type="button" onClick={() => { location.reload(); }}>
            Reload for a new circuit
          </button>
        )}
      </div>
      <p className="address">
        <span>Address</span> <code>{account.address}</code>
      </p>
      </div>
      <div>
      <MotionConfig reducedMotion="user">
        <dl className="reads">
          {walletReads(network, account.address).map(({ label }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {values[label] ? (
                  <motion.span initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }}>
                    {values[label]}
                  </motion.span>
                ) : (
                  <span className="muted">not read</span>
                )}
              </dd>
            </div>
          ))}
        </dl>
      </MotionConfig>
      {network.testnet && values['BNB balance'] === '0 BNB' && (
        <p className="muted">This address holds no test BNB, so a send will be refused by the chain. Reading and the proof below work without funds.</p>
      )}
      {network.testnet ? (
        <form onSubmit={submit}>
          <label>
            To
            <input name="to" defaultValue={account.address} spellCheck={false} autoComplete="off" required />
          </label>
          <label>
            Amount ({network.chainId === 97 ? 'tBNB' : 'opBNB testnet BNB'})
            <input name="amount" defaultValue="0.0001" inputMode="decimal" autoComplete="off" required />
          </label>
          <button type="submit" disabled={busy}>
            Send over mixnet
          </button>
          <button type="button" disabled={busy} onClick={() => void sha256('./report.json').then((hash) => broadcast(account.address, 0n, hash), (e: unknown) => { setSent({ status: message(e) }); })}>
            Anchor the report hash
          </button>
        </form>
      ) : (
        <p className="muted">Mainnet is read only here. Never send real funds to this address.</p>
      )}
      {sent && (
        <p role="status" className="sent">
          {sent.status}
          {sent.hash && (
            <>
              {'. '}
              <a href={`${network.explorer}/tx/${sent.hash}`} rel="noreferrer" target="_blank">
                View the transaction
              </a>
            </>
          )}
        </p>
      )}
      </div>
    </section>
  );
}
