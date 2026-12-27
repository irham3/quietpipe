import { parseArgs } from 'node:util';
import { version } from '../../package.json';
import { DEFAULT_NETWORK, NETWORKS } from '../core/networks';
import { check } from './check';
import { proxy } from './proxy';

const HELP = `quietpipe ${version}

  quietpipe proxy [${NETWORKS.map((n) => n.id).join(' | ')}] [--port 8545]
      A local RPC URL whose only way out is the Nym mixnet.

  quietpipe check <https://app.example> [--seconds 25] [--out folder]
      Opens the app in Google Chrome with an empty wallet and lists every
      server that sees your IP. This visit does not go through Nym.

  Help, updates and removal: https://quietpipe.pages.dev/docs
`;

class UsageError extends Error {}

function whole(text: string, name: string, max: number): number {
  const value = Number(text);
  if (!Number.isInteger(value) || value < 1 || value > max) throw new UsageError(`--${name} takes a whole number from 1 to ${max}`);
  return value;
}

function read() {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        port: { type: 'string', default: '8545' },
        seconds: { type: 'string', default: '25' },
        out: { type: 'string' },
        help: { type: 'boolean', short: 'h' },
        version: { type: 'boolean', short: 'v' },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
}

async function main(): Promise<void> {
  const { values, positionals: [command, target] } = read();
  if (values.version) {
    console.log(version);
  } else if (values.help || !command) {
    console.log(HELP);
  } else if (command === 'proxy') {
    const network = NETWORKS.find(({ id }) => id === (target ?? DEFAULT_NETWORK.id));
    if (!network) throw new UsageError(`unknown network "${target ?? ''}"`);
    await proxy(network, whole(values.port, 'port', 65_535));
  } else if (command === 'check') {
    if (!target || !/^https?:\/\//.test(target) || !URL.canParse(target)) throw new UsageError('give the full address of an app, such as https://pancakeswap.finance');
    await check(target, whole(values.seconds, 'seconds', 600), values.out);
  } else {
    throw new UsageError(`unknown command "${command}"`);
  }
}

try {
  await main();
} catch (error) {
  console.error(`quietpipe: ${error instanceof Error ? error.message : String(error)}`);
  if (error instanceof UsageError) console.error(`\n${HELP}`);
  process.exit(error instanceof UsageError ? 2 : 1);
}
