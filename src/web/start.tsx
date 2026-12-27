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
import { Component, type ReactNode, StrictMode } from 'react';
import { createRoot } from 'react-dom/client';

gsap.registerPlugin(useGSAP, ScrollTrigger);

/** Shown instead of a blank page when something in the page breaks. */
class Recovery extends Component<{ children: ReactNode }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override render() {
    if (!this.state.broken) return this.props.children;
    return (
      <main className="static" role="alert">
        <h1>This page stopped working</h1>
        <p>Your last result and any payment are kept in this browser. Reload to go on.</p>
        <p><button type="button" className="solid" onClick={() => { window.location.reload(); }}>Reload the page</button> <a href="https://github.com/irham3/quietpipe/issues">Report the problem</a></p>
      </main>
    );
  }
}

/** Draws one page into #root. The landing page and the app share everything here. */
export function start(page: ReactNode): void {
  // Every picture here is decoration, so one that fails to load leaves calm space instead of a broken icon.
  for (const event of ['load', 'error']) {
    document.addEventListener(event, ({ target }) => {
      if (target instanceof HTMLImageElement) target.style.visibility = event === 'error' ? 'hidden' : '';
    }, true);
  }
  const root = document.getElementById('root');
  if (root) createRoot(root).render(<StrictMode><Recovery><MotionConfig reducedMotion="user">{page}</MotionConfig></Recovery></StrictMode>);
}
