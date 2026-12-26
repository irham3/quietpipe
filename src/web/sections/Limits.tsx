import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';

interface View { fact: string; about: string; safe?: boolean }
interface Watcher { who: string; direct: View; nym: View; verdict: string; text: string }

const PAYMENTS: View = { fact: 'Your wallet', about: 'its payments and amounts' };
const SERVER: Watcher = {
  who: 'The BNB Chain server',
  direct: { fact: 'Your IP', about: 'asks about your wallet address' },
  nym: { fact: 'Nym’s IP', about: 'asks about your wallet address', safe: true },
  verdict: 'Your IP is hidden',
  text: 'It has to read the request to answer it, so it still sees the address you ask about',
};
const WATCHERS: Watcher[] = [
  {
    who: 'Your internet provider',
    direct: { fact: 'Your IP', about: 'talks to a BNB Chain server' },
    nym: { fact: 'Your IP', about: 'talks to a Nym gateway' },
    verdict: 'Partly hidden',
    text: 'It can tell you use Nym, not what for',
  },
  SERVER,
  {
    who: 'Anyone reading the chain',
    direct: PAYMENTS,
    nym: PAYMENTS,
    verdict: 'Still visible',
    text: 'Nothing changes here. Quietpipe hides where you connect from, not what you do on chain',
  },
];

function Sight({ title, route, view }: { title: string; route: 'direct' | 'nym'; view: View }) {
  return (
    <div className={`view ${route}`}>
      <h3>{title}</h3>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={view.fact + view.about} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -12 }} transition={{ duration: 0.24 }}>
          <b className={view.safe ? 'safe' : ''}>{view.fact}</b><span>{view.about}</span>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export function Limits() {
  const [watcher, setWatcher] = useState(SERVER);
  return (
    <section className="limits" id="limits" aria-labelledby="limits-title">
      <div className="wrap">
        <div>
          <h2 id="limits-title">What Quietpipe can’t hide</h2>
          <p>Pick who is watching</p>
          <div className="who" role="group" aria-label="Who is watching">
            {WATCHERS.map((w) => <button type="button" key={w.who} aria-pressed={w === watcher} onClick={() => { setWatcher(w); }}>{w.who}</button>)}
          </div>
        </div>
        <div className="views">
          <Sight title="With a normal wallet" route="direct" view={watcher.direct} />
          <Sight title="Through Quietpipe" route="nym" view={watcher.nym} />
          <p role="status"><b>{watcher.verdict}</b>{watcher.text}</p>
        </div>
      </div>
    </section>
  );
}
