import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import { createPublicClient, createWalletClient, custom, formatEther, parseEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bscTestnet } from 'viem/chains';
import { DEFAULT_NETWORK } from '../core/networks';
import { createRpc } from '../core/rpc';

/** Signs locally, broadcasts over the mixnet: one transfer and one report-hash anchor. */
const key = process.env.TESTNET_PRIVATE_KEY;
if (!key?.startsWith('0x')) {
  console.error('set TESTNET_PRIVATE_KEY in .env (testnet only)');
  process.exit(2);
}
const account = privateKeyToAccount(key as `0x${string}`);

await setupMixTunnel();
const transport = custom({ request: createRpc({ url: DEFAULT_NETWORK.rpcUrl, send: mixFetch }) }, { retryCount: 0 });
const reader = createPublicClient({ chain: bscTestnet, transport, pollingInterval: 4000 });
const wallet = createWalletClient({ account, chain: bscTestnet, transport });

const balance = await reader.getBalance({ address: account.address });
console.log(`${account.address} holds ${formatEther(balance)} tBNB`);
if (balance === 0n) {
  console.error('no testnet BNB yet: fund this address from a faucet, then run again');
  process.exit(1);
}

const report = await readFile(new URL('../../public/report.json', import.meta.url));
const sends = [
  { label: 'transfer', value: parseEther('0.00001'), data: undefined },
  { label: 'report hash anchor', value: 0n, data: `0x${createHash('sha256').update(report).digest('hex')}` as const },
];
for (const { label, value, data } of sends) {
  const hash = await wallet.sendTransaction({ to: account.address, value, data });
  const receipt = await reader.waitForTransactionReceipt({ hash });
  console.log(`${label}: ${receipt.status} ${DEFAULT_NETWORK.explorer}/tx/${hash}`);
}
process.exit(0);
