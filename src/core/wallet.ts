import { encodeFunctionData, erc20Abi } from 'viem';
import type { Network } from './networks';
import type { RpcArgs } from './rpc';

/** The reads the wallet makes. The web app and the routing report share this list. */
export function walletReads(network: Network, address: `0x${string}`): (RpcArgs & { label: string })[] {
  const balanceOf = encodeFunctionData({ abi: erc20Abi, functionName: 'balanceOf', args: [address] });
  return [
    { label: 'Latest block', method: 'eth_blockNumber', params: [] },
    { label: 'BNB balance', method: 'eth_getBalance', params: [address, 'latest'] },
    { label: 'Nonce', method: 'eth_getTransactionCount', params: [address, 'pending'] },
    { label: 'Gas price', method: 'eth_gasPrice', params: [] },
    { label: `${network.token.symbol} balance (BEP-20)`, method: 'eth_call', params: [{ to: network.token.address, data: balanceOf }, 'latest'] },
  ];
}
