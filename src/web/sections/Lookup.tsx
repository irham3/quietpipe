import { CaretDownIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { type SyntheticEvent, useEffect, useState } from 'react';
import { getAddress, isAddress } from 'viem';
import { DEFAULT_NETWORK, NETWORKS } from '../../core/networks';
import { FLOWS, ms, YOUR_IP } from '../data';
import { LOGOS } from '../logos';
import { useNet } from '../net';
import sample from '../sample.json';
import { type Exchange, field, type Lookup, type WalletState } from '../wallet';
import { Choice } from './Choice';
import { type HeroRoute, HeroStage } from './HeroStage';

const ROUTES = [{ value: 'nym', text: 'through Nym' }, { value: 'direct', text: 'directly' }] as const;
const CHAINS = NETWORKS.map(({ id, name }) => ({ value: id, text: name }));
/** A lookup recorded on this page, shown until the visitor runs one. */
const SAMPLE: Lookup = { run: 0, network: DEFAULT_NETWORK, address: getAddress(sample.address), ip: sample.ip, exchanges: sample.exchanges };

function took({ label, sentAt, gotAt }: Exchange, route: HeroRoute): string {
  // This page cannot send directly, so those times are medians of our measured run.
  if (route === 'direct') return ms(FLOWS.find((flow) => flow.label === label)?.direct ?? 0);
  return gotAt === undefined ? '' : ms(gotAt - sentAt);
}

function LogRow({ exchange, host, route, ip, open, onToggle }: { exchange: Exchange; host: string; route: HeroRoute; ip: string; open: boolean; onToggle: () => void }) {
  const method = /"method":"([^"]+)"/.exec(exchange.request)?.[1];
  return (
    <motion.li initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <button type="button" className="row" aria-expanded={open} onClick={onToggle}>
        <span><b>{exchange.label.replace(' (BEP-20)', '')}</b><code>{method}</code></span>
        <span>{host}</span>
        <span><i className={route}>{ip}</i></span>
        <span>{exchange.value ?? 'Waiting'}</span>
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
    const timer = window.setInterval(() => { setSeconds((s) => s + 1); }, 1000);
    return () => { window.clearInterval(timer); };
  }, []);
  return <>{seconds} s</>;
}

function Status({ wallet, route }: { wallet: WalletState; route: HeroRoute }) {
  const { tunnel } = useNet();
  if (wallet.quiet) return 'The Nym route went silent. Nothing was sent around it.';
  if (tunnel.status === 'failed') return `No route: ${tunnel.error}`;
  if (route === 'direct') return wallet.ownIp ? 'Example with your real IP' : <>Example. <button type="button" onClick={() => void wallet.revealOwnIp()}>Ask ipify.org for my IP</button></>;
  if (tunnel.status === 'starting') return <>Opening a Nym route, <Seconds />. Usually 15 to 52 s</>;
  if (wallet.lookup) return tunnel.status === 'up' ? `Live. Route opened in ${(tunnel.setupMs / 1000).toFixed(1)} s` : '';
  const block = SAMPLE.exchanges[0]?.value ?? '';
  return <>Sample from block <a href={`${DEFAULT_NETWORK.explorer}/block/${block.replaceAll(',', '')}`} target="_blank" rel="noreferrer">{block}</a></>;
}

export function Hero({ wallet }: { wallet: WalletState }) {
  const { tunnel } = useNet();
  const [route, setRoute] = useState<HeroRoute>('nym');
  const [chain, setChain] = useState(DEFAULT_NETWORK.id);
  const [open, setOpen] = useState<string>();
  const [wrong, setWrong] = useState(false);
  const { lookup = SAMPLE, busy, quiet } = wallet;
  const hidden = route === 'nym';
  const own = wallet.ownIp ?? YOUR_IP;
  const seen = hidden ? (lookup.ip ?? 'Nym exit') : own;
  const stuck = tunnel.status === 'failed' || quiet;

  function submit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const address = field(new FormData(event.currentTarget), 'address');
    const valid = isAddress(address);
    setWrong(!valid);
    if (!valid) return;
    setRoute('nym');
    setOpen(undefined);
    void wallet.look(NETWORKS.find(({ id }) => id === chain) ?? DEFAULT_NETWORK, address);
  }

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap intro">
        <h1 id="hero-title">Hide your IP from BNB&nbsp;Chain servers</h1>
        <p>Every balance check and payment tells a server your IP address. Quietpipe sends them through the Nym mixnet, so the server sees Nym’s address instead.</p>
      </div>
      <div className="rig">
      {/* A capsule leaves with the first request of each lookup. */}
      <HeroStage route={route} trip={lookup.exchanges.length ? lookup.run : lookup.run - 1} />
      <div className="wrap ends">
        <p><span>Your wallet</span><code>{own}</code></p>
        <p className="mid"><span><img src={LOGOS.nym} alt="" width="18" height="18" />{hidden ? 'Nym mixnet' : 'Nym, skipped'}</span></p>
        <p><span><img src={LOGOS.bnb} alt="" width="18" height="18" />BNB Chain server sees</span><code className={route}>{seen}</code></p>
      </div>
      <div className="wrap">
        <div className="log">
          <div className="ask">
            <div className="say">Send my requests <Choice name="Route" className={`word ${route}`} value={route} options={ROUTES} onChoose={setRoute} /></div>
            <div className="answer" role="status">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={route} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.22 }}>
                  <b>{hidden ? 'Your IP stays hidden' : 'The server sees your IP'}</b>
                  <span>{hidden ? 'The address you look up does not' : 'It can tie the wallet to where you are'}</span>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <form className="find" onSubmit={submit} noValidate>
            <input name="address" aria-label="Wallet address" defaultValue={SAMPLE.address} spellCheck={false} autoComplete="off" aria-invalid={wrong} aria-describedby="find-status" />
            <Choice name="Network" className="chain" value={chain} options={CHAINS} onChoose={setChain} />
            {stuck
              ? <button type="button" className="solid" onClick={() => { location.reload(); }}>Reload for a new route</button>
              : <button type="submit" className="solid" disabled={busy}>Look up</button>}
            <p className="state" role="status" id="find-status">{wrong ? 'Not an address. It is 0x and 40 characters.' : <Status wallet={wallet} route={route} />}</p>
          </form>
          <div className="row head" aria-hidden="true"><span>Request</span><span>Server</span><span>IP the server sees</span><span>Answer</span><span>Time</span></div>
          <ol className="rows" aria-label="Requests">
            {lookup.exchanges.map((exchange) => (
              <LogRow key={`${lookup.address} ${exchange.label}`} exchange={exchange} host={new URL(lookup.network.rpcUrl).host} route={route} ip={seen} open={open === exchange.label} onToggle={() => { setOpen(open === exchange.label ? undefined : exchange.label); }} />
            ))}
            {lookup.exchanges.length === 0 && <li className="none">{stuck ? 'Nothing was sent' : lookup.ip ? 'Asking the server' : 'The first request leaves when the route opens'}</li>}
          </ol>
        </div>
        {!wallet.ownIp && <p className="note">Your own IP is shown as an example, {YOUR_IP}</p>}
      </div>
      </div>
    </section>
  );
}
