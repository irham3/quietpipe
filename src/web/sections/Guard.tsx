import { motion } from 'motion/react';
import { useState } from 'react';
import { DEFAULT_NETWORK } from '../../core/networks';
import { message, nativeFetch } from '../net';

interface Attempt { lock: string; blocked: boolean; detail: string }

/** Really calls the RPC server without Nym, to show that both locks refuse it. */
async function attempt(lock: string, send: typeof fetch): Promise<Attempt> {
  try {
    await send(DEFAULT_NETWORK.rpcUrl, { method: 'POST', body: '{}' });
    return { lock, blocked: false, detail: 'the request left the page' };
  } catch (error) {
    return { lock, blocked: true, detail: `blocked (${message(error)})` };
  }
}

export function Guard() {
  const [attempts, setAttempts] = useState<Attempt[]>([]);
  const tried = attempts.length > 0;
  const held = attempts.every(({ blocked }) => blocked);

  const run = async () => {
    setAttempts([await attempt('App lock', (url, init) => window.fetch(url, init)), await attempt('Browser lock', nativeFetch)]);
  };

  return (
    <div className="guard">
      <h3>Try to go around it</h3>
      <p>Two locks stop a request that skips Nym: one in the app, one in the browser’s own rules</p>
      <div className={`valve ${tried && held ? 'shut' : ''}`} aria-hidden="true">
        <span className="pipe" />
        <motion.span className="slug" initial={false} animate={{ left: !tried ? '4%' : held ? ['4%', '41%', '35%'] : '110%' }} transition={{ duration: tried ? 0.7 : 0.4 }} />
        <span className="gate" /><span className="gate second" />
      </div>
      <div className="verdict" role="status">
        {tried && (
          <>
            <b>{held ? 'Blocked twice, nothing left the page' : 'A request got out. Only the production build has the browser lock'}</b>
            <ul>{attempts.map(({ lock, detail }) => <li key={lock}>{lock}: {detail}</li>)}</ul>
          </>
        )}
      </div>
      {tried
        ? <button type="button" className="solid" onClick={() => { setAttempts([]); }}>Reset</button>
        : <button type="button" className="solid" onClick={() => void run()}>Try to skip Nym</button>}
    </div>
  );
}
