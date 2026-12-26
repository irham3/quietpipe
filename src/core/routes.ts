export type Route = 'mixnet' | 'clearnet' | 'blocked';

export interface Flow {
  label: string;
  host: string;
  route: Route;
  /** Required for clearnet flows: why this one does not use the mixnet. */
  reason?: string;
  ms: number;
  ok: boolean;
}

export type FlowSink = (flow: Flow) => void;

/** Clearnet flows that exist by design. Everything else must use the mixnet. */
export const CLEARNET_EXCEPTIONS = [
  { flow: 'Loading this site', host: 'the static host', reason: 'The page and its code must arrive before a tunnel can exist.' },
  { flow: 'Mixnet topology', host: 'validator.nymtech.net', reason: 'The client needs the node list before it can send a packet into the mixnet.' },
  { flow: 'Entry gateway', host: 'a Nym gateway (wss)', reason: 'Carries the mixnet packets. The gateway sees your IP, not your destinations.' },
  { flow: 'Direct IP baseline', host: 'api.ipify.org', reason: 'Only when you press compare: the control half of the source-IP check.' },
  { flow: 'Block explorer link', host: 'BscScan or opBNBScan', reason: 'Only when you open the link. The receipt itself is read over the mixnet and shown in the page.' },
  { flow: 'Testnet faucet link', host: 'www.bnbchain.org', reason: 'Only when you open the link. The faucet sees your IP and the address you ask it to fund.' },
] as const;
