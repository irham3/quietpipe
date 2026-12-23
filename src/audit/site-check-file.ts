/** One run of the production build in Chrome, seen from the browser's own network log. */
export interface SiteCheck {
  checkedAt: string;
  browser: string;
  /** Requests the wallet itself listed, by route. */
  viaNym: number;
  /** What the wallet said after a payment from an empty account. */
  payment: string;
  bypass: string[];
  /** Every host the page connected to. */
  hosts: string[];
  /** RPC hosts found anywhere in the browser's network log. Must be empty. */
  directRpcHosts: string[];
}
