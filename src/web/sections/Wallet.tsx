import { type SyntheticEvent, useState } from 'react';
import { isAddress, parseEther, toHex } from 'viem';
import { DEFAULT_NETWORK, NETWORKS } from '../../core/networks';
import { TRANSACTIONS } from '../data';
import { LOGOS } from '../logos';
import { message } from '../net';
import { field, type WalletState } from '../wallet';
import { Choice } from './Choice';
import { Copy } from './Copy';
import { Proof } from './Proof';

const TESTNETS = NETWORKS.filter(({ testnet }) => testnet).map(({ id, name }) => ({ value: id, text: name }));
const FAUCET = 'https://www.bnbchain.org/en/testnet-faucet';

async function sha256(path: string): Promise<`0x${string}`> {
  const bytes = await (await fetch(path)).arrayBuffer();
  return toHex(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)));
}

export function Wallet({ wallet }: { wallet: WalletState }) {
  const { account, busy, payment } = wallet;
  const [chain, setChain] = useState(DEFAULT_NETWORK.id);
  const [problem, setProblem] = useState<string>();
  const network = NETWORKS.find(({ id }) => id === chain) ?? DEFAULT_NETWORK;

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const to = field(form, 'to');
    const amount = field(form, 'amount');
    const valid = isAddress(to) && /^\d+(\.\d{1,18})?$/.test(amount);
    setProblem(valid ? undefined : 'Needs a 0x address and an amount such as 0.0001.');
    if (valid) void wallet.pay(network, { to, value: parseEther(amount) });
  }

  async function recordReport() {
    setProblem(undefined);
    try {
      await wallet.pay(network, { to: account.address, value: 0n, data: await sha256('./report.json') });
    } catch (error) {
      setProblem(message(error));
    }
  }

  return (
    <section className="desk wrap" id="wallet" aria-labelledby="wallet-title">
      <div className="lead">
        <h2 id="wallet-title">Send a test payment</h2>
        <p>This browser made a throwaway wallet for you. Everything the wallet sends goes through Nym; if Nym is down, the payment fails.</p>
      </div>
      <div className="desk-pair">
        <form onSubmit={submit} noValidate>
          <div className="mine">
            <span>Your throwaway wallet</span>
            <code>{account.address}</code>
            <p><Copy text={account.address} label="Copy address" /><a href={FAUCET} target="_blank" rel="noreferrer">Get free test BNB (leaves Nym, sees your IP)</a></p>
          </div>
          <div className="pick"><span>Network</span><Choice name="Network" className="chain" value={chain} options={TESTNETS} onChoose={setChain} /></div>
          <label>To<input name="to" defaultValue={account.address} spellCheck={false} autoComplete="off" /></label>
          <label>Amount in test BNB<input name="amount" defaultValue="0.0001" inputMode="decimal" autoComplete="off" /></label>
          <button type="submit" className="solid" disabled={busy}>Send through Nym</button>
          <button type="button" className="plain" disabled={busy} onClick={() => void recordReport()}>Record our speed report’s hash onchain instead</button>
          {(problem ?? payment) && (
            <p role="status" className="sent">
              {problem ?? payment?.status}
              {payment?.hash && !problem && <> <a href={`${payment.explorer}/tx/${payment.hash}`} rel="noreferrer" target="_blank">View on the explorer (leaves Nym, sees your IP)</a></>}
            </p>
          )}
          {problem === undefined && payment?.empty && <a className="solid" href={FAUCET} target="_blank" rel="noreferrer">Get free test BNB (leaves Nym)</a>}
        </form>
        <Proof />
      </div>
      <div className="done">
        <p><img src={LOGOS.bnb} alt="" width="20" height="20" />Four payments we sent this way on BSC testnet, 26 December 2026</p>
        <ul>
          {TRANSACTIONS.map(({ name, block, hash }) => (
            <li key={hash}><a href={`${DEFAULT_NETWORK.explorer}/tx/${hash}`} target="_blank" rel="noreferrer"><b>{name}</b><code>block {block}</code></a></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
