import '@fontsource-variable/instrument-sans';
import '@fontsource/commit-mono/latin-400.css';
import 'lenis/dist/lenis.css';
import './styles.css';
import './tube.css';
import './page.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { armGuard } from './net';

armGuard();
// Every picture here is decoration, so one that fails to load leaves calm space instead of a broken icon.
for (const event of ['load', 'error']) {
  document.addEventListener(event, ({ target }) => {
    if (target instanceof HTMLImageElement) target.style.visibility = event === 'error' ? 'hidden' : '';
  }, true);
}

const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
