import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { MotionConfig } from 'motion/react';
import { useEffect } from 'react';
import { REDUCED } from './hooks';
import { MARK } from './logos';
import { Hero } from './sections/Hero';
import { Limits } from './sections/Limits';
import { Route } from './sections/Route';
import { Servers } from './sections/Servers';
import { Speed } from './sections/Speed';
import { Tools } from './sections/Tools';
import { Wallet } from './sections/Wallet';

gsap.registerPlugin(useGSAP, ScrollTrigger);

const REPO = 'https://github.com/irham3/quietpipe';

function useSmoothScroll(): void {
  useEffect(() => {
    if (REDUCED) return;
    const lenis = new Lenis({ autoRaf: false, anchors: true });
    const tick = (time: number) => { lenis.raf(time * 1000); };
    lenis.on('scroll', () => { ScrollTrigger.update(); });
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    return () => {
      gsap.ticker.remove(tick);
      lenis.destroy();
    };
  }, []);
}

/** Sections above a trigger can change height, which moves the trigger. */
function useFreshTriggers(): void {
  useEffect(() => {
    let timer = 0;
    const observer = new ResizeObserver(() => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => { ScrollTrigger.refresh(); }, 250);
    });
    document.querySelectorAll('.hero, .servers, .desk, .speed').forEach((section) => { observer.observe(section); });
    return () => {
      window.clearTimeout(timer);
      observer.disconnect();
    };
  }, []);
}

/** The pinned scene adds height after the browser has jumped to a link's target. */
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
    gsap.from('.intro > *', { y: 26, opacity: 0, duration: 0.8, stagger: 0.09, ease: 'power3.out' });
    gsap.utils.toArray<HTMLElement>('.bench, .chart, .grid > *, .views').forEach((block) => {
      gsap.from(block, { y: 56, opacity: 0, duration: 0.8, ease: 'power3.out', scrollTrigger: { trigger: block, start: 'top 88%' } });
    });
  });
}

export function App() {
  useSmoothScroll();
  useReveals();
  useFreshTriggers();
  useLinkedSection();
  return (
    <MotionConfig reducedMotion="user">
      <a className="skip" href="#main">Skip to content</a>
      <header>
        <div className="wrap">
          <a className="logo" href="#main"><img src={MARK} alt="" width="30" height="30" />Quietpipe</a>
          <nav aria-label="Sections">
            <a href="#servers">Who sees you</a>
            <a href="#route">How it works</a>
            <a href="#speed">Speed</a>
            <a href="#tools">Tools</a>
            <a href="#limits">Limits</a>
          </nav>
          <a className="solid" href="#wallet">Try the wallet</a>
        </div>
      </header>
      <main id="main"><Hero /><Servers /><Route /><Wallet /><Speed /><Tools /><Limits /></main>
      <footer>
        <div className="wrap">
          <p>Free and open source. Testnet only, so never send real funds to it. The BNB Chain and Nym logos belong to their owners, who do not endorse this project</p>
          <nav aria-label="Links">
            <a href={REPO}>GitHub</a>
            <a href={`${REPO}/blob/main/ROUTING-REPORT.md`}>Routing report</a>
            <a href={`${REPO}/blob/main/THREAT-MODEL.md`}>Threat model</a>
          </nav>
        </div>
      </footer>
    </MotionConfig>
  );
}
