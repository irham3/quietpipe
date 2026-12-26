import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { setTimeout as wait } from 'node:timers/promises';
import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import type { Network } from '../core/networks';
import type { FetchLike } from '../core/rpc';
import { createHandler } from '../proxy/handler';

const WORKER = 'QUIETPIPE_WORKER';
/** Exit code of a worker whose Nym route does not answer. */
const DEAD_ROUTE = 75;
const TRIES = 5;
const say = (line: string) => { process.stdout.write(`${line}\n`); };

/**
 * Gives a wallet or Foundry an RPC URL whose upstream is the mixnet. A tunnel
 * can't be rebuilt inside a process, so each route gets a process of its own
 * and a dead one is replaced. Nothing is ever sent directly.
 */
export async function proxy(network: Network, port: number): Promise<void> {
  if (process.env[WORKER]) {
    await serve(network, port);
    return;
  }
  say('Opening a Nym route. This can take a minute.');
  for (let failed = 0; failed < TRIES;) {
    const { code, ready } = await runWorker();
    if (code !== DEAD_ROUTE) process.exit(code);
    failed = ready ? 1 : failed + 1;
    say('That Nym route does not answer. Trying another one.');
  }
  throw new Error(`${TRIES} Nym routes in a row did not answer. Nothing was sent directly. Try again later`);
}

function runWorker(): Promise<{ code: number; ready: boolean }> {
  return new Promise((resolve, reject) => {
    let ready = false;
    const child = spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { env: { ...process.env, [WORKER]: '1' }, stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
    const stop = () => { child.kill(); };
    process.once('SIGTERM', stop).once('SIGINT', stop);
    child.once('error', reject);
    child.once('message', () => { ready = true; });
    child.once('exit', (code) => {
      process.off('SIGTERM', stop).off('SIGINT', stop);
      resolve({ code: code ?? 0, ready });
    });
  });
}

async function serve(network: Network, port: number): Promise<void> {
  // The Nym client narrates every step. Only our own lines are useful here.
  if (!process.env.QUIETPIPE_DEBUG) console.log = console.info = console.debug = console.warn = () => undefined;
  // The parent is gone, so nobody could stop this process any more.
  process.once('disconnect', () => { process.exit(0); });

  const server = createServer();
  // Takes the port first: finding it busy after a minute of waiting would be unkind.
  await new Promise<void>((resolve, reject) => {
    server.once('error', (error: NodeJS.ErrnoException) => {
      reject(error.code === 'EADDRINUSE' ? new Error(`port ${port} is in use. Try another one: --port ${port + 1}`) : error);
    });
    server.listen(port, '127.0.0.1', resolve);
  });

  const opened = openRoute(network);
  let silent = 0;
  const send: FetchLike = async (url, init) => {
    // Calls that arrive early wait for the route.
    await opened;
    try {
      const reply = await mixFetch(url, init);
      silent = 0;
      return reply;
    } catch (error) {
      silent += 1;
      // Leaves time for this error to reach the caller.
      if (silent >= 2) void wait(200).then(() => process.exit(DEAD_ROUTE));
      throw error;
    }
  };
  const handle = createHandler(network.rpcUrl, send, say);
  server.on('request', (req, res) => {
    void handle(req, res).catch(() => { res.destroy(); });
  });

  await opened.catch(() => process.exit(DEAD_ROUTE));
  process.send?.('ready');
  say(`Ready. Add this network to your wallet, or pass the URL to Foundry:

  RPC URL   http://127.0.0.1:${port}
  Chain ID  ${network.chainId}
  Name      ${network.name} through Nym
  Currency  ${network.testnet ? 'tBNB' : 'BNB'}

Keep this window open. Press Ctrl+C to stop.
`);
}

/** Opens the tunnel and asks one question, because an open tunnel can still have a dead exit. */
async function openRoute(network: Network): Promise<void> {
  await setupMixTunnel();
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] });
  const reply = await mixFetch(network.rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body, signal: AbortSignal.timeout(45_000) });
  const { result } = (await reply.json()) as { result?: string };
  if (Number(result) !== network.chainId) throw new Error('the server answered for another chain');
}
