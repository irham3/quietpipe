import { type ChildProcess, execFileSync, spawn, spawnSync } from 'node:child_process';
import { strict as assert } from 'node:assert';
import { setTimeout as wait } from 'node:timers/promises';
import { parseArgs } from 'node:util';

/**
 * Uses an unpacked release the way a visitor would, on the system it is for:
 *   node scripts/smoke.ts path/to/quietpipe [--check https://app.example]
 * The program gets an environment without the machine's own Node.js.
 */
const { values, positionals: [program = ''] } = parseArgs({ allowPositionals: true, options: { check: { type: 'string' } } });
const WINDOWS = process.platform === 'win32';
const PORT = 18_545;
const RPC = `http://127.0.0.1:${PORT}`;
const root = process.env.SystemRoot ?? '';
const env = WINDOWS
  ? { SystemRoot: root, Path: `${root}\\System32`, TEMP: process.env.TEMP, LOCALAPPDATA: process.env.LOCALAPPDATA, ProgramFiles: process.env.ProgramFiles, 'ProgramFiles(x86)': process.env['ProgramFiles(x86)'] }
  : { HOME: process.env.HOME, PATH: '/usr/bin:/bin' };
// Windows starts a .cmd file only through its shell.
const options = { env, shell: WINDOWS } as const;
const command = WINDOWS ? `"${program}"` : program;

function run(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(command, args, { ...options, encoding: 'utf8', timeout: 180_000 });
  return { status, stdout, stderr };
}

async function call(method: string, headers: Record<string, string> = {}) {
  const reply = await fetch(RPC, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: [] }), signal: AbortSignal.timeout(90_000) });
  return { status: reply.status, body: (await reply.json()) as { result?: string } };
}

function start(): { child: ChildProcess; ready: Promise<void> } {
  const child = spawn(command, ['proxy', 'bsc', '--port', `${PORT}`], { ...options, stdio: ['ignore', 'pipe', 'inherit'] });
  const ready = new Promise<void>((resolve, reject) => {
    child.stdout.on('data', (data: Buffer) => {
      process.stdout.write(data);
      if (data.includes('Ready.')) resolve();
    });
    child.once('exit', (code) => { reject(new Error(`the proxy stopped with code ${code ?? 'none'}`)); });
  });
  return { child, ready };
}

async function stop(child: ChildProcess) {
  if (WINDOWS) execFileSync('taskkill', ['/pid', `${child.pid ?? 0}`, '/T', '/F']);
  else child.kill('SIGINT');
  await wait(2000);
  await assert.rejects(fetch(RPC), 'the port is still open after stopping');
}

assert.match(run('--version').stdout, /^\d+\.\d+\.\d+\s*$/);
assert.match(run().stdout, /quietpipe proxy/);
for (const wrong of [['prxy'], ['proxy', 'eth'], ['proxy', 'bsc', '--port', 'x'], ['check', 'venus.io'], ['proxy', '--nope']]) {
  const { status, stderr } = run(...wrong);
  assert.equal(status, 2, `quietpipe ${wrong.join(' ')} should be refused`);
  assert.match(stderr, /^quietpipe: /);
}

const first = start();
await first.ready;
assert.equal((await call('eth_chainId')).body.result, '0x38');
const block = Number((await call('eth_blockNumber', { origin: 'chrome-extension://abcdefghijklmnopabcdefghijklmnop' })).body.result);
assert.ok(block > 70_000_000, `unexpected block ${block}`);
assert.equal((await call('eth_chainId', { origin: 'https://example.com' })).status, 403);
const busy = run('proxy', 'bsc', '--port', `${PORT}`);
assert.match(busy.stderr, /port 18545 is in use/);
await stop(first.child);

// Stopping halfway through opening a route must leave nothing behind.
const second = start();
second.ready.catch(() => undefined);
await wait(3000);
await stop(second.child);

if (values.check) {
  const { status, stdout, stderr } = run('check', values.check, '--seconds', '5');
  assert.equal(status, 0, stderr);
  assert.match(stdout, /hosts saw this machine's IP/);
  console.log(stdout.split('\n').slice(0, 2).join('\n'));
}
console.log(`${process.platform} ${process.arch}: BNB Smart Chain block ${block} through Nym`);
