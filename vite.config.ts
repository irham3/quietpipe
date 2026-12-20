import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';

/**
 * The enforcement half of the bypass guard: no RPC host is listed, so the
 * browser refuses a direct call. `wss:` stays broad because gateway names come
 * from the network at run time; api.ipify.org is the direct IP baseline.
 */
const CSP = [
  "default-src 'self'",
  "script-src 'self' 'wasm-unsafe-eval'",
  "worker-src 'self' blob:",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self' wss: https://validator.nymtech.net https://api.ipify.org",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

function contentSecurityPolicy(): Plugin {
  return {
    name: 'quietpipe-csp',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CSP }, injectTo: 'head-prepend' }],
    generateBundle() {
      // frame-ancestors only works as a response header.
      const headers = { 'Content-Security-Policy': `${CSP}; frame-ancestors 'none'`, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer' };
      // The same headers for Vercel, which ignores `_headers`.
      const vercel = { headers: [{ source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }] };
      this.emitFile({ type: 'asset', fileName: 'vercel.json', source: JSON.stringify(vercel) });
      this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n  Content-Security-Policy: ${CSP}; frame-ancestors 'none'\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n` });
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), contentSecurityPolicy()],
  // The tunnel ships as one large lazy chunk (the Nym WASM client, inlined).
  build: { chunkSizeWarningLimit: 20_000 },
  optimizeDeps: { exclude: ['@nymproject/mix-fetch', '@nymproject/mix-tunnel'] },
});
