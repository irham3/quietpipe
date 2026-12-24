import { GithubLogoIcon } from '@phosphor-icons/react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import type { AuditFile } from '../audit/audit-file';
import type { Measurement } from '../audit/measure';
import { REDUCED } from './hooks';
import { Hero } from './sections/Hero';
import { Leaks } from './sections/Leaks';
import { Limits } from './sections/Limits';
import { Mix } from './sections/Mix';
import { Report } from './sections/Report';
import { Wallet } from './sections/Wallet';
import { getJson, useJson } from './useJson';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const loadAudits = async () => {
  const names = await getJson<string[]>('./audits/index.json');
  return Promise.all(names.map((name) => getJson<AuditFile>(`./audits/${name}`)));
};

const loadReport = () => getJson<Measurement>('./report.json');

function useSmoothScroll(): void {
  useEffect(() => {
    if (REDUCED) return;
    const lenis = new Lenis({ anchors: { offset: -64 } });
    const tick = (time: number) => {
      lenis.raf(time * 1000);
    };
    lenis.on('scroll', () => {
      ScrollTrigger.update();
    });
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
}

/** The audits and report load after mount and move everything below them. */
function useFreshTriggers(): void {
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      ScrollTrigger.refresh();
    });
    observer.observe(document.body);
    return () => {
      observer.disconnect();
    };
  }, []);
}

export function App() {
  useSmoothScroll();
  useFreshTriggers();
  const audits = useJson(loadAudits);
  const report = useJson(loadReport);
  return (
    <>
      <a className="skip" href="#top">Skip to content</a>
      <header className="top">
        <a className="brand" href="#top"><img src="./favicon.svg" alt="" width="36" height="36" /> Quietpipe</a>
        <nav aria-label="Sections">
          <a href="#audits">Who sees your IP</a>
          <a href="#how">How it works</a>
          <a href="#report">Speed</a>
          <a href="#limits">Limits</a>
        </nav>
        <a className="send small" href="#wallet">Try the wallet</a>
      </header>
      <main id="top">
        <Hero report={report} />
        <Leaks audits={audits} />
        <Mix />
        <Wallet />
        <Report report={report} />
        <Limits />
      </main>
      <footer>
        <span>Nym track, BNB Chain Privacy Hackathon. Testnet keys only</span>
        <span className="marks">The BNB Chain and Nym logos belong to their owners, who do not endorse this project</span>
        <a href="https://github.com/irham3/quietpipe" rel="noreferrer"><GithubLogoIcon weight="fill" aria-hidden="true" /> irham3/quietpipe</a>
      </footer>
    </>
  );
}
