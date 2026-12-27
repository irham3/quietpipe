import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { useEffect } from 'react';
import { REDUCED } from './hooks';

export function useSmoothScroll(): void {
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
