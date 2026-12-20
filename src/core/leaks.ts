export interface CapturedRequest {
  url: string;
  method: string;
  body?: string;
  headers?: Record<string, string>;
  resourceType: string;
}

export type Category = 'rpc' | 'analytics' | 'wallet-service' | 'asset' | 'api';

export interface HostReport {
  host: string;
  firstParty: boolean;
  category: Category;
  requests: number;
  /** The canary wallet address appeared in a URL, header or body sent to this host. */
  gotAddress: boolean;
  rpcMethods: string[];
}

const ANALYTICS =
  /(google-analytics|googletagmanager|analytics\.google|doubleclick|segment\.(io|com)|mixpanel|amplitude|sentry|datadoghq|hotjar|posthog|vercel-insights|cloudflareinsights|clarity\.ms|snowplow|branch\.io|intercom|statsig|growthbook|fullstory|logrocket)/i;
const WALLET_SERVICE = /(walletconnect|reown|web3modal|rainbow|privy|magic\.link|web3auth|particle\.network|dynamic\.xyz)/i;
const ASSET_TYPES = new Set(['image', 'font', 'stylesheet', 'script', 'media', 'document', 'manifest']);

/** Last two DNS labels. Good enough to tell a dApp from the third parties it calls. */
function site(host: string): string {
  return host.split(':')[0]?.split('.').slice(-2).join('.') ?? host;
}

export function rpcMethods(body: string | undefined): string[] {
  if (!body?.includes('jsonrpc')) return [];
  try {
    const parsed: unknown = JSON.parse(body);
    return (Array.isArray(parsed) ? parsed : [parsed]).flatMap((call: unknown) => {
      const method = typeof call === 'object' && call !== null && 'method' in call ? call.method : undefined;
      return typeof method === 'string' ? [method] : [];
    });
  } catch {
    return [];
  }
}

export function carriesAddress(request: CapturedRequest, address: string): boolean {
  // Matching without the 0x prefix also catches ABI-encoded calldata.
  const needle = address.toLowerCase().replace(/^0x/, '');
  const haystack = [request.url, request.body ?? '', ...Object.values(request.headers ?? {})].join('\n');
  return haystack.toLowerCase().includes(needle);
}

function categorize(host: string, request: CapturedRequest, methods: string[]): Category {
  if (methods.length > 0) return 'rpc';
  if (ANALYTICS.test(host)) return 'analytics';
  if (WALLET_SERVICE.test(host)) return 'wallet-service';
  return ASSET_TYPES.has(request.resourceType) ? 'asset' : 'api';
}

/** A host keeps the most telling category any of its requests had. */
const RANK: Record<Category, number> = { rpc: 4, analytics: 3, 'wallet-service': 2, api: 1, asset: 0 };

export function summarize(requests: readonly CapturedRequest[], pageUrl: string, address: string): HostReport[] {
  const own = site(new URL(pageUrl).host);
  const hosts = new Map<string, HostReport>();
  for (const request of requests) {
    if (!/^(https?|wss?):/.test(request.url)) continue;
    const host = new URL(request.url).host;
    const methods = rpcMethods(request.body);
    const category = categorize(host, request, methods);
    const entry = hosts.get(host) ?? { host, firstParty: site(host) === own, category, requests: 0, gotAddress: false, rpcMethods: [] };
    entry.requests += 1;
    entry.gotAddress ||= carriesAddress(request, address);
    if (RANK[category] > RANK[entry.category]) entry.category = category;
    entry.rpcMethods = [...new Set([...entry.rpcMethods, ...methods])];
    hosts.set(host, entry);
  }
  return [...hosts.values()].sort((a, b) => Number(b.gotAddress) - Number(a.gotAddress) || RANK[b.category] - RANK[a.category] || b.requests - a.requests);
}
