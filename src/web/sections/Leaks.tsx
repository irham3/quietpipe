import { motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import type { AuditFile } from '../../audit/audit-file';
import type { Loaded } from '../useJson';
import { Fan } from './Fan';

const name = (audit: AuditFile) => new URL(audit.url).host.replace(/^www\./, '');
const others = (audit: AuditFile) => audit.hosts.filter((host) => !host.firstParty);
const leaked = (audit: AuditFile) => others(audit).filter((host) => host.gotAddress).length;

export function Leaks({ audits }: { audits: Loaded<AuditFile[]> }) {
  const [picked, setPicked] = useState<string>();
  const sorted = [...(audits.status === 'ready' ? audits.data : [])].sort((a, b) => leaked(b) - leaked(a) || others(b).length - others(a).length);
  const audit = sorted.find((a) => a.url === picked) ?? sorted[0];

  return (
    <section id="audits" aria-labelledby="audits-title">
      <h2 id="audits-title">What one visit to a BNB app gives away</h2>
      <p className="lede">Real captures with an empty test wallet. Pick an app; hosts in vermilion received the wallet address.</p>
      {audits.status !== 'ready' && (
        <figure className="pending">
          <p role="status">{audits.status === 'loading' ? 'Loading the captured audits' : 'The audit files did not load. Reload the page, or run pnpm leaks yourself.'}</p>
        </figure>
      )}
      {audit && (
        <figure>
          <MotionConfig reducedMotion="user">
          <div className="tabs" role="group" aria-label="Audited app">
            {sorted.map((a) => (
              <button key={a.url} type="button" aria-pressed={a === audit} onClick={() => { setPicked(a.url); }}>
                {a === audit && <motion.i layoutId="tab" className="tab-mark" />}
                <span>{name(a)}</span>
              </button>
            ))}
          </div>
          </MotionConfig>
          <p className="verdict">
            One visit to {name(audit)} reached <strong>{others(audit).length}</strong> other hosts with our IP. <strong className="bad">{leaked(audit)}</strong> of them also got the wallet address.
          </p>
          <Fan hosts={others(audit)} />
          <figcaption>
            Captured {audit.capturedAt.slice(0, 10)} with a new, empty canary wallet, in a headless browser. Some hosts belong to the same company as the app.
            {audit.walletConnected ? '' : ' This app never read the wallet, so the address count is a floor.'}
          </figcaption>
        </figure>
      )}
    </section>
  );
}
