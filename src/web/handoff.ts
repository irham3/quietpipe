import { isAddress } from 'viem';
import { NETWORKS, type Network } from '../core/networks';

const KEY = 'quietpipe.ask';
/** An address to look up as soon as the app opens. `tries` counts the routes that already failed for it. */
export interface Ask { network: Network; address: `0x${string}`; tries: number }

/** Passed through this tab's storage, so the address never appears in a URL or the history. */
export function handOver({ network, address, tries }: Ask): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ network: network.id, address, tries }));
  } catch {
    // Storage is blocked: the app then opens with an empty field.
  }
}

export function takeAsk(): Ask | undefined {
  try {
    const text = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    const { network: id, address, tries } = { ...(JSON.parse(text ?? '{}') as Record<string, unknown> | null) };
    const network = NETWORKS.find((n) => n.id === id);
    return network && typeof address === 'string' && isAddress(address) ? { network, address, tries: Number(tries) || 0 } : undefined;
  } catch {
    return undefined;
  }
}
