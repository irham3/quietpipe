import { describe, expect, it, vi } from 'vitest';
import { BypassError, installGuard } from './guard';
import { summarize } from './leaks';
import { createRpc, RpcError } from './rpc';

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
