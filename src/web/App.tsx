import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import type { AuditFile } from '../audit/audit-file';
import { Leaks } from './sections/Leaks';
import { Proof } from './sections/Proof';
import { Report } from './sections/Report';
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

export function App() {
  useSmoothScroll();
  const audits = useJson(loadAudits);
  return (
    <>
      <header>
        <a className="mark" href="#top">
          Quietpipe
        </a>
        <nav aria-label="Sections">
          <a href="#wallet">Wallet</a>
          <a href="#proof">Proof</a>
          <a href="#report">Report</a>
        </nav>
      </header>
      <main id="top">
        <Leaks audits={audits} />
        <Wallet />
        <Proof />
        <Report />
      </main>
      <footer>
        The mixnet hides your IP address from servers. It does not hide the address you ask about, or anything already onchain. MIT licensed.
      </footer>
    </>
  );
}
