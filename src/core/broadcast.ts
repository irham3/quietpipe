import { type Chain, createPublicClient, custom, defineChain, keccak256, type PrivateKeyAccount, type TransactionReceipt } from 'viem';
import type { Network } from './networks';
import { type RpcArgs, RpcError } from './rpc';

type Request = (args: RpcArgs) => Promise<unknown>;

export interface Transfer {
  to: `0x${string}`;
  value: bigint;
  data?: `0x${string}`;
}

/** Signing needs only the id and the gas currency; `viem/chains` would ship every chain. */
export const chainFor = (network: Network): Chain =>
  defineChain({ id: network.chainId, name: network.name, nativeCurrency: { name: 'BNB', symbol: 'BNB', decimals: 18 }, rpcUrls: { default: { http: [network.rpcUrl] } } });

/** A busy node turned the transaction away. The same signed bytes can go again, so nothing is sent twice. */
const POOL_FULL = /txpool is full/i;
/** The node has these exact bytes already, so an earlier try got through. */
const KNOWN = /already known/i;
const MAX_ATTEMPTS = 8;

/**
 * Signs locally, broadcasts and polls for the receipt over `request`. The hash
 * is known before the broadcast, so a reply lost in the mixnet turns into a
 * receipt check instead of an invitation to send twice.
 */
export async function broadcast(request: Request, network: Network, account: PrivateKeyAccount, transfer: Transfer, onHash: (hash: `0x${string}`) => void): Promise<TransactionReceipt> {
  const client = createPublicClient({ chain: chainFor(network), transport: custom({ request }, { retryCount: 0 }), pollingInterval: 4000 });
  const [nonce, gasPrice, gas] = [
    await client.getTransactionCount({ address: account.address, blockTag: 'pending' }),
    await client.getGasPrice(),
    await client.estimateGas({ account, ...transfer }),
  ];
  const raw = await account.signTransaction({ chainId: network.chainId, type: 'legacy', nonce, gasPrice, gas, ...transfer });
  const hash = keccak256(raw);
  onHash(hash);
  for (let attempt = 1; ; attempt++) {
    try {
      await request({ method: 'eth_sendRawTransaction', params: [raw] });
      break;
    } catch (error) {
      // A JSON-RPC error is a refusal by the node. Anything else leaves the outcome open.
      if (!(error instanceof RpcError) || error.code === -32603 || KNOWN.test(error.message)) break;
      if (!POOL_FULL.test(error.message) || attempt === MAX_ATTEMPTS) throw error;
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }
  return client.waitForTransactionReceipt({ hash, timeout: 180_000 });
}
