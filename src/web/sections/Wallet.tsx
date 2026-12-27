import { type SyntheticEvent, useState } from 'react';
import { isAddress, parseEther } from 'viem';
import { DEFAULT_NETWORK, NETWORKS } from '../../core/networks';
import { field } from '../field';
import { useNet } from '../net';
import type { WalletState } from '../wallet';
import { Choice } from './Choice';
import { Copy } from './Copy';
import { Proof } from './Proof';

const TESTNETS = NETWORKS.filter(({ testnet }) => testnet).map(({ id, name }) => ({ value: id, text: name }));
const FAUCET = 'https://www.bnbchain.org/en/testnet-faucet';

function problemWith(to: string, amount: string): string | undefined {
  if (!isAddress(to)) return 'The recipient is not an address. It is 0x and 40 characters.';
  if (!/^\d+(\.\d{1,18})?$/.test(amount)) return 'The amount needs to be a number such as 0.0001, with at most 18 decimals.';
  return parseEther(amount) === 0n ? 'The amount is zero.' : undefined;
}

export function Wallet({ wallet }: { wallet: WalletState }) {
  const { account, busy, payment } = wallet;
  const { tunnel } = useNet();
  const stuck = wallet.quiet || tunnel.status === 'failed';
  /** Sent, with an outcome nobody has seen yet. */
  const unsettled = payment?.hash !== undefined && !payment.done;
  const [chain, setChain] = useState(DEFAULT_NETWORK.id);
  const [problem, setProblem] = useState<string>();
  const network = NETWORKS.find(({ id }) => id === chain) ?? DEFAULT_NETWORK;

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || stuck) return;
    const form = new FormData(event.currentTarget);
    const [to, amount] = [field(form, 'to'), field(form, 'amount')];
    const wrong = problemWith(to, amount);
    setProblem(wrong);
    if (!wrong && isAddress(to)) void wallet.pay(network, { to, value: parseEther(amount) });
  }

  return (
    <section className="desk wrap" id="pay" aria-labelledby="pay-title">
      <div className="lead">
        <h2 id="pay-title">Send a test payment</h2>
        <p>This browser made a throwaway testnet wallet for you. Fund it for free, then send. Never put real money in it.</p>
      </div>
      <div className="desk-pair">
        <form onSubmit={submit} noValidate>
          <div className="mine">
            <span>Your throwaway wallet</span>
            <code>{account.address}</code>
            <p><Copy text={account.address} label="Copy address" /><a href={FAUCET} target="_blank" rel="noreferrer">Get free test BNB (the faucet sees your IP)</a></p>
          </div>
          <div className="pick"><span>Network</span><Choice name="Network" className="chain" value={chain} options={TESTNETS} onChoose={setChain} /></div>
          <label>To<input name="to" defaultValue={account.address} spellCheck={false} autoComplete="off" /></label>
          <label>Amount in test BNB<input name="amount" defaultValue="0.0001" inputMode="decimal" autoComplete="off" /></label>
          {(problem ?? payment) && (
            <p role="status" className={problem ? 'sent wrong' : 'sent'}>
              {problem ?? payment?.status}
              {payment?.hash && !problem && <> <a href={`${payment.network.explorer}/tx/${payment.hash}`} rel="noreferrer" target="_blank">View on the explorer (it sees your IP)</a></>}
            </p>
          )}
          {stuck
            ? <button type="button" className="solid" onClick={() => { wallet.retry(); }}>Try another route</button>
            : unsettled && <button type="button" className="solid" disabled={busy} onClick={() => void wallet.checkPayment()}>Check for the receipt</button>}
          {!stuck && <button type="submit" className={unsettled ? 'quiet' : 'solid'} disabled={busy}>{busy ? 'Working' : unsettled ? 'Send another payment' : 'Send through Nym'}</button>}
        </form>
        <Proof />
      </div>
    </section>
  );
}
