import { useGSAP } from '@gsap/react';
import { CheckIcon, CopyIcon } from '@phosphor-icons/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useRef, useState } from 'react';
import { REDUCED } from '../hooks';

const COMMANDS = [
  ['See who your own app tells', 'pnpm leaks https://your-app.example'],
  ['Give Foundry or another wallet a Nym route', 'pnpm proxy bsc-testnet'],
] as const;

function Command({ title, command }: { title: string; command: string }) {
  const [state, setState] = useState<'Copy' | 'Copied' | 'Select it'>('Copy');
  const show = (next: typeof state) => { setState(next); window.setTimeout(() => { setState('Copy'); }, 1600); };
  const copy = () => { void navigator.clipboard.writeText(command).then(() => { show('Copied'); }, () => { show('Select it'); }); };
  return (
    <div className="offer">
      <h3>{title}</h3>
      <button type="button" className="command" onClick={copy} aria-label={`Copy ${command}`}><code>{command}</code>{state === 'Copied' ? <CheckIcon weight="bold" /> : <CopyIcon weight="bold" />}<span aria-live="polite">{state}</span></button>
    </div>
  );
}

export function Limits() {
  const root = useRef<HTMLElement>(null);
  useGSAP(() => {
    if (REDUCED) return;
    gsap.registerPlugin(ScrollTrigger);
    // The letter slides out of the opened capsule as it comes into view.
    gsap.timeline({ scrollTrigger: { trigger: '.letter-wrap', start: 'top 82%', end: 'top 22%', scrub: 0.5 } })
      .fromTo('.shell-end', { y: 0, rotate: 0 }, { y: -26, rotate: -7, ease: 'none', duration: 0.25 })
      .fromTo('.letter', { yPercent: -88 }, { yPercent: 0, ease: 'none', duration: 1 }, 0.1);
  }, { scope: root });
  return (
    <section className="open" id="limits" ref={root} aria-labelledby="limits-title">
      <div className="open-side">
        <h2 id="limits-title">What Quietpipe can’t hide</h2>
        <p>The server still has to read a request to answer it</p>
        {COMMANDS.map(([title, command]) => <Command key={command} title={title} command={command} />)}
      </div>
      <div className="letter-wrap">
        <div className="shell-end" aria-hidden="true" />
        <div className="shell" aria-hidden="true" />
        <div className="letter-clip">
          <dl className="letter">
            <dt>Your wallet address</dt><dd>The server reads the address you ask about. It just can’t tie your IP to it</dd>
            <dt>Your transactions</dt><dd>Everything on BNB Chain stays public, with its full history</dd>
            <dt>The first connection</dt><dd>Loading this page and reaching a Nym gateway use your normal connection</dd>
            <dt>Extension wallets</dt><dd>A page can’t reroute MetaMask. Point it at the local proxy, which covers its chain requests and nothing else it sends</dd>
          </dl>
        </div>
      </div>
    </section>
  );
}
