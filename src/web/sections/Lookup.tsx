import { CaretDownIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { type SyntheticEvent, useEffect, useRef, useState } from 'react';
import { getAddress, isAddress } from 'viem';
import { BY_USE, DEFAULT_NETWORK, MAINNET, NETWORKS, type Network } from '../../core/networks';
import { FLOWS, ms } from '../data';
import { field } from '../field';
import { LOGOS } from '../logos';
import { useNet } from '../net';
import sample from '../sample.json';
import type { Exchange, Lookup as Result, WalletState } from '../wallet';
import { Choice } from './Choice';
import { type HeroRoute, HeroStage } from './HeroStage';

const ROUTES = [{ value: 'nym', text: 'through Nym' }, { value: 'direct', text: 'directly' }] as const;
const CHAINS = BY_USE.map(({ id, name }) => ({ value: id, text: name }));
/** A lookup recorded on this page. Shown only when someone asks for an example. */
const SAMPLE: Result = { run: 0, network: DEFAULT_NETWORK, address: getAddress(sample.address), ip: sample.ip, exchanges: sample.exchanges, at: sample.at };
const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', second: '2-digit' });

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

function took({ label, sentAt, gotAt }: Exchange, route: HeroRoute): string {
  // This page cannot send directly, so those times are medians of our measured run.
  if (route === 'direct') return ms(FLOWS.find((flow) => flow.label === (label.endsWith('(BEP-20)') ? 'WBNB balance (BEP-20)' : label))?.direct ?? 0);
  return gotAt === undefined ? '' : ms(gotAt - sentAt);
}

function LogRow({ exchange, waiting, host, route, ip, open, onToggle }: { exchange: Exchange; waiting: string; host: string; route: HeroRoute; ip: string; open: boolean; onToggle: () => void }) {
  const method = /"method":"([^"]+)"/.exec(exchange.request)?.[1];
  return (
    <motion.li initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <button type="button" className="row" aria-expanded={open} onClick={onToggle}>
        <span><b>{exchange.label === 'Nonce' ? 'Transactions sent' : exchange.label.replace(' (BEP-20)', '')}</b><code>{method}</code></span>
        <span>{host}</span>
        <span><i className={route}>{ip}</i></span>
        <span>{exchange.value ?? waiting}</span>
        <span>{took(exchange, route)}</span>
        <CaretDownIcon weight="bold" size={14} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="read" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.25 }}>
            <dl>
              <dt>The server reads</dt><dd><code>{exchange.request}</code></dd>
              {exchange.response && <><dt>It answers</dt><dd><code>{exchange.response.slice(0, 400)}</code></dd></>}
            </dl>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

function Seconds() {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    // Read from the clock: opening a route can hold up the timer itself.
    const started = Date.now();
    const timer = window.setInterval(() => { setSeconds(Math.round((Date.now() - started) / 1000)); }, 1000);
    return () => { window.clearInterval(timer); };
  }, []);
  return <>{seconds} s</>;
}

/** Says what is going on, for how long, and what is normal. */
function Waiting({ doing, usual }: { doing: string; usual: string }) {
  return <>{doing}, <Seconds />. {usual}</>;
}

function Status({ wallet, shown }: { wallet: WalletState; shown?: Result }) {
  const { tunnel } = useNet();
  if (tunnel.status === 'failed') return `No route: ${tunnel.error}`;
  if (wallet.quiet) return shown?.at ? `Route went silent. Read ${when(shown.at)}` : 'This route went silent';
  // One key for both waits, so the seconds run on from the press to the last answer.
  const waitKey = shown?.run;
  if (tunnel.status === 'starting') return <Waiting key={waitKey} doing={shown?.tries ? 'Trying another route' : 'Opening a Nym route'} usual="Usually 15 to 52 s" />;
  if (shown === SAMPLE) return `Example from ${day(sample.at)}: ${SAMPLE.address.slice(0, 6)}…${SAMPLE.address.slice(-4)}, ${SAMPLE.network.name}`;
  if (shown?.at) return `Read ${when(shown.at)}`;
  const answered = shown?.exchanges.filter(({ value }) => value !== undefined).length;
  return shown ? <Waiting key={waitKey} doing="Asking" usual={answered ? `Answers so far: ${answered}` : 'The first answer can take 40 s'} /> : '';
}

