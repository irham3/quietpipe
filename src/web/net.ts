import { useSyncExternalStore } from 'react';
import { UnknownRpcError } from 'viem';
import { installGuard } from '../core/guard';
import { NETWORKS } from '../core/networks';
import type { Flow } from '../core/routes';
import type { FetchLike } from '../core/rpc';

/** The browser's own fetch, kept so the bypass test can prove CSP blocks it too. */
export const nativeFetch = window.fetch.bind(window);

export type TunnelState = { status: 'off' | 'starting' } | { status: 'up'; setupMs: number } | { status: 'failed'; error: string };

interface NetState {
  tunnel: TunnelState;
  flows: (Flow & { id: number })[];
}

let state: NetState = { tunnel: { status: 'off' }, flows: [] };
let flowId = 0;
const listeners = new Set<() => void>();

function set(next: Partial<NetState>): void {
  state = { ...state, ...next };
  listeners.forEach((listener) => {
    listener();
  });
}

export function useNet(): NetState {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => state,
  );
}

export function logFlow(flow: Flow): void {
  set({ flows: [{ ...flow, id: ++flowId }, ...state.flows].slice(0, 40) });
}

export function armGuard(): void {
  installGuard(window, new Set(NETWORKS.map((network) => new URL(network.rpcUrl).host)), (url) => {
    logFlow({ label: 'direct fetch', host: new URL(url).host, route: 'blocked', reason: 'Refused by the guard: nothing left the page.', ms: 0, ok: false });
  });
}

let tunnel: Promise<FetchLike> | undefined;
/** The slowest measured setup took 52 s. */
const SETUP_LIMIT = 75_000;

/**
 * Starts the mixnet tunnel once per page. It cannot be rebuilt in place, so a
 * failure means reloading, which also picks a new exit.
 */
export function openTunnel(): Promise<FetchLike> {
  tunnel ??= (async () => {
    set({ tunnel: { status: 'starting' } });
    const started = performance.now();
    try {
      const { mixFetch, setupMixTunnel } = await import('@nymproject/mix-fetch');
      // A fresh identity per page load: visits are not linkable through a stored
      // client key, and a reload after a failure picks another entry gateway.
      await Promise.race([
        setupMixTunnel({ clientId: `quietpipe-${crypto.randomUUID()}` }),
        new Promise((_, reject) => { window.setTimeout(() => { reject(new Error('setup timed out')); }, SETUP_LIMIT); }),
      ]);
      set({ tunnel: { status: 'up', setupMs: Math.round(performance.now() - started) } });
      return mixFetch;
    } catch (error) {
      console.warn('Nym setup failed:', message(error));
      set({ tunnel: { status: 'failed', error: navigator.onLine ? 'Nym did not answer. Nothing was sent' : 'this device is offline. Nothing was sent' } });
      throw error;
    }
  })();
  return tunnel;
}

/** `fetch` over the mixnet. It waits for the tunnel and never goes around it. */
export const mixSend: FetchLike = async (url, init) => (await openTunnel())(url, init);

export function message(error: unknown): string {
  // viem hides the cause of an unknown transport error behind a generic sentence.
  if (error instanceof UnknownRpcError) return error.details;
  if (error && typeof error === 'object' && 'shortMessage' in error && typeof error.shortMessage === 'string') return error.shortMessage;
  return error instanceof Error ? error.message : String(error);
}
