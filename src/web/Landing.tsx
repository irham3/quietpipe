import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useState } from 'react';
import { REDUCED } from './hooks';
import { visitorSystem } from './install';
import { MARK } from './logos';
import { Footer } from './sections/Footer';
import { Route } from './sections/Route';
import { Servers } from './sections/Servers';
import { Speed } from './sections/Speed';
import { Start } from './sections/Start';
import { Tools } from './sections/Tools';
import { useSmoothScroll } from './smooth';

/** Sections above a trigger can change height, which moves the trigger. */
function useFreshTriggers(): void {
  useEffect(() => {
    let timer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { ScrollTrigger.refresh(); }, 250);
    });
    document.querySelectorAll('.hero, .servers, .speed').forEach((section) => { observer.observe(section); });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
}

/** Fonts and pictures can add height after the browser has jumped to a link's target. */
function useLinkedSection(): void {
  useEffect(() => {
    const target = document.getElementById(window.location.hash.slice(1));
    if (!target) return;
    ScrollTrigger.refresh();
    target.scrollIntoView();
  }, []);
}

function useReveals(): void {
  useGSAP(() => {
    if (REDUCED) return;
    gsap.utils.toArray<HTMLElement>('.bench, .chart, .term').forEach((block) => {
      gsap.from(block, { y: 56, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: block, start: 'top 88%' } });
    });
  });
}

export function Landing() {
  useSmoothScroll();
  useReveals();
  useFreshTriggers();
  useLinkedSection();
  const [system, setSystem] = useState(() => visitorSystem());
  return (
    <>
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <div className="wrap">
          <a className="logo" href="/"><img src={MARK} alt="" width="30" height="30" />Quietpipe</a>
          <nav aria-label="Sections">
            <a href="#servers">App check</a>
            <a href="#route">The route</a>
            <a href="#wallet">Your wallet</a>
            <a href="/docs">Docs</a>
          </nav>
          <a className="solid" href="/app">Open the app</a>
        </div>
      </header>
      <main id="main"><Start system={system} onChoose={setSystem} /><Servers system={system} /><Route /><Speed /><Tools system={system} /></main>
      <Footer />
    </>
  );
}
