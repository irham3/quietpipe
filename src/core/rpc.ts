import type { FlowSink, Route } from './routes';

export type FetchLike = (url: string, init?: RequestInit) => Promise<Response>;

export interface RpcArgs {
  method: string;
  params?: unknown;
}

export interface RpcOptions {
  url: string;
  /** The only way out. There is no fallback: if it fails, the request fails. */
  send: FetchLike;
  route?: Route;
  onFlow?: FlowSink;
  timeoutMs?: number;
}

export class RpcError extends Error {
  constructor(
    message: string,
    readonly code: number,
    readonly data?: unknown,
  ) {
    super(message);
    this.name = 'RpcError';
  }
}

interface RpcReply {
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      reject(new Error(`no reply within ${Math.round(ms / 1000)} s`));
    }, ms);
    work.then(resolve, reject).finally(() => {
      clearTimeout(timer);
    });
  });
}

/**
 * An EIP-1193 `request` function over one transport. Plug it into viem with
 * `custom({ request }, { retryCount: 0 })`, or hand it to anything that takes
 * an EIP-1193 provider.
 */
export function createRpc({ url, send, route = 'mixnet', onFlow, timeoutMs = 60_000 }: RpcOptions) {
  let nextId = 0;
  const host = new URL(url).host;

  return async function request({ method, params = [] }: RpcArgs): Promise<unknown> {
    const started = performance.now();
    let ok = false;
    try {
      const init = {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ jsonrpc: '2.0', id: ++nextId, method, params }),
      };
      const exchange = async () => {
        const response = await send(url, init);
        if (!response.ok) throw new RpcError(`${host} answered HTTP ${response.status}`, -32603);
        return (await response.json()) as RpcReply;
      };
      // The limit covers the body too: a route can go quiet halfway through a reply.
      const reply = await withTimeout(exchange(), timeoutMs);
      if (reply.error) throw new RpcError(reply.error.message, reply.error.code, reply.error.data);
      ok = true;
      return reply.result;
    } finally {
      onFlow?.({ label: method, host, route, ms: Math.round(performance.now() - started), ok });
    }
  };
}
