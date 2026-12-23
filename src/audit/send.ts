import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import { formatEther } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { DEFAULT_NETWORK } from '../core/networks';
import { createRpc } from '../core/rpc';
import { sendProof } from './proof';

/** Runs the onchain proof over the mixnet with the testnet key in .env. */
const key = process.env.TESTNET_PRIVATE_KEY;
if (!key?.startsWith('0x')) {
  console.error('set TESTNET_PRIVATE_KEY in .env (testnet only)');
  process.exit(2);
}
const account = privateKeyToAccount(key as `0x${string}`);

await setupMixTunnel();
const request = createRpc({ url: DEFAULT_NETWORK.rpcUrl, send: mixFetch });
const balance = BigInt((await request({ method: 'eth_getBalance', params: [account.address, 'latest'] })) as string);
console.log(`${account.address} holds ${formatEther(balance)} tBNB`);
if (balance === 0n) {
  console.error('no testnet BNB yet: fund this address from a faucet, then run again');
  process.exit(1);
}

const report = await readFile(new URL('../../public/report.json', import.meta.url));
await sendProof(request, DEFAULT_NETWORK, account, `0x${createHash('sha256').update(report).digest('hex')}`);
process.exit(0);
