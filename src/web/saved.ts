import { isAddress, isHash } from 'viem';
import { NETWORKS } from '../core/networks';
import type { Exchange, Lookup, Payment } from './wallet';

/** The last result of each kind, kept in this browser so a reload does not lose it. */
const LOOKUP = 'quietpipe.last-lookup';
const PAYMENT = 'quietpipe.last-payment';

function write(key: string, value: object | undefined): void {
  try {
    if (value) localStorage.setItem(key, JSON.stringify(value));
    else localStorage.removeItem(key);
  } catch {
    // Storage is blocked: the result then lasts until the page closes.
  }
}

function read(key: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    return typeof value === 'object' && value !== null ? { ...value } : {};
  } catch {
    return {};
  }
}

const isExchange = (value: unknown): value is Exchange =>
  typeof value === 'object' && value !== null && 'label' in value && 'request' in value && 'sentAt' in value
  && typeof value.label === 'string' && typeof value.request === 'string' && typeof value.sentAt === 'number';

export function saveLookup(lookup: Lookup | undefined): void {
  write(LOOKUP, lookup && { ...lookup, network: lookup.network.id });
}

export function savedLookup(): Lookup | undefined {
  const { network: id, address, exchanges, ip, at } = read(LOOKUP);
  const network = NETWORKS.find((n) => n.id === id);
  if (!network || typeof address !== 'string' || !isAddress(address) || typeof at !== 'string' || !Array.isArray(exchanges) || !exchanges.every(isExchange)) return undefined;
  return { run: 0, network, address, exchanges, at, ip: typeof ip === 'string' ? ip : undefined };
}

/** Only a payment with a hash is worth keeping: nothing else left the page. */
export function savePayment(payment: Payment): void {
  if (payment.hash) write(PAYMENT, { ...payment, network: payment.network.id });
}

export function savedPayment(): Payment | undefined {
  const { network: id, hash, status, done } = read(PAYMENT);
  const network = NETWORKS.find((n) => n.id === id);
  if (!network || typeof hash !== 'string' || !isHash(hash) || typeof status !== 'string') return undefined;
  return done === true ? { network, hash, status, done } : { network, hash, status: 'Sent earlier, and not seen in a block yet' };
}
