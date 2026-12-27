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
/** A route opens in 7 to 52 s, now and then slower. One that takes longer than this will not. */
const OPEN_LIMIT = 90_000;
const ANSWER_LIMIT = 60_000;
const DOCS = 'https://quietpipe.pages.dev/docs';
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
  for (let failed = 0; failed < TRIES;) {
    const { code, ready } = await runWorker();
    if (code !== DEAD_ROUTE) process.exit(code);
    failed = ready ? 1 : failed + 1;
    if (failed < TRIES) say('That Nym route does not answer. Trying another one. Your wallet has no connection until it opens.');
  }
  throw new Error(`${TRIES} Nym routes in a row did not answer, so the proxy stopped. Nothing was sent directly.\nCheck your connection and start it again. More help: ${DOCS}#problems`);
}

function runWorker(): Promise<{ code: number; ready: boolean }> {
  return new Promise((resolve, reject) => {
    let ready = false;
    const child = spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1)], { env: { ...process.env, [WORKER]: '1' }, stdio: ['inherit', 'inherit', 'inherit', 'ipc'] });
    const stop = () => {
      child.kill();
      say(ready ? '\nStopped. Switch your wallet back to its usual network to go on without Nym.' : '\nStopped.');
    };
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
      reject(new Error(portProblem(error, network, port)));
    });
    server.listen(port, '127.0.0.1', resolve);
  });

  say('Opening a Nym route. It usually takes under a minute, sometimes two.');
  const opened = openRoute(network);
  let silent = 0;
  let leaving = false;
  const pending = new Set<Promise<Response>>();
  /** Lets open calls finish or time out first, so nobody loses the answer to a payment without a word. */
  const leave = async () => {
    if (leaving) return;
    // The port stays taken while waiting, so no other program can answer the wallet on it.
    leaving = true;
    await Promise.allSettled(pending);
    // Leaves time for the last answers to reach their callers.
    await wait(200);
    process.exit(DEAD_ROUTE);
  };
  const send: FetchLike = async (url, init) => {
    // Calls that arrive early wait for the route.
    await opened;
    if (leaving) throw new Error('this route is being replaced');
    const call = within(ANSWER_LIMIT, mixFetch(url, init));
    pending.add(call);
    try {
      const reply = await call;
      silent = 0;
      return reply;
    } catch (error) {
      silent += 1;
      if (silent >= 2) void leave();
      throw error;
    } finally {
      pending.delete(call);
    }
  };
  const handle = createHandler(network.rpcUrl, send, say);
  server.on('request', (req, res) => {
    void handle(req, res).catch(() => { res.destroy(); });
  });

  const started = performance.now();
  const patience = setInterval(() => { say(`Still opening, ${Math.round((performance.now() - started) / 1000)} s so far.`); }, 20_000);
  await opened.catch(() => process.exit(DEAD_ROUTE));
  clearInterval(patience);
  process.send?.('ready');
  say(`Ready. Add this network to your wallet, or pass the URL to Foundry:

  RPC URL   http://127.0.0.1:${port}
  Chain ID  ${network.chainId}
  Name      ${network.name} through Nym
  Currency  ${network.testnet ? 'tBNB' : 'BNB'}

How to add it in MetaMask or Rabby: ${DOCS}#wallet
Keep this window open. Press Ctrl+C to stop.
Each request sent through Nym is listed below.
`);
}

function portProblem({ code, message }: NodeJS.ErrnoException, { id }: Network, port: number): string {
  const other = `Use another port: quietpipe proxy ${id} --port ${port === 8545 ? 8546 : 8545}`;
  if (code === 'EADDRINUSE') return `port ${port} is in use. Quietpipe may already be running in another window.\n${other}`;
  if (code === 'EACCES') return `this system does not let you use port ${port}.\n${other}`;
  return message;
}

/** Fails when `work` takes too long. The Nym client itself can wait forever. */
function within<T>(ms: number, work: Promise<T>): Promise<T> {
  return Promise.race([work, wait(ms, undefined, { ref: false }).then(() => { throw new Error(`no reply within ${ms / 1000} s`); })]);
}

/** Opens the tunnel and asks one question, because an open tunnel can still have a dead exit. */
async function openRoute(network: Network): Promise<void> {
  await within(OPEN_LIMIT, setupMixTunnel());
  const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] });
  const reply = await within(ANSWER_LIMIT, mixFetch(network.rpcUrl, { method: 'POST', headers: { 'content-type': 'application/json' }, body }));
  const { result } = (await reply.json()) as { result?: string };
  if (Number(result) !== network.chainId) throw new Error('the server answered for another chain');
}
