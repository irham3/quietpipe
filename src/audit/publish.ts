import { readdir, readFile, writeFile } from 'node:fs/promises';
import type { AuditFile } from './audit-file';
import type { Measurement } from './measure';
import { renderReport } from './render';
import type { SiteCheck } from './site-check-file';

const ROOT = new URL('../../', import.meta.url);
const read = async <T>(path: string) => JSON.parse(await readFile(new URL(path, ROOT), 'utf8')) as T;

/** Writes ROUTING-REPORT.md from the JSON files the other scripts leave in public/. */
export async function publish(): Promise<void> {
  const names = (await readdir(new URL('public/audits/', ROOT))).filter((n) => n.endsWith('.json') && n !== 'index.json').sort();
  const audits = await Promise.all(names.map((n) => read<AuditFile>(`public/audits/${n}`)));
  const report = renderReport(await read<Measurement>('public/report.json'), audits, await read<SiteCheck>('public/site-check.json'));
  await writeFile(new URL('ROUTING-REPORT.md', ROOT), report);
}
