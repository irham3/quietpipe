import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { keccak256, parseGwei } from 'viem';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { DEFAULT_NETWORK, NETWORKS } from '../core/networks';
import { walletReads } from '../core/wallet';
import { measure, type TimedFlow } from './measure';
import { publish } from './publish';

const ROOT = new URL('../../', import.meta.url);
const ATTEMPTS = 3;
const RUNS = 15;

/** Everything the wallet sends, from a throwaway account with no funds. */
async function walletFlows(): Promise<TimedFlow[]> {
  const url = DEFAULT_NETWORK.rpcUrl;
  const account = privateKeyToAccount(generatePrivateKey());
  const raw = await account.signTransaction({ chainId: DEFAULT_NETWORK.chainId, type: 'legacy', nonce: 0, gas: 21_000n, gasPrice: parseGwei('1'), to: account.address, value: 1n });
  return [
    ...walletReads(DEFAULT_NETWORK, account.address).map((read) => ({ ...read, url })),
    { label: 'Signed broadcast, refused for lack of funds', method: 'eth_sendRawTransaction', params: [raw], url, refusal: /insufficient funds/i },
    { label: 'Receipt poll, nothing mined', method: 'eth_getTransactionReceipt', params: [keccak256(raw)], url },
    ...NETWORKS.filter((n) => n !== DEFAULT_NETWORK).map((n) => ({ label: `Latest block, ${n.name}`, method: 'eth_blockNumber', params: [], url: n.rpcUrl })),
  ];
}

async function run(): Promise<void> {
  const flows = await walletFlows();
  const result = await measure(flows, RUNS);
  if (result.flows.some((flow) => flow.mixnetMs.length === 0)) throw new Error('a flow never completed over the mixnet');

  await writeFile(new URL('public/report.json', ROOT), `${JSON.stringify(result, null, 2)}\n`);
  await publish();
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
    timeout: 12 * 60_000,
  });
  if (child.status === 0) {
    console.log('Wrote ROUTING-REPORT.md and public/report.json');
    process.exit(0);
  }
  console.error(`attempt ${attempt} of ${ATTEMPTS} failed`);
}
process.exit(1);
