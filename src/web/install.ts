const FILES = 'https://github.com/irham3/quietpipe/releases/latest/download';
/** Redirects to the installers of the latest release, see public/_redirects. */
const SITE = 'https://quietpipe.pages.dev';

/** What each system pastes to install, what starts it afterwards, and the files behind it. */
export const SYSTEMS = {
  macos: {
    name: 'macOS',
    install: `curl -fsSL ${SITE}/install.sh | sh`,
    // The full path works at once; ~/.local/bin is often missing from PATH.
    program: '~/.local/bin/quietpipe',
    terminal: 'Paste it into Terminal',
    downloads: [{ chip: 'Apple silicon', file: 'quietpipe-macos-arm64.tar.gz' }, { chip: 'Intel', file: 'quietpipe-macos-x64.tar.gz' }],
  },
  windows: {
    name: 'Windows',
    install: `irm ${SITE}/install.ps1 | iex`,
    program: 'quietpipe',
    terminal: 'Paste it into PowerShell',
    downloads: [{ chip: 'x64', file: 'quietpipe-windows-x64.zip' }],
  },
  linux: {
    name: 'Linux',
    install: `curl -fsSL ${SITE}/install.sh | sh`,
    program: '~/.local/bin/quietpipe',
    terminal: 'Paste it into a terminal',
    downloads: [{ chip: 'x64', file: 'quietpipe-linux-x64.tar.gz' }, { chip: 'ARM64', file: 'quietpipe-linux-arm64.tar.gz' }],
  },
} as const;
export type System = keyof typeof SYSTEMS;
export const SYSTEM_IDS = Object.keys(SYSTEMS) as System[];
export const downloadUrl = (file: string) => `${FILES}/${file}`;

export function visitorSystem(agent = navigator.userAgent): System {
  if (/Windows/.test(agent)) return 'windows';
  return /Linux|X11|CrOS/.test(agent) && !/Android/.test(agent) ? 'linux' : 'macos';
}
