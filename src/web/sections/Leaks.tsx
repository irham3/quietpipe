import { useState } from 'react';
import type { AuditFile } from '../../audit/audit-file';
import { Fan } from './Fan';

const name = (audit: AuditFile) => new URL(audit.url).host.replace(/^www\./, '');
const others = (audit: AuditFile) => audit.hosts.filter((host) => !host.firstParty);
const leaked = (audit: AuditFile) => others(audit).filter((host) => host.gotAddress).length;

export function Leaks({ audits }: { audits: AuditFile[] | undefined }) {
  const [picked, setPicked] = useState<string>();
  const sorted = [...(audits ?? [])].sort((a, b) => leaked(b) - leaked(a) || others(b).length - others(a).length);
  const audit = sorted.find((a) => a.url === picked) ?? sorted[0];

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="hero-text">
        <h1 id="hero-title">See which servers get your IP and wallet address</h1>
        <p>Quietpipe shows which servers learn your IP and wallet address when you use a BNB Chain app, and routes that traffic through the Nym mixnet so they can't.</p>
        <p className="actions">
          <a className="button primary" href="#wallet">
            Open the wallet
          </a>
          <a className="button" href="#report">
            Read the report
          </a>
        </p>
      </div>
      {audit && (
        <figure>
          <div className="tabs" role="group" aria-label="Audited app">
            {sorted.map((a) => (
              <button key={a.url} type="button" aria-pressed={a === audit} onClick={() => { setPicked(a.url); }}>
                {name(a)}
              </button>
            ))}
          </div>
          <p className="verdict">
            One visit to {name(audit)} reached <strong>{others(audit).length}</strong> other domains with our IP. <strong className="bad">{leaked(audit)}</strong> of them also got the wallet address.
          </p>
          <Fan hosts={others(audit)} />
          <figcaption>
            Captured {audit.capturedAt.slice(0, 10)} with a new, empty canary wallet, in a headless browser. Some domains belong to the same company.
            {audit.walletConnected ? '' : ' This app never read the wallet, so the address count is a floor.'}
          </figcaption>
        </figure>
      )}
    </section>
  );
}
