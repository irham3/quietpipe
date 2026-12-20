import { spawnSync } from 'node:child_process';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import { privateKeyToAddress, generatePrivateKey } from 'viem/accounts';
import { DEFAULT_NETWORK } from '../core/networks';
import { walletReads } from '../core/wallet';
import type { AuditFile } from './audit-file';
import { measure } from './measure';
import { renderReport } from './render';

const ROOT = new URL('../../', import.meta.url);
const ATTEMPTS = 3;
const RUNS = 3;

async function run(): Promise<void> {
  const address = privateKeyToAddress(generatePrivateKey());
  const flows = walletReads(DEFAULT_NETWORK, address).map((read) => ({ ...read, url: DEFAULT_NETWORK.rpcUrl }));
  const result = await measure(flows, RUNS);
  if (result.flows.some((flow) => flow.mixnetMs.length === 0)) throw new Error('a flow never completed over the mixnet');

  const dir = new URL('public/audits/', ROOT);
  const names = (await readdir(dir)).filter((n) => n.endsWith('.json') && n !== 'index.json').sort();
  const audits = await Promise.all(names.map(async (n) => JSON.parse(await readFile(new URL(n, dir), 'utf8')) as AuditFile));

  await writeFile(new URL('public/report.json', ROOT), `${JSON.stringify(result, null, 2)}\n`);
  await writeFile(new URL('ROUTING-REPORT.md', ROOT), renderReport(result, audits));
}

// A tunnel cannot be rebuilt in-process after its exit goes quiet, so each
// attempt gets its own process and therefore its own client and exit.
if (process.env.QUIETPIPE_WORKER) {
  await run();
  process.exit(0);
}
for (let attempt = 1; attempt <= ATTEMPTS; attempt++) {
  const child = spawnSync(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
    stdio: 'inherit',
    env: { ...process.env, QUIETPIPE_WORKER: '1' },
    timeout: 8 * 60_000,
  });
  if (child.status === 0) {
    console.log('Wrote ROUTING-REPORT.md and public/report.json');
    process.exit(0);
  }
  console.error(`attempt ${attempt} of ${ATTEMPTS} failed`);
}
process.exit(1);