export function Lookup({ wallet }: { wallet: WalletState }) {
  const { tunnel } = useNet();
  const [route, setRoute] = useState<HeroRoute>('nym');
  const [picked, setChain] = useState<Network['id']>();
  const chain = picked ?? wallet.lookup?.network.id ?? MAINNET.id;
  const [open, setOpen] = useState<string>();
  const [wrong, setWrong] = useState(false);
  const [example, setExample] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const { busy, quiet } = wallet;
  const shown = example ? SAMPLE : wallet.lookup;
  const hidden = route === 'nym';
  const seen = hidden ? (shown?.ip ?? 'Nym’s IP') : (wallet.ownIp ?? 'Your IP');
  const stuck = tunnel.status === 'failed' || quiet;

  // An address handed over by the landing page arrives after the first render.
  const address = wallet.lookup?.address;
  useEffect(() => {
    if (address && input.current) input.current.value = address;
  }, [address]);

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const typed = field(new FormData(event.currentTarget), 'address');
    const valid = isAddress(typed);
    setWrong(!valid);
    if (!valid) {
      input.current?.focus();
      return;
    }
    const network = NETWORKS.find(({ id }) => id === chain) ?? MAINNET;
    if (stuck) {
      wallet.retry({ network, address: typed });
      return;
    }
    setExample(false);
    setRoute('nym');
    setOpen(undefined);
    wallet.look(network, typed);
  }

  return (
    <section className="hero app" aria-labelledby="lookup-title">
      <div className="wrap intro">
        <h1 id="lookup-title">Look up an address</h1>
        <p>Paste any BNB Chain address and press “Look up”. The server that answers sees Nym’s IP, but it still reads the address you ask about.</p>
      </div>
      <div className="rig">
        {/* A capsule leaves with the first request of each lookup. */}
        <HeroStage route={route} trip={shown?.exchanges.length ? shown.run : (shown?.run ?? 0) - 1} />
        <div className="wrap ends">
          <p><span>{wallet.ownIp ? 'Your IP' : 'Your browser'}</span>{wallet.ownIp && <code>{wallet.ownIp}</code>}</p>
          <p className="mid"><span><img src={LOGOS.nym} alt="" width="18" height="18" />{hidden ? 'Nym mixnet' : 'Nym, skipped'}</span></p>
          <p><span><img src={LOGOS.bnb} alt="" width="18" height="18" />BNB Chain server sees</span><code className={route}>{seen}</code></p>
        </div>
        <div className="wrap">
          <div className="log">
            <form className="find" onSubmit={submit} noValidate>
              <input ref={input} name="address" aria-label="Wallet address" placeholder="0x address on BNB Chain" defaultValue={address} spellCheck={false} autoComplete="off" aria-invalid={wrong} aria-describedby="find-status" />
              <Choice name="Network" className="chain" value={chain} options={CHAINS} onChoose={setChain} />
              <button type="submit" className="solid" disabled={busy}>{stuck ? 'Try another route' : busy ? 'Looking up' : 'Look up'}</button>
              <p className={wrong ? 'state wrong' : 'state'} role="status" id="find-status">{wrong ? 'Not an address. It is 0x and 40 characters.' : <Status wallet={wallet} shown={shown} />}</p>
            </form>
            {shown ? (
              <>
                <div className="row head" aria-hidden="true"><span>Request</span><span>Server</span><span>IP the server sees</span><span>Answer</span><span>Time</span></div>
                <ol className="rows" aria-label="Requests">
                  {shown.exchanges.map((exchange) => (
                    <LogRow key={`${shown.address} ${exchange.label}`} exchange={exchange} waiting={stuck ? 'No answer' : 'Waiting'} host={new URL(shown.network.rpcUrl).host} route={route} ip={seen} open={open === exchange.label} onToggle={() => { setOpen(open === exchange.label ? undefined : exchange.label); }} />
                  ))}
                  {shown.exchanges.length === 0 && <li className="none">{stuck ? 'Nothing was sent' : 'The first request leaves when the route opens'}</li>}
                </ol>
                {shown.at && <div className="ask">
                  <div className="say">If sent <Choice name="Route" className={`word ${route}`} value={route} options={ROUTES} onChoose={setRoute} /></div>
                  <p className="answer" role="status">
                    <b>{hidden ? 'The BNB Chain server never saw your IP' : 'The BNB Chain server would see your IP'}</b>
                    {hidden || wallet.ownIp
                      ? <span>{hidden ? 'This is how the lookup was sent' : 'Times are medians from our test. Nothing was sent this way'}</span>
                      : <button type="button" className="plain" onClick={() => void wallet.revealOwnIp()}>Show it, by asking ipify.org directly</button>}
                  </p>
                </div>}
              </>
            ) : (
              <div className="empty">
                <p>The answers appear here: its BNB and token balance, how many transactions it sent, and the IP the server saw.</p>
                <button type="button" className="quiet" onClick={() => { setExample(true); }}>Show a recorded example</button>
              </div>
            )}
          </div>
          {shown?.at && (
            <p className="next">
              Next: <a href="/#wallet">put your own wallet behind Nym</a> or <a href="#pay">send a test payment</a>.{' '}
              <button type="button" className="plain" onClick={() => { if (example) setExample(false); else wallet.forget(); }}>{example ? 'Close the example' : 'Clear this result from the browser'}</button>
            </p>
          )}
        </div>
      </div>
    </section>
  );
}
