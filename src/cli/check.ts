import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { generatePrivateKey, privateKeyToAddress } from 'viem/accounts';
import type { AuditFile } from '../audit/audit-file';
import { capture } from '../audit/capture';
import { summarize } from '../core/leaks';

/** Opens a dApp with an empty wallet and prints every server it contacts. */
export async function check(url: string, seconds: number, folder?: string): Promise<void> {
  // A fresh address each run: it holds nothing and nobody can have seen it before.
  const canary = privateKeyToAddress(generatePrivateKey());
  const { requests, walletConnected } = await capture(url, canary, seconds);
  const audit: AuditFile = { url, capturedAt: new Date().toISOString(), seconds, walletConnected, canary, hosts: summarize(requests, url, canary) };

  const third = audit.hosts.filter((host) => !host.firstParty);
  console.log(`${url}: ${audit.hosts.length} hosts saw this machine's IP, ${third.length} of them on other domains.`);
  console.log(`Wallet connected: ${walletConnected ? 'yes' : 'no'}. Hosts that also got the address: ${audit.hosts.filter((h) => h.gotAddress).length}.`);
  console.table(audit.hosts.map(({ host, category, requests: count, gotAddress }) => ({ host, category, requests: count, gotAddress })));

  if (!folder) return;
  await mkdir(folder, { recursive: true });
  const file = join(folder, `${new URL(url).host.replace(/[^a-z0-9.-]/gi, '_')}.json`);
  await writeFile(file, `${JSON.stringify(audit, null, 2)}\n`);
  console.log(`Saved ${file}`);
}
