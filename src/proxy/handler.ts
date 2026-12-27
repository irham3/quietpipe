import type { IncomingMessage, ServerResponse } from 'node:http';
import { rpcMethods } from '../core/leaks';
import type { FetchLike } from '../core/rpc';

const MAX_BODY = 1_000_000;
const LOCAL_HOST = /^(127\.0\.0\.1|localhost)(:\d+)?$/;
const EXTENSION = /^(chrome|moz|safari-web)-extension:\/\//;

function reply(res: ServerResponse, status: number, body: string): void {
  res.writeHead(status, { 'content-type': 'application/json' }).end(body);
}

const failure = (code: number, message: string) => JSON.stringify({ jsonrpc: '2.0', id: null, error: { code, message } });

async function readBody(req: IncomingMessage): Promise<string | undefined> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.length;
    if (size > MAX_BODY) return undefined;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * JSON-RPC endpoint for wallets that take a custom RPC URL. Web pages are
 * refused: any site could otherwise reach a port on this machine. The Host
 * check stops DNS rebinding. Only the body goes upstream, never the headers.
 */
export function createHandler(url: string, send: FetchLike, log: (line: string) => void) {
  return async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const { origin, host = '' } = req.headers;
    if (!LOCAL_HOST.test(host) || (origin !== undefined && !EXTENSION.test(origin))) {
      reply(res, 403, failure(-32001, 'only local tools and browser extensions may use this proxy'));
      return;
    }
    if (origin) res.setHeader('access-control-allow-origin', origin).setHeader('access-control-allow-headers', 'content-type');
    if (req.method === 'OPTIONS') {
      res.writeHead(204).end();
      return;
    }
    if (req.method !== 'POST') {
      reply(res, 405, failure(-32600, 'send JSON-RPC with POST'));
      return;
    }
    const body = await readBody(req);
    const methods = rpcMethods(body);
    if (body === undefined || methods.length === 0) {
      reply(res, 400, failure(-32600, 'not a JSON-RPC request, or larger than 1 MB'));
      return;
    }
    // The names come from the caller and are printed in a terminal, so control characters must not pass.
    const names = methods.join(', ').replace(/[^\w, ]/g, '?').slice(0, 200);
    const started = performance.now();
    try {
      const upstream = await send(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });
      reply(res, upstream.status, await upstream.text());
      log(`mixnet  ${names}  ${Math.round(performance.now() - started)} ms`);
    } catch (error) {
      // The answer can get lost after the transaction got through.
      const open = methods.includes('eth_sendRawTransaction');
      reply(res, 502, failure(-32099, open
        ? 'Nym gave no answer, so this transaction may or may not have been sent. Look it up before you send it again'
        : `Nym gave no answer, and nothing was sent directly: ${error instanceof Error ? error.message : String(error)}`));
      log(`failed  ${names}${open ? '  It may still have been sent, so look it up before you send again' : ''}`);
    }
  };
}
