import { describe, expect, it, vi } from 'vitest';
import { createServer, request as httpRequest } from 'node:http';
import type { AddressInfo } from 'node:net';
import { generatePrivateKey, privateKeyToAccount } from 'viem/accounts';
import { createHandler } from '../proxy/handler';
import { broadcast } from './broadcast';
import { BypassError, installGuard } from './guard';
import { summarize } from './leaks';
import { DEFAULT_NETWORK } from './networks';
import { createRpc, type RpcArgs, RpcError } from './rpc';

const ADDRESS = '0x1111111111111111111111111111111111abcdef';

describe('createRpc', () => {
  it('fails instead of falling back when the transport fails', async () => {
    const direct = vi.spyOn(globalThis, 'fetch');
    const flows: boolean[] = [];
    const request = createRpc({ url: 'https://rpc.example', send: () => Promise.reject(new Error('tunnel down')), onFlow: (f) => flows.push(f.ok) });
    await expect(request({ method: 'eth_chainId' })).rejects.toThrow('tunnel down');
    expect(direct).not.toHaveBeenCalled();
    expect(flows).toEqual([false]);
  });

  it('gives up when the reply starts but never finishes', async () => {
    const send = () => Promise.resolve(new Response(new ReadableStream()));
    await expect(createRpc({ url: 'https://rpc.example', send, timeoutMs: 5 })({ method: 'eth_chainId' })).rejects.toThrow('no reply');
  });

  it('surfaces JSON-RPC errors with their code', async () => {
    const send = () => Promise.resolve(new Response(JSON.stringify({ error: { code: -32000, message: 'insufficient funds' } })));
    await expect(createRpc({ url: 'https://rpc.example', send })({ method: 'eth_sendRawTransaction' })).rejects.toEqual(new RpcError('insufficient funds', -32000));
  });
});

describe('installGuard', () => {
  it('refuses a direct request to a routed host and lets others through', async () => {
    const native = vi.fn(() => Promise.resolve(new Response('ok')));
    const target = { fetch: native as unknown as typeof fetch };
    const blocked: string[] = [];
    vi.stubGlobal('location', { href: 'https://app.example/' });
    installGuard(target, new Set(['rpc.example']), (url) => blocked.push(url));
    await expect(target.fetch('https://rpc.example/')).rejects.toBeInstanceOf(BypassError);
    await target.fetch('/local.json');
    expect(blocked).toEqual(['https://rpc.example/']);
    expect(native).toHaveBeenCalledTimes(1);
    vi.unstubAllGlobals();
  });
});

describe('summarize', () => {
  it('finds the address inside calldata and ranks that host first', () => {
    const hosts = summarize(
      [
        { url: 'https://dapp.example/', method: 'GET', resourceType: 'document' },
        { url: 'https://rpc.other/', method: 'POST', resourceType: 'fetch', body: JSON.stringify({ jsonrpc: '2.0', method: 'eth_call', params: [{ data: `0x70a08231000000000000000000000000${ADDRESS.slice(2)}` }] }) },
      ],
      'https://dapp.example/',
      ADDRESS,
    );
    expect(hosts[0]).toMatchObject({ host: 'rpc.other', category: 'rpc', gotAddress: true, firstParty: false, rpcMethods: ['eth_call'] });
    expect(hosts[1]).toMatchObject({ firstParty: true, gotAddress: false });
  });
});

describe('broadcast', () => {
  const account = privateKeyToAccount(generatePrivateKey());
  const chain = (onSend: () => Promise<unknown>) => vi.fn(({ method, params }: RpcArgs): Promise<unknown> => {
    if (method === 'eth_sendRawTransaction') return onSend();
    if (method === 'eth_getTransactionReceipt') return Promise.resolve({ transactionHash: (params as string[])[0], status: '0x1', blockNumber: '0x5', gasUsed: '0x5208', logs: [] });
    return Promise.resolve('0x1');
  });
  const run = (request: ReturnType<typeof chain>) => broadcast(request, DEFAULT_NETWORK, account, { to: account.address, value: 1n }, () => undefined);
  const sends = (request: ReturnType<typeof chain>) => request.mock.calls.filter(([{ method }]) => method === 'eth_sendRawTransaction').length;

  it('checks the receipt instead of sending again when the broadcast reply is lost', async () => {
    const request = chain(() => Promise.reject(new Error('no reply within 60 s')));
    await expect(run(request)).resolves.toMatchObject({ status: 'success' });
    expect(sends(request)).toBe(1);
  });

  it('offers the same signed transaction again when the node is full', async () => {
    vi.useFakeTimers();
    const request = chain(vi.fn().mockRejectedValueOnce(new RpcError('txpool is full', -32003)).mockResolvedValue('0x1'));
    const done = run(request);
    await vi.advanceTimersByTimeAsync(5000);
    vi.useRealTimers();
    await expect(done).resolves.toMatchObject({ status: 'success' });
    const raw = request.mock.calls.filter(([{ method }]) => method === 'eth_sendRawTransaction').map(([{ params }]) => params);
    expect(raw).toHaveLength(2);
    expect(raw[1]).toEqual(raw[0]);
  });

  it('stops when the node refuses the transaction', async () => {
    await expect(run(chain(() => Promise.reject(new RpcError('insufficient funds', -32000))))).rejects.toThrow('insufficient funds');
  });
});

describe('proxy', () => {
  it('serves local tools, refuses web pages and rebound hosts, and never falls back', async () => {
    const send = vi.fn(() => Promise.resolve(new Response('{"result":"0x61"}')));
    const handle = createHandler('https://rpc.example', send, () => undefined);
    const server = createServer((req, res) => void handle(req, res)).listen(0, '127.0.0.1');
    await new Promise((resolve) => server.once('listening', resolve));
    const { port } = server.address() as AddressInfo;
    const post = (headers: Record<string, string>) =>
      new Promise<number | undefined>((resolve, reject) => {
        const req = httpRequest({ port, host: '127.0.0.1', method: 'POST', headers }, (res) => { res.resume(); resolve(res.statusCode); });
        req.on('error', reject).end('{"jsonrpc":"2.0","id":1,"method":"eth_chainId"}');
      });
    expect(await post({ origin: 'https://evil.example' })).toBe(403);
    expect(await post({ host: 'evil.example' })).toBe(403);
    expect(send).not.toHaveBeenCalled();
    expect(await post({ cookie: 'secret' })).toBe(200);
    expect(send).toHaveBeenCalledWith('https://rpc.example', expect.objectContaining({ headers: { 'content-type': 'application/json' } }));
    send.mockRejectedValueOnce(new Error('tunnel down'));
    expect(await post({ origin: 'chrome-extension://abc' })).toBe(502);
    server.close();
  });
});
