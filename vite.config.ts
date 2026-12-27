import react from '@vitejs/plugin-react';
import { defineConfig, type Plugin } from 'vite';
import { NETWORKS } from './src/core/networks.ts';
import { CLEARNET_EXCEPTIONS } from './src/core/routes.ts';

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
      // The same for Vercel, which ignores `_headers` and `_redirects`.
      const redirects = ['install.sh', 'install.ps1'].map((file) => ({ source: `/${file}`, destination: `https://github.com/irham3/quietpipe/releases/latest/download/${file}`, permanent: false }));
      const vercel = { cleanUrls: true, redirects, headers: [{ source: '/(.*)', headers: Object.entries(headers).map(([key, value]) => ({ key, value })) }] };
      this.emitFile({ type: 'asset', fileName: 'vercel.json', source: JSON.stringify(vercel) });
      this.emitFile({ type: 'asset', fileName: '_headers', source: `/*\n  Content-Security-Policy: ${CSP}; frame-ancestors 'none'\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: no-referrer\n` });
    },
  };
}

/** Fills the tables in docs.html from the same lists the code uses. */
function docsTables(): Plugin {
  const table = (head: string[], rows: string[][]) =>
    `<table><thead><tr>${head.map((cell) => `<th scope="col">${cell}</th>`).join('')}</tr></thead><tbody>${rows.map(([first = '', ...rest]) => `<tr><th scope="row">${first}</th>${rest.map((cell, i) => `<td data-head="${head[i + 1]}">${cell}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  return {
    name: 'quietpipe-docs-tables',
    transformIndexHtml: (html) =>
      html
        .replace('<!--networks-->', table(['Network', 'Command', 'Chain ID', 'Currency'], NETWORKS.map((n) => [n.name, `<code>quietpipe proxy ${n.id}</code>`, `${n.chainId}`, n.testnet ? 'tBNB' : 'BNB'])))
        .replace('<!--outside-->', table(['Request', 'Goes to', 'Why'], CLEARNET_EXCEPTIONS.map((e) => [e.flow, e.host, e.reason]))),
  };
}

export default defineConfig({
    plugins: [react(), docsTables(), contentSecurityPolicy()],
  // The tunnel ships as one large lazy chunk (the Nym WASM client, inlined).
  build: { chunkSizeWarningLimit: 20_000, rolldownOptions: { input: ['index.html', 'app.html', 'docs.html'] } },
  optimizeDeps: { exclude: ['@nymproject/mix-fetch', '@nymproject/mix-tunnel'] },
});
