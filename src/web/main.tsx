import '@fontsource-variable/instrument-sans';
import '@fontsource/commit-mono/latin-400.css';
import 'lenis/dist/lenis.css';
import './styles.css';
import './tube.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { armGuard } from './net';

armGuard();
const root = document.getElementById('root');
if (root) {
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  );
}
