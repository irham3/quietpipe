import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Page } from 'playwright-core';
import { preview } from 'vite';
import { NETWORKS } from '../core/networks';
import { publish } from './publish';
import type { SiteCheck } from './site-check-file';

/** Uses the wallet in Chrome and looks for RPC hosts in Chrome's network log, which also covers workers. Needs `pnpm build` first. */
const RPC_HOSTS = NETWORKS.map((n) => new URL(n.rpcUrl).host);
const CONTROL_HOST = 'validator.nymtech.net';
/** WBNB on BSC, a public contract. */
const ADDRESS = '0xbb4CdB9CBd36B01bD1cBaEBF2De08d9173bc095c';

/** Reads the balances. A route can go quiet; the page then offers a reload, so take it as a visitor would. */
async function connect(page: Page, url: string): Promise<void> {
  const again = page.getByRole('button', { name: 'Look up', exact: true }).and(page.locator(':enabled'));
  await page.goto(url);
  await page.getByRole('textbox', { name: 'Wallet address' }).fill(ADDRESS);
  await again.click();
  const done = page.getByText('Clear this result');
  for (let attempt = 1; attempt <= 3; attempt++) {
    const failed = page.locator('.find').getByRole('button', { name: 'Try another route' });
    // The page replaces two silent routes by itself before it asks.
    await done.or(failed).waitFor({ timeout: 600_000 });
    if (await done.isVisible()) return;
    console.error(`route ${attempt} failed: ${await page.locator('.state').innerText()}`);
    await failed.click();
    await page.waitForLoadState();
  }
  throw new Error('three routes in a row stopped answering');
}

const folder = await mkdtemp(join(tmpdir(), 'quietpipe-'));
const log = join(folder, 'net.json');
// Not strict: another preview may already hold the port.
const server = await preview({ preview: { port: 4199, strictPort: false }, logLevel: 'warn' });
const siteUrl = server.resolvedUrls?.local[0];
if (!siteUrl) throw new Error('the preview server has no local address');
const browser = await chromium.launch({ channel: 'chrome', chromiumSandbox: true, args: [`--log-net-log=${log}`] });
try {
  const page = await browser.newPage();
  const hosts = new Set<string>();
  const add = (url: string) => {
    const { host, protocol } = new URL(url);
    if (host && !host.startsWith('localhost')) hosts.add(protocol.startsWith('ws') ? `${host} (wss)` : host);
  };
  page.on('request', (request) => { add(request.url()); });
  page.on('websocket', (socket) => { add(socket.url()); });
  await connect(page, new URL('app', siteUrl).href);
  await page.getByRole('button', { name: 'Send through Nym' }).click();
  await page.getByRole('button', { name: 'Send through Nym' }).and(page.locator(':enabled')).waitFor({ timeout: 240_000 });
  // The old line fades out first, so wait for one that reports an outcome.
  const outcome = page.locator('.sent').filter({ hasNotText: /^(Connecting|Signed here)/ });
  await outcome.waitFor();
  const payment = await outcome.innerText();
  const viaNym = Number(await page.locator('.count b').first().innerText());
  // Blocked attempts come last: they name the RPC host, and must still not reach the network log.
  await page.getByRole('button', { name: 'Try to skip Nym' }).click();
  const verdict = page.locator('.verdict').filter({ hasNotText: /^Asking/ });
  await verdict.waitFor();
  const bypass = [await verdict.innerText()];
  const version = browser.version();
  await browser.close();

  // A connection shows up as a DNS lookup or a socket. The blocked attempts are only page events.
  const lines = (await readFile(log, 'utf8')).split('\n');
  const directRpcHosts = RPC_HOSTS.filter((host) => lines.some((line) => line.includes(host)));
  // Without this control an empty or unreadable log would pass.
  if (!lines.some((line) => line.includes(CONTROL_HOST))) throw new Error('the network log does not show a host we know was reached');
  if (viaNym === 0) throw new Error('the wallet sent nothing, so the check proves nothing');
  // Requests to a refused host are still announced to the page's listener.
  const reached = [...hosts].filter((host) => !RPC_HOSTS.includes(host) || directRpcHosts.includes(host)).sort();
  const result: SiteCheck = { checkedAt: new Date().toISOString(), browser: `Chrome ${version}`, viaNym, payment, bypass, hosts: reached, directRpcHosts };
  await writeFile(new URL('../../public/site-check.json', import.meta.url), `${JSON.stringify(result, null, 2)}\n`);
  await publish();
  console.log(result);
  process.exitCode = directRpcHosts.length === 0 ? 0 : 1;
} finally {
  await browser.close();
  await server.close();
  await rm(folder, { recursive: true, force: true });
}
