import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import { DEFAULT_NETWORK, ECHO_URL } from '../../core/networks';
import { logFlow, message, mixSend, nativeFetch, useNet } from '../net';

const host = new URL(ECHO_URL).host;

async function sourceIp(send: typeof mixSend): Promise<string> {
  return (await (await send(ECHO_URL)).text()).trim();
}

export function Proof() {
  const { flows } = useNet();
  const [ips, setIps] = useState<{ mixnet: string; direct: string } | string>();
  const [bypass, setBypass] = useState<string[]>([]);

  async function compare() {
    setIps('Asking the echo service both ways');
    try {
      const mixnet = await sourceIp(mixSend);
      logFlow({ label: 'source IP', host, route: 'mixnet', ms: 0, ok: true });
      const direct = await sourceIp(nativeFetch);
      logFlow({ label: 'source IP', host, route: 'clearnet', reason: 'Direct baseline you asked for.', ms: 0, ok: true });
      setIps({ mixnet, direct });
    } catch (error) {
      setIps(message(error));
    }
  }

  async function tryBypass() {
    const attempt = (label: string, send: typeof fetch) =>
      send(DEFAULT_NETWORK.rpcUrl, { method: 'POST', body: '{}' }).then(
        () => `${label}: the request LEFT the page. The production build blocks this; the dev server has no CSP.`,
        (error: unknown) => `${label}: blocked (${message(error)})`,
      );
    setBypass([await attempt('App fetch (guard)', (url, init) => window.fetch(url, init)), await attempt('Untouched browser fetch (CSP)', nativeFetch)]);
  }

  return (
    <section id="proof" aria-labelledby="proof-title">
      <h2 id="proof-title">Check it yourself</h2>
      <div className="split">
        <div>
          <h3>Which IP does a server see?</h3>
          <button type="button" onClick={() => void compare()}>
            Compare both paths
          </button>
          {typeof ips === 'string' && <p role="status">{ips}</p>}
          {typeof ips === 'object' && (
            <dl className="reads" role="status">
              <div>
                <dt>Through the mixnet</dt>
                <dd className="good">{ips.mixnet}</dd>
              </div>
              <div>
                <dt>Direct (yours)</dt>
                <dd className="bad">{ips.direct}</dd>
              </div>
              <div>
                <dt>Result</dt>
                <dd>{ips.mixnet === ips.direct ? 'Same address: not protected' : 'Different addresses'}</dd>
              </div>
            </dl>
          )}
          <h3>Can the app go around the tunnel?</h3>
          <button type="button" onClick={() => void tryBypass()}>
            Try to bypass
          </button>
          <ul className="plain" role="status">
            {bypass.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </div>
        <div>
          <h3>This page's requests</h3>
          {flows.length === 0 && <p className="muted">None yet. Start the tunnel to see each one and its route.</p>}
          <MotionConfig reducedMotion="user">
            <ol className="flows">
              <AnimatePresence initial={false}>
                {flows.map((flow) => (
                  <motion.li key={flow.id} layout initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={flow.route}>
                    <span className="route">{flow.route}</span>
                    <code>{flow.label}</code>
                    <span className="muted">{flow.host}</span>
                    <span className="num">{flow.route === 'blocked' ? 'not sent' : flow.ok ? (flow.ms ? `${flow.ms} ms` : 'ok') : 'failed'}</span>
                  </motion.li>
                ))}
              </AnimatePresence>
            </ol>
          </MotionConfig>
        </div>
      </div>
    </section>
  );
}
