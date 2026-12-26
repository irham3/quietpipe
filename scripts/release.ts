import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';
import { version } from '../package.json';

/** Builds release/: the archive, its checksum and the installer, ready to attach to a GitHub Release. */
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'release');
const name = `quietpipe-v${version}`;
const app = join(OUT, name);
const modules = join(app, 'lib/node_modules');
// Shipped as published: they load files that sit beside their own code.
const PACKAGES = ['@nymproject/mix-fetch', '@nymproject/mix-tunnel', 'fake-indexeddb', 'playwright-core'];

rmSync(OUT, { recursive: true, force: true });
await build({
  configFile: false,
  root: ROOT,
  publicDir: false,
  logLevel: 'warn',
  ssr: { noExternal: true, external: PACKAGES },
  build: { ssr: 'src/cli/main.ts', outDir: join(app, 'lib'), target: 'node22', rolldownOptions: { output: { entryFileNames: 'main.mjs', codeSplitting: false } } },
});
cpSync(join(ROOT, 'src/audit/canary-wallet.js'), join(app, 'lib/canary-wallet.js'));

// pnpm keeps a package's own dependencies next to its real folder.
const mixFetch = realpathSync(join(ROOT, 'node_modules/@nymproject/mix-fetch'));
const mixTunnel = realpathSync(join(dirname(mixFetch), 'mix-tunnel'));
const folders: Record<string, string> = {
  '@nymproject/mix-fetch': mixFetch,
  '@nymproject/mix-tunnel': mixTunnel,
  'fake-indexeddb': realpathSync(join(dirname(mixTunnel), '../fake-indexeddb')),
  'playwright-core': realpathSync(join(ROOT, 'node_modules/playwright-core')),
};
for (const [id, from] of Object.entries(folders)) {
  // The browser build of the tunnel is 18 MB that Node never reads.
  cpSync(from, join(modules, id), { recursive: true, filter: (path) => !path.includes('mix-tunnel/dist/esm') && !path.endsWith('.map') });
}

mkdirSync(join(app, 'bin'));
cpSync(join(ROOT, 'scripts/quietpipe.sh'), join(app, 'bin/quietpipe'));
chmodSync(join(app, 'bin/quietpipe'), 0o755);
cpSync(join(ROOT, 'LICENSE'), join(app, 'LICENSE'));
writeFileSync(join(app, 'THIRD-PARTY.txt'), `Bundled packages, unmodified apart from leaving out browser builds and source maps:\n\n${PACKAGES.map((id) => {
  const { version: v, license } = JSON.parse(readFileSync(join(modules, id, 'package.json'), 'utf8')) as { version: string; license: string };
  return `${id} ${v}, ${license}, https://www.npmjs.com/package/${id}`;
}).join('\n')}\n\nlib/main.mjs also contains viem and its dependencies (MIT, https://www.npmjs.com/package/viem).\nApache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n`);

const archive = `${name}.tar.gz`;
execFileSync('tar', ['-czf', archive, '--no-xattrs', name], { cwd: OUT, env: { ...process.env, COPYFILE_DISABLE: '1' } });
writeFileSync(join(OUT, 'SHA256SUMS'), `${createHash('sha256').update(readFileSync(join(OUT, archive))).digest('hex')}  ${archive}\n`);
cpSync(join(ROOT, 'scripts/install.sh'), join(OUT, 'install.sh'));
rmSync(app, { recursive: true });
console.log(`release/${archive}, release/SHA256SUMS, release/install.sh`);
