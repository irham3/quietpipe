import NumberFlow from '@number-flow/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import type { Category, HostReport } from '../../core/leaks';
import { type Visit, VISITS } from '../data';
import { type System, SYSTEMS } from '../install';
import { Command } from './Command';

const KINDS: Record<Category, string> = { rpc: 'Blockchain server', analytics: 'Analytics', api: 'API', 'wallet-service': 'Wallet service', asset: 'Files and images' };

function outcome({ gotAddress, walletConnected }: Visit): string {
  if (gotAddress > 0) return `${gotAddress} of them also got the wallet address`;
  if (walletConnected) return 'None of them got the wallet address';
  return 'None of them got the wallet address, because the app did not ask for it';
}

function Jack({ host, picked, delay, onPick }: { host: HostReport; picked: boolean; delay: number; onPick: () => void }) {
  const labels = host.host.split('.');
  return (
    <motion.button
      type="button"
      className={`jack ${host.gotAddress ? 'both' : ''}`}
      aria-pressed={picked}
      aria-label={`${host.host}, got your IP${host.gotAddress ? ' and wallet address' : ''}`}
      onClick={onPick}
      onPointerEnter={onPick}
      initial={{ opacity: 0, scale: 0.8 }}
      animate={{ opacity: 1, scale: 1, transition: { delay } }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
    >
      <img src={`/scene/jack-${host.gotAddress ? 'plug' : 'empty'}.webp`} alt="" width="92" height="92" loading="lazy" />
      <span>{labels.at(-2) ?? host.host}</span>
      <small>{labels.length > 2 ? labels[0] : 'main site'}</small>
    </motion.button>
  );
}

export function Servers({ system }: { system: System }) {
  const [app, setApp] = useState(VISITS[0]?.app);
  const [picked, setPicked] = useState<string>();
  const visit = VISITS.find((v) => v.app === app);
  const host = visit?.hosts.find((h) => h.host === picked) ?? visit?.hosts[0];
  if (!visit || !host) return null;

  return (
    <section className="servers wrap" id="servers" aria-labelledby="servers-title">
      <div className="lead">
        <h2 id="servers-title">Opening one app tells <NumberFlow value={visit.hosts.length} /> other servers your IP</h2>
        <p>{outcome(visit)}.</p>
      </div>
      <div className="bench">
        <div className="apps" role="group" aria-label="App to inspect">
          {VISITS.map((v) => (
            <button type="button" key={v.app} aria-pressed={v === visit} onClick={() => { setApp(v.app); setPicked(undefined); }}>
              {v === visit && <motion.span layoutId="app" className="on" transition={{ type: 'spring', stiffness: 420, damping: 38 }} />}
              <b>{v.app}</b><em>{v.hosts.length}</em>
            </button>
          ))}
        </div>
        <div className="patch">
          <div className="jacks">
            <AnimatePresence mode="popLayout" initial={false}>
              {visit.hosts.map((h, i) => <Jack key={`${visit.app} ${h.host}`} host={h} picked={h === host} delay={i * 0.012} onPick={() => { setPicked(h.host); }} />)}
            </AnimatePresence>
          </div>
          <div className="host">
            <div><code>{host.host}</code><p>{KINDS[host.category]}, {host.requests} {host.requests === 1 ? 'request' : 'requests'}</p></div>
            <p className="gets">Got your IP {host.gotAddress && <b>and your wallet address</b>}</p>
          </div>
        </div>
        <div className="key">
          <span><img src="/scene/jack-empty.webp" alt="" width="52" height="52" />Got your IP</span>
          <span><img src="/scene/jack-plug.webp" alt="" width="52" height="52" />Got your IP and wallet address</span>
          <span className="when">One visit with an empty test wallet, {visit.day}</span>
        </div>
      </div>
      <div className="own-check">
        <p>Check any other app, once <a href="#wallet">Quietpipe is installed</a></p>
        <Command text={`${SYSTEMS[system].program} check https://${visit.app}`} />
      </div>
    </section>
  );
}
