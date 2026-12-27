import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { DEFAULT_NETWORK, ECHO_URL } from '../../core/networks';
import type { Route } from '../../core/routes';
import { logFlow, message, mixSend, nativeFetch, useNet } from '../net';
import { sourceIp } from '../wallet';

const ROUTE = { mixnet: 'Nym', clearnet: 'Direct', blocked: 'Stopped' } as const;
const host = new URL(ECHO_URL).host;

async function compareIps(): Promise<string> {
  const mixnet = await sourceIp(mixSend);
  logFlow({ label: 'source IP', host, route: 'mixnet', ms: 0, ok: true });
  const direct = await sourceIp(nativeFetch);
  logFlow({ label: 'source IP', host, route: 'clearnet', reason: 'Direct baseline you asked for.', ms: 0, ok: true });
  return `The same test server saw ${mixnet} through Nym and ${direct} directly. ${mixnet === direct ? 'They match, so you were not protected.' : 'The second one is yours.'}`;
}

/** Really calls the RPC server without Nym, to show that both locks refuse it. */
async function skipNym(): Promise<string> {
  const attempt = (send: typeof fetch) => send(DEFAULT_NETWORK.rpcUrl, { method: 'POST', body: '{}' }).then(() => undefined, message);
  const app = await attempt((url, init) => window.fetch(url, init));
  const browser = await attempt(nativeFetch);
  if (app === undefined || browser === undefined) return 'A request got out. Only the production build has the browser lock.';
  return `Stopped twice, nothing left the page. The app’s lock said “${app}”. The browser’s own rules said “${browser}”.`;
}

/** Every request this page made, with its route, and two ways to test the claim. */
export function Proof() {
  const { flows, tunnel } = useNet();
  const [result, setResult] = useState<string>();
  const count = (route: Route) => flows.filter((flow) => flow.route === route).length;
  const [running, setRunning] = useState(false);
  const run = async (test: () => Promise<string>) => {
    setRunning(true);
    setResult(tunnel.status === 'up' ? 'Asking' : 'Opening a Nym route first. This can take a minute');
    setResult(await test().catch((error: unknown) => {
      console.warn('Test failed:', message(error));
      return 'The test server did not answer. Try again, or reload the page for another route';
    }));
    setRunning(false);
  };

  return (
    <section className="proof" aria-labelledby="proof-title">
      <h3 id="proof-title">Where this page’s requests went</h3>
      <p className="count"><b>{count('mixnet')}</b> through Nym, <b>{count('clearnet')}</b> direct, <b>{count('blocked')}</b> stopped</p>
      <ol className="tape">
        <AnimatePresence initial={false}>
          {flows.map((flow) => (
            <motion.li key={flow.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={flow.route}>
              <b>{ROUTE[flow.route]}</b> <span>{flow.label}, {flow.host}</span> <span>{flow.route === 'blocked' ? 'not sent' : flow.ok ? (flow.ms ? `${flow.ms} ms` : 'ok') : 'failed'}</span>
            </motion.li>
          ))}
        </AnimatePresence>
        {flows.length === 0 && <li>Nothing yet. Look up an address, send a payment, or run one of these tests.</li>}
      </ol>
      {result && <p className="verdict" role="status">{result}</p>}
      <div className="tests">
        <button type="button" className="quiet" disabled={running} onClick={() => void run(compareIps)}>Compare my two IPs</button>
        <button type="button" className="quiet" disabled={running} onClick={() => void run(skipNym)}>Try to skip Nym</button>
      </div>
    </section>
  );
}
