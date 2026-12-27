import '@fontsource-variable/instrument-sans';
import '@fontsource/commit-mono/latin-400.css';
import 'lenis/dist/lenis.css';
import './styles.css';
import './tube.css';
import './page.css';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { MotionConfig } from 'motion/react';
import { type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Draws one page into #root. The landing page and the app share everything here. */
export function start(page: ReactNode): void {
  // Every picture here is decoration, so one that fails to load leaves calm space instead of a broken icon.
  for (const event of ['load', 'error']) {
    document.addEventListener(event, ({ target }) => {
      if (target instanceof HTMLImageElement) target.style.visibility = event === 'error' ? 'hidden' : '';
    }, true);
  }
  const root = document.getElementById('root');
  if (root) createRoot(root).render(<StrictMode><MotionConfig reducedMotion="user">{page}</MotionConfig></StrictMode>);
}
