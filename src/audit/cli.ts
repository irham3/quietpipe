import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { generatePrivateKey, privateKeyToAddress } from 'viem/accounts';
import { summarize } from '../core/leaks';
import type { AuditFile } from './audit-file';
import { capture } from './capture';

const OUT = new URL('../../public/audits/', import.meta.url);
const { values, positionals } = parseArgs({ allowPositionals: true, options: { seconds: { type: 'string', default: '25' } } });
const target = positionals[0];
const seconds = Number(values.seconds);
if (!target?.startsWith('http') || !(seconds > 0)) {
  console.error('usage: pnpm leaks <https://dapp.example> [--seconds 25]');
  process.exit(2);
}

// A fresh address each run: it holds nothing and nobody can have seen it before.
const canary = privateKeyToAddress(generatePrivateKey());
const { requests, walletConnected } = await capture(target, canary, seconds);
const audit: AuditFile = {
  url: target,
  capturedAt: new Date().toISOString(),
  seconds,
  walletConnected,
  canary,
  hosts: summarize(requests, target, canary),
};

await mkdir(OUT, { recursive: true });
const name = new URL(target).host.replace(/[^a-z0-9.-]/gi, '_');
await writeFile(new URL(`${name}.json`, OUT), `${JSON.stringify(audit, null, 2)}\n`);
const files = (await readdir(OUT)).filter((file) => file.endsWith('.json') && file !== 'index.json').sort();
await writeFile(new URL('index.json', OUT), `${JSON.stringify(files)}\n`);

const third = audit.hosts.filter((host) => !host.firstParty);
console.log(`${target}: ${audit.hosts.length} hosts saw this machine's IP, ${third.length} of them on other domains.`);
console.log(`Wallet connected: ${walletConnected ? 'yes' : 'no'}. Hosts that also got the address: ${audit.hosts.filter((h) => h.gotAddress).length}.`);
console.table(audit.hosts.map(({ host, category, requests: count, gotAddress }) => ({ host, category, requests: count, gotAddress })));
