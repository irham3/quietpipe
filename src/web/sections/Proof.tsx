import { FingerprintIcon, ProhibitIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import { DEFAULT_NETWORK, ECHO_URL } from '../../core/networks';
import type { Route } from '../../core/routes';
import { logFlow, message, mixSend, nativeFetch, useNet } from '../net';

const ROUTE = { mixnet: 'Nym', clearnet: 'Direct', blocked: 'Stopped' } as const;
const host = new URL(ECHO_URL).host;

async function sourceIp(send: typeof mixSend): Promise<string> {
  return (await (await send(ECHO_URL)).text()).trim();
}

export function Proof() {
  const { flows } = useNet();
  const [ips, setIps] = useState<{ mixnet: string; direct: string } | string>();
  const [bypass, setBypass] = useState<string[]>([]);

  const count = (route: Route) => flows.filter((flow) => flow.route === route).length;

  async function compare() {
    setIps('Asking a test server both ways');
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
    <section className="proof" aria-labelledby="proof-title">
      <h3 id="proof-title">Check it yourself</h3>
      <div className="proof-buttons">
        <button type="button" onClick={() => void compare()}><FingerprintIcon weight="bold" aria-hidden="true" /> Compare my two IPs</button>
        <button type="button" onClick={() => void tryBypass()}><ProhibitIcon weight="bold" aria-hidden="true" /> Try to skip Nym</button>
      </div>
      {flows.length > 0 && <p className="count"><b>{count('mixnet')}</b> sent through Nym, <b>{count('clearnet')}</b> sent directly, <b>{count('blocked')}</b> stopped</p>}
      {typeof ips === 'string' && <p className="ips" role="status">{ips}</p>}
      {typeof ips === 'object' && (
        <p className="ips" role="status">
          The same test server saw <code>{ips.mixnet}</code> through Nym and <code>{ips.direct}</code> directly. {ips.mixnet === ips.direct ? 'They match, so you were not protected' : 'The second one is yours'}
        </p>
      )}
      {bypass.length > 0 && <ul className="ips" role="status">{bypass.map((text) => <li key={text}>{text}</li>)}</ul>}
      <MotionConfig reducedMotion="user">
        <ol className="tape">
          <AnimatePresence initial={false}>
            {flows.map((flow) => (
              <motion.li key={flow.id} layout initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className={flow.route}>
                <b>{ROUTE[flow.route]}</b> <span>{flow.label}, {flow.host}</span> <span>{flow.route === 'blocked' ? 'not sent' : flow.ok ? (flow.ms ? `${flow.ms} ms` : 'ok') : 'failed'}</span>
              </motion.li>
            ))}
          </AnimatePresence>
          {flows.length === 0 && <li>Every request this wallet makes is listed here with its route</li>}
        </ol>
      </MotionConfig>
    </section>
  );
}
