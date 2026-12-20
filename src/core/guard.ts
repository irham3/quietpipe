export class BypassError extends Error {
  constructor(readonly url: string) {
    super(`blocked a direct request to ${url}: this host is mixnet-only`);
    this.name = 'BypassError';
  }
}

export interface GuardTarget {
  fetch: typeof fetch;
}

/**
 * Traps direct `fetch` calls to routed hosts and refuses them. The mixnet path
 * never goes through `fetch`, so a hit is a bug. CSP is the enforcement layer;
 * this one gives a readable error and records the attempt.
 */
export function installGuard(target: GuardTarget, routedHosts: ReadonlySet<string>, onBlock: (url: string) => void): () => void {
  const native = target.fetch;
  target.fetch = function guardedFetch(input, init) {
    const url = input instanceof Request ? input.url : input.toString();
    if (routedHosts.has(new URL(url, globalThis.location.href).host)) {
      onBlock(url);
      return Promise.reject(new BypassError(url));
    }
    return native.call(globalThis, input, init);
  };
  return () => {
    target.fetch = native;
  };
}
