import { fileURLToPath } from 'node:url';
import { chromium, type Locator, type Page } from 'playwright-core';
import type { CapturedRequest } from '../core/leaks';

const CANARY_WALLET = fileURLToPath(new URL('./canary-wallet.js', import.meta.url));

/** Best effort: open the connect dialog and pick the injected wallet. */
async function pressConnect(page: Page): Promise<void> {
  const click = (target: Locator) =>
    target
      .click({ timeout: 4000 })
      .then(() => true)
      .catch(() => false);
  if (!(await click(page.getByRole('button', { name: /^\s*connect( wallet)?\s*$/i }).first()))) return;
  // Wallet lists render as buttons, rows or tiles, so match the label itself.
  if (!(await click(page.getByText(/^\s*metamask\s*$/i).last()))) return;
  // Multi-chain dialogs then ask which chain family to use.
  await page.waitForTimeout(1500);
  await click(page.getByText(/^\s*(evm|ethereum|bnb chain)\s*$/i).first());
}

export async function capture(url: string, address: string, seconds: number) {
  const browser = await chromium.launch({ channel: 'chrome', headless: true, chromiumSandbox: true }).catch((error: unknown) => {
    throw new Error('Google Chrome did not start. This check needs it installed: https://www.google.com/chrome', { cause: error });
  });
  try {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    await context.addInitScript({ content: `window.quietpipeCanary = ${JSON.stringify(address)};` });
    await context.addInitScript({ path: CANARY_WALLET });
    const requests: CapturedRequest[] = [];
    context.on('request', (request) => {
      requests.push({
        url: request.url(),
        method: request.method(),
        body: request.postData() ?? undefined,
        headers: request.headers(),
        resourceType: request.resourceType(),
      });
    });
    const page = await context.newPage();
    page.on('websocket', (socket) => {
      requests.push({ url: socket.url(), method: 'GET', resourceType: 'websocket' });
      socket.on('framesent', ({ payload }) => {
        requests.push({ url: socket.url(), method: 'SEND', body: payload.toString(), resourceType: 'websocket' });
      });
    });
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 }).catch((error: unknown) => {
      throw new Error(`${url} did not open. Check the address and your connection`, { cause: error });
    });
    await page.waitForTimeout(6000);
    await pressConnect(page);
    await page.waitForTimeout(seconds * 1000);
    const walletConnected = await page.evaluate(() => (window as Window & { canaryAsked?: boolean }).canaryAsked === true);
    return { requests, walletConnected };
  } finally {
    await browser.close();
  }
}
