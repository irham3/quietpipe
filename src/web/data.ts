import report from '../../public/report.json';
import type { AuditFile } from '../audit/audit-file';
import type { FlowResult, Measurement } from '../audit/measure';
import { median } from '../audit/render';

/** The same files the routing report is built from. */
const RUN = report as Measurement;
const AUDITS = import.meta.glob<AuditFile>('../../public/audits/*.json', { eager: true, import: 'default' });

/** Reserved for documentation, so it is nobody's. */
export const YOUR_IP = '203.0.113.24';
export const EXIT_IP = RUN.echo.mixnet;

export const ms = (value: number) => (value < 1000 ? `${value} ms` : `${(value / 1000).toFixed(1)} s`);
export const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

interface Call { name: string; method: string; params: string }

/** Short names and request bodies for the flows in the report, by report label. */
const CALLS: Record<string, Call> = {
  'Latest block': { name: 'Latest block', method: 'eth_blockNumber', params: '[]' },
  'BNB balance': { name: 'BNB balance', method: 'eth_getBalance', params: '["your wallet address", "latest"]' },
  Nonce: { name: 'Nonce', method: 'eth_getTransactionCount', params: '["your wallet address", "pending"]' },
  'Gas price': { name: 'Gas price', method: 'eth_gasPrice', params: '[]' },
  'WBNB balance (BEP-20)': { name: 'WBNB balance', method: 'eth_call', params: '[{ "to": "the WBNB contract", "data": "balanceOf(your wallet)" }]' },
  'Signed broadcast, refused for lack of funds': { name: 'Signed payment', method: 'eth_sendRawTransaction', params: '["your signed transaction"]' },
  'Receipt poll, nothing mined': { name: 'Receipt', method: 'eth_getTransactionReceipt', params: '["a transaction hash"]' },
  'Latest block, BNB Smart Chain': { name: 'Latest block, mainnet', method: 'eth_blockNumber', params: '[]' },
  'Latest block, opBNB testnet': { name: 'Latest block, opBNB', method: 'eth_blockNumber', params: '[]' },
};

export interface TimedCall extends FlowResult, Call { direct: number; nym: number }

export const FLOWS: TimedCall[] = RUN.flows.map((flow) => ({
  ...flow,
  ...(CALLS[flow.label] ?? { name: flow.label, method: '', params: '[]' }),
  direct: median(flow.directMs) ?? 0,
  nym: median(flow.mixnetMs) ?? 0,
}));

export const RUN_FACTS = {
  day: day(RUN.measuredAt),
  calls: RUN.flows.reduce((sum, flow) => sum + flow.mixnetMs.length, 0),
  failures: RUN.flows.reduce((sum, flow) => sum + flow.failures, 0),
  added: median(FLOWS.map((flow) => flow.nym - flow.direct)) ?? 0,
};

/** One captured visit, with the servers that do not belong to the app's own domain. */
export const VISITS = Object.values(AUDITS)
  .map((audit) => {
    const hosts = audit.hosts.filter((host) => !host.firstParty).sort((a, b) => Number(b.gotAddress) - Number(a.gotAddress) || b.requests - a.requests);
    return { app: new URL(audit.url).host.replace(/^(www|app)\./, ''), day: day(audit.capturedAt), walletConnected: audit.walletConnected, hosts, gotAddress: hosts.filter((host) => host.gotAddress).length };
  })
  .sort((a, b) => b.hosts.length - a.hosts.length || b.gotAddress - a.gotAddress);
export type Visit = (typeof VISITS)[number];
