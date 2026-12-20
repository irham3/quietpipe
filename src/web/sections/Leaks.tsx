import { motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import type { AuditFile } from '../../audit/audit-file';
import type { Loaded } from '../useJson';
import { Fan } from './Fan';
import { Field } from './Field';

const name = (audit: AuditFile) => new URL(audit.url).host.replace(/^www\./, '');
const others = (audit: AuditFile) => audit.hosts.filter((host) => !host.firstParty);
const leaked = (audit: AuditFile) => others(audit).filter((host) => host.gotAddress).length;

export function Leaks({ audits }: { audits: Loaded<AuditFile[]> }) {
  const [picked, setPicked] = useState<string>();
  const sorted = [...(audits.status === 'ready' ? audits.data : [])].sort((a, b) => leaked(b) - leaked(a) || others(b).length - others(a).length);
  const audit = sorted.find((a) => a.url === picked) ?? sorted[0];

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-text">
        <h1 id="hero-title">See which servers get your IP and wallet address</h1>
        <p>One visit to a BNB Chain app reaches many servers. Quietpipe lists them, then gives you a testnet wallet that reaches the chain only through the Nym mixnet.</p>
        <p className="actions">
          <a className="button primary" href="#wallet">
            Try it, no extension needed
          </a>
          <a className="button" href="#route">
            See how it hides you
          </a>
        </p>
      </div>
      <Field />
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
