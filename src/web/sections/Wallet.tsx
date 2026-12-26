import { type SyntheticEvent, useState } from 'react';
import { isAddress, parseEther, toHex } from 'viem';
import { DEFAULT_NETWORK, NETWORKS } from '../../core/networks';
import { message } from '../net';
import { field, type WalletState } from '../wallet';
import { Proof } from './Proof';

const TESTNETS = NETWORKS.filter((network) => network.testnet);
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
        <p>This browser made a throwaway wallet for it. The wallet sends every request through Nym; if Nym is down, the payment fails. The faucet and explorer links open outside Nym, so those sites see your IP.</p>
      </div>
      <div className="desk-pair">
        <section className="form" aria-labelledby="form-title">
          <h3 id="form-title">From your throwaway wallet</h3>
          <p><code>{account.address}</code> <a href={FAUCET} target="_blank" rel="noreferrer">Get free test BNB (leaves Nym)</a></p>
          <form onSubmit={submit} noValidate>
            <label>Network<select value={chain} disabled={busy} onChange={(e) => { setChain(e.target.value as typeof chain); }}>{TESTNETS.map((n) => <option key={n.id} value={n.id}>{n.name}</option>)}</select></label>
            <label>To<input name="to" defaultValue={account.address} spellCheck={false} autoComplete="off" /></label>
            <label>Amount in test BNB<input name="amount" defaultValue="0.0001" inputMode="decimal" autoComplete="off" /></label>
            <button type="submit" className="solid" disabled={busy}>Send through Nym</button>
            <button type="button" className="plain" disabled={busy} onClick={() => void recordReport()}>Record the speed report’s hash onchain</button>
          </form>
          {(problem ?? payment) && (
            <p role="status" className="sent">
              {problem ?? payment?.status}
              {payment?.hash && !problem && <> <a href={`${payment.explorer}/tx/${payment.hash}`} rel="noreferrer" target="_blank">View on the explorer (leaves Nym)</a></>}
            </p>
          )}
        </section>
        <Proof />
      </div>
    </section>
  );
}
