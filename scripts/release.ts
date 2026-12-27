import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'vite';

/**
 * Builds release/: one archive per system and processor with its own Node.js inside,
 * the checksums and the installers, ready to attach to a GitHub Release.
 */
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const OUT = join(ROOT, 'release');
const CACHE = join(ROOT, 'node_modules/.cache/node-downloads');
const app = join(OUT, 'quietpipe');
const NODE = 'v24.24.0';
/** Checksums from https://nodejs.org/dist/v24.24.0/SHASUMS256.txt */
const TARGETS = [
  { id: 'macos-arm64', node: `node-${NODE}-darwin-arm64.tar.gz`, sha256: 'a729e07b7a04780eaf657544ab0a6d6c25a64a06f835cbc4caf50d9fe4126e14' },
  { id: 'macos-x64', node: `node-${NODE}-darwin-x64.tar.gz`, sha256: '584e8ea7a28ae61bd74d550c23883026b6febf7c0def35588a0ff62128875272' },
  { id: 'linux-arm64', node: `node-${NODE}-linux-arm64.tar.gz`, sha256: 'b6f6681e3560e4d61ffbcd6686e25640624276f4b6b28015647bbeee0fb9a5a8' },
  { id: 'linux-x64', node: `node-${NODE}-linux-x64.tar.gz`, sha256: 'dde10a3a9dc4b3a942ecd0aef322dd9ed3ad869eebe7988cfba8101efd6ea937' },
  { id: 'windows-x64', node: 'win-x64/node.exe', sha256: '48d1892809ac34d21aed7b21b3fbf6d6a4273b34a6637215e02f2d8fcefcb38e' },
] as const;
type Target = (typeof TARGETS)[number];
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

cpSync(join(ROOT, 'LICENSE'), join(app, 'LICENSE'));
writeFileSync(join(app, 'THIRD-PARTY.txt'), `Bundled packages, unmodified apart from leaving out browser builds and source maps:\n\n${PACKAGES.map((id) => {
  const { version: v, license } = JSON.parse(readFileSync(join(modules, id, 'package.json'), 'utf8')) as { version: string; license: string };
  return `${id} ${v}, ${license}, https://www.npmjs.com/package/${id}`;
}).join('\n')}\n\nlib/main.mjs also contains viem and its dependencies (MIT, https://www.npmjs.com/package/viem).\nApache License 2.0: https://www.apache.org/licenses/LICENSE-2.0\n\nNode.js ${NODE}, unmodified, from https://nodejs.org/dist/${NODE}/. Its license: https://github.com/nodejs/node/blob/${NODE}/LICENSE\n`);

const sha256 = (data: Uint8Array) => createHash('sha256').update(data).digest('hex');

/** The official download for one system, kept between runs and checked every time. */
async function nodeDownload({ id, node, sha256: want }: Target): Promise<string> {
  const file = join(CACHE, `${NODE}-${id}`);
  if (!existsSync(file)) {
    const reply = await fetch(`https://nodejs.org/dist/${NODE}/${node}`);
    if (!reply.ok) throw new Error(`nodejs.org answered ${reply.status} for ${node}`);
    mkdirSync(CACHE, { recursive: true });
    writeFileSync(file, new Uint8Array(await reply.arrayBuffer()));
  }
  if (sha256(readFileSync(file)) !== want) {
    rmSync(file);
    throw new Error(`${node} does not match its checksum`);
  }
  return file;
}

const options = { cwd: OUT, env: { ...process.env, COPYFILE_DISABLE: '1' } };
/** Adds the system's own Node.js and launcher to the shared files, packs them, and takes the two out again. */
async function pack(target: Target): Promise<string> {
  const download = await nodeDownload(target);
  const windows = target.id === 'windows-x64';
  const node = join(app, windows ? 'node.exe' : 'node');
  const launcher = join(app, windows ? 'quietpipe.cmd' : 'quietpipe');
  if (windows) cpSync(download, node);
  else writeFileSync(node, execFileSync('tar', ['-xzOf', download, `${target.node.replace('.tar.gz', '')}/bin/node`], { maxBuffer: 2 ** 28 }));
  cpSync(join(ROOT, 'scripts', windows ? 'quietpipe.cmd' : 'quietpipe.sh'), launcher);
  chmodSync(node, 0o755);
  chmodSync(launcher, 0o755);
  const archive = `quietpipe-${target.id}.${windows ? 'zip' : 'tar.gz'}`;
  if (windows) execFileSync('zip', ['-qrX', archive, 'quietpipe'], options);
  else execFileSync('tar', ['-czf', archive, '--no-xattrs', 'quietpipe'], options);
  rmSync(node);
  rmSync(launcher);
  return archive;
}

const archives: string[] = [];
for (const target of TARGETS) archives.push(await pack(target));
rmSync(app, { recursive: true });
writeFileSync(join(OUT, 'SHA256SUMS'), archives.map((file) => `${sha256(readFileSync(join(OUT, file)))}  ${file}\n`).join(''));
for (const installer of ['install.sh', 'install.ps1']) cpSync(join(ROOT, 'scripts', installer), join(OUT, installer));
console.log(`release/ holds ${archives.join(', ')}, SHA256SUMS, install.sh and install.ps1`);
