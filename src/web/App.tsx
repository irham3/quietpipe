import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import type { AuditFile } from '../audit/audit-file';
import { Hero } from './sections/Hero';
import { Leaks } from './sections/Leaks';
import { Observer } from './sections/Observer';
import { Proof } from './sections/Proof';
import { Report } from './sections/Report';
import { Route } from './sections/Route';
import { Wallet } from './sections/Wallet';
import { getJson, useJson } from './useJson';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const loadAudits = async () => {
  const names = await getJson<string[]>('./audits/index.json');
  return Promise.all(names.map((name) => getJson<AuditFile>(`./audits/${name}`)));
};

function useSmoothScroll(): void {
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ anchors: true });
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
  return (
    <>
      <a className="skip" href="#top">
        Skip to content
      </a>
      <header>
        <a className="mark" href="#top">
          <img src="./favicon.svg" alt="" width="28" height="28" />
          Quietpipe
        </a>
        <nav aria-label="Sections">
          <a href="#route">How</a>
          <a href="#wallet">Wallet</a>
          <a href="#proof">Proof</a>
          <a href="#report">Report</a>
          <a href="https://github.com/irham3/quietpipe" rel="noreferrer">Code</a>
        </nav>
      </header>
      <main id="top">
        <Hero />
        <Observer />
        <Leaks audits={audits} />
        <Route />
        <Wallet />
        <Proof />
        <Report />
      </main>
      <footer>
        The mixnet hides your IP address from servers. It does not hide the address you ask about, or anything already onchain.
      </footer>
    </>
  );
}
