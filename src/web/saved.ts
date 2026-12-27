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

const optional = (value: object, key: string, type: 'string' | 'number') => {
  const found: unknown = Reflect.get(value, key);
  return found === undefined || typeof found === type;
};

const isExchange = (value: unknown): value is Exchange =>
  typeof value === 'object' && value !== null && 'label' in value && 'request' in value && 'sentAt' in value
  && typeof value.label === 'string' && typeof value.request === 'string' && typeof value.sentAt === 'number'
  && optional(value, 'response', 'string') && optional(value, 'value', 'string') && optional(value, 'gotAt', 'number');

export function saveLookup(lookup: Lookup | undefined): void {
  write(LOOKUP, lookup && { ...lookup, network: lookup.network.id });
}

/** Runs `then` when another tab clears the last lookup. Returns the way to stop listening. */
export function onLookupCleared(then: () => void): () => void {
  const listen = ({ key, newValue }: StorageEvent) => { if (key === LOOKUP && newValue === null) then(); };
  window.addEventListener('storage', listen);
  return () => { window.removeEventListener('storage', listen); };
}

export function savedLookup(): Lookup | undefined {
  const { network: id, address, exchanges, ip, at } = read(LOOKUP);
  const network = NETWORKS.find((n) => n.id === id);
  if (!network || typeof address !== 'string' || !isAddress(address) || typeof at !== 'string' || !Array.isArray(exchanges) || !exchanges.every(isExchange)) return undefined;
  return { run: 0, network, address, exchanges, at, ip: typeof ip === 'string' ? ip : undefined };
}

export function savePayment(payment: Payment | undefined): void {
  write(PAYMENT, payment && { ...payment, network: payment.network.id });
}

export function savedPayment(): Payment | undefined {
  const { network: id, hash, status, done } = read(PAYMENT);
  const network = NETWORKS.find((n) => n.id === id);
  if (!network || typeof hash !== 'string' || !isHash(hash) || typeof status !== 'string') return undefined;
  return done === true ? { network, hash, status, done } : { network, hash, status: 'Sent earlier, and not seen in a block yet' };
}
