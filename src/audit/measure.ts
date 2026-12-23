import dc from 'node:diagnostics_channel';
import type { Socket } from 'node:net';
import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import { ECHO_URL } from '../core/networks';
import { createRpc, type FetchLike, type RpcArgs, RpcError } from '../core/rpc';

export interface TimedFlow extends RpcArgs {
  label: string;
  url: string;
  /** An RPC refusal that counts as the answer, such as a broadcast from an empty account. */
  refusal?: RegExp;
}

export interface FlowResult {
  label: string;
  host: string;
  mixnetMs: number[];
  directMs: number[];
  /** Mixnet attempts that got no answer. */
  failures: number;
  /** Set when every mixnet attempt failed. */
  error?: string;
}

export interface Measurement {
  node: string;
  measuredAt: string;
  setupMs: number;
  echo: { service: string; mixnet: string; differs: boolean };
  sockets: { phase: string; host: string; port: number }[];
  bypassHosts: string[];
  flows: FlowResult[];
}

type Phase = 'setup' | 'app' | 'baseline';

/** Records every TCP connection attempt this process makes, tagged by phase. */
function watchSockets() {
  const sockets: Measurement['sockets'] = [];
  const state: { phase: Phase } = { phase: 'setup' };
  dc.subscribe('net.client.socket', (message) => {
    const { socket } = message as { socket: Socket };
    const phase = state.phase;
    let name: string | undefined;
    let recorded = false;
    socket.once('lookup', (_error, _address, _family, host: string) => {
      name = host;
    });
    socket.on('connectionAttempt', (ip: string, port: number) => {
      if (recorded) return;
      recorded = true;
      sockets.push({ phase, host: name ?? ip, port });
    });
  });
  return { sockets, state };
}

async function sourceIp(send: FetchLike): Promise<string> {
  const response = await send(ECHO_URL);
  const ip = (await response.text()).trim();
  if (!response.ok || !/^[0-9a-f.:]+$/i.test(ip)) throw new Error(`echo service did not return an IP (HTTP ${response.status})`);
  return ip;
}

async function time(flow: TimedFlow, send: FetchLike): Promise<number> {
  const request = createRpc({ url: flow.url, send });
  const started = performance.now();
  try {
    await request({ method: flow.method, params: flow.params });
  } catch (error) {
    if (!(error instanceof RpcError && flow.refusal?.test(error.message))) throw error;
  }
  return Math.round(performance.now() - started);
}

export async function measure(flows: readonly TimedFlow[], runs: number): Promise<Measurement> {
  const { sockets, state } = watchSockets();
  const started = performance.now();
  await setupMixTunnel();
  const setupMs = Math.round(performance.now() - started);

  state.phase = 'app';
  const mixnetIp = await sourceIp(mixFetch);
  const results: FlowResult[] = [];
  for (const flow of flows) {
    const result: FlowResult = { label: flow.label, host: new URL(flow.url).host, mixnetMs: [], directMs: [], failures: 0 };
    for (let run = 0; run < runs; run++) {
      try {
        result.mixnetMs.push(await time(flow, mixFetch));
      } catch (error) {
        result.failures++;
        result.error = error instanceof Error ? error.message : String(error);
      }
    }
    if (result.mixnetMs.length > 0) delete result.error;
    results.push(result);
  }

  // The direct half runs afterwards: an open direct socket would hide a later bypass.
  state.phase = 'baseline';
  const directIp = await sourceIp(fetch);
  for (const [index, flow] of flows.entries()) {
    for (let run = 0; run < runs; run++) {
      await time(flow, fetch).then(
        (ms) => results[index]?.directMs.push(ms),
        () => undefined,
      );
    }
  }

  const tunnelHosts = new Set(sockets.filter((s) => s.phase === 'setup').map((s) => s.host));
  const bypassHosts = [...new Set(sockets.filter((s) => s.phase === 'app' && !tunnelHosts.has(s.host)).map((s) => s.host))];
  return {
    node: process.versions.node,
    measuredAt: new Date().toISOString(),
    setupMs,
    // The direct address is this machine's own, so only the comparison is kept.
    echo: { service: ECHO_URL, mixnet: mixnetIp, differs: mixnetIp !== directIp },
    sockets,
    bypassHosts,
    flows: results,
  };
}
