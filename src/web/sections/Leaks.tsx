import NumberFlow from '@number-flow/react';
import * as ToggleGroup from '@radix-ui/react-toggle-group';
import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { Fragment, useState } from 'react';
import type { AuditFile } from '../../audit/audit-file';
import type { Loaded } from '../useJson';

const name = (audit: AuditFile) => new URL(audit.url).host.replace(/^(www|app)\./, '');
const others = (audit: AuditFile) => audit.hosts.filter((host) => !host.firstParty).sort((a, b) => Number(b.gotAddress) - Number(a.gotAddress));
const leaked = (audit: AuditFile) => others(audit).filter((host) => host.gotAddress).length;
const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

export function Leaks({ audits }: { audits: Loaded<AuditFile[]> }) {
  const [picked, setPicked] = useState<string>();
  const sorted = [...(audits.status === 'ready' ? audits.data : [])].sort((a, b) => leaked(b) - leaked(a) || others(b).length - others(a).length);
  const audit = sorted.find((a) => a.url === picked) ?? sorted[0];

  return (
    <section className="servers" id="audits" aria-labelledby="audits-title">
      {!audit && (
        <>
          <h2 id="audits-title">Which servers see you when you open a BNB app</h2>
          <p role="status">{audits.status === 'loading' ? 'Loading the captured visits' : 'The captures did not load. Reload the page, or run pnpm leaks yourself'}</p>
        </>
      )}
      {audit && (
        <MotionConfig reducedMotion="user">
          <div className="servers-head">
            <h2 id="audits-title">One visit to {name(audit)} shows your IP to <NumberFlow value={others(audit).length} /> other servers</h2>
            <p>
              {leaked(audit) > 0 && <><b><NumberFlow value={leaked(audit)} /> of them</b> also got the wallet address, so they can link the two</>}
              {leaked(audit) === 0 && (audit.walletConnected ? 'None of them got the wallet address in this visit' : 'The app never read the wallet in this visit, so this count could be higher in use')}
            </p>
          </div>
          <ToggleGroup.Root type="single" className="apps" value={audit.url} onValueChange={(value) => { if (value) setPicked(value); }} aria-label="App to inspect">
            {sorted.map((a) => (
              <ToggleGroup.Item key={a.url} value={a.url}>
                <span className="peg">{a === audit && <motion.i layoutId="peg" transition={{ type: 'spring', stiffness: 380, damping: 30 }} />}</span>
                {name(a)}
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
          <ul className="rack">
            <AnimatePresence mode="popLayout" initial={false}>
              {others(audit).map((h) => (
                <motion.li key={h.host} layout className={h.gotAddress ? 'leaks' : ''} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
                  <span className="host">{h.host.split('.').map((part, n) => <Fragment key={n}>{n > 0 && <>.<wbr /></>}{part}</Fragment>)}</span>
                  <em>{h.gotAddress ? 'IP + wallet address' : 'IP'}</em>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
          <p className="source">Captured {day(audit.capturedAt)} with a new, empty test wallet in a headless browser. Some of these servers belong to the same company as the app</p>
        </MotionConfig>
      )}
    </section>
  );
}
