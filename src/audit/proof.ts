import { encodeFunctionData, erc20Abi, parseEther, type PrivateKeyAccount } from 'viem';
import { broadcast, type Transfer } from '../core/broadcast';
import type { Network } from '../core/networks';
import type { createRpc } from '../core/rpc';

const AMOUNT = parseEther('0.00001');
/** WBNB `deposit()`: wraps the BNB sent with the call. */
const DEPOSIT = '0xd0e30db0';

/** Four transactions to our own account: BNB transfer, wrap, BEP-20 transfer, report hash. */
export async function sendProof(request: ReturnType<typeof createRpc>, network: Network, account: PrivateKeyAccount, reportHash: `0x${string}`): Promise<void> {
  const steps: (Transfer & { label: string })[] = [
    { label: 'BNB transfer', to: account.address, value: AMOUNT },
    { label: 'Wrap BNB', to: network.token.address, value: AMOUNT, data: DEPOSIT },
    { label: 'BEP-20 transfer (WBNB)', to: network.token.address, value: 0n, data: encodeFunctionData({ abi: erc20Abi, functionName: 'transfer', args: [account.address, AMOUNT] }) },
    { label: 'Report hash anchor', to: account.address, value: 0n, data: reportHash },
  ];
  for (const { label, ...transfer } of steps) {
    const receipt = await broadcast(request, network, account, transfer, (hash) => {
      console.log(`${label}: signed ${hash}`);
    });
    console.log(`${label}: ${receipt.status} ${network.explorer}/tx/${receipt.transactionHash}`);
    if (receipt.status !== 'success') throw new Error(`${label} reverted`);
  }
}
