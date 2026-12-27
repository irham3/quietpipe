export interface Network {
  id: 'bsc-testnet' | 'bsc' | 'opbnb-testnet';
  name: string;
  chainId: number;
  rpcUrl: string;
  explorer: string;
  /** A BEP-20 used for the token-balance read. */
  token: { symbol: string; address: `0x${string}`; decimals: number };
  /** Sending is only offered on testnets. */
  testnet: boolean;
}

export const NETWORKS: readonly Network[] = [
  {
    id: 'bsc-testnet',
    name: 'BSC testnet',
    chainId: 97,
    rpcUrl: 'https://bsc-testnet-rpc.publicnode.com',
    explorer: 'https://testnet.bscscan.com',
    token: { symbol: 'WBNB', address: '0xae13d989daC2f0dEbFf460aC112a837C89BAa7cd', decimals: 18 },
    testnet: true,
  },
  {
    id: 'bsc',
    name: 'BNB Smart Chain',
    chainId: 56,
    rpcUrl: 'https://bsc-rpc.publicnode.com',
    explorer: 'https://bscscan.com',
    token: { symbol: 'USDT', address: '0x55d398326f99059fF775485246999027B3197955', decimals: 18 },
    testnet: false,
  },
  {
    id: 'opbnb-testnet',
    name: 'opBNB testnet',
    chainId: 5611,
    rpcUrl: 'https://opbnb-testnet-rpc.bnbchain.org',
    explorer: 'https://testnet.opbnbscan.com',
    token: { symbol: 'WBNB', address: '0x4200000000000000000000000000000000000006', decimals: 18 },
    testnet: true,
  },
];

export const DEFAULT_NETWORK = NETWORKS[0] as Network;
/** Where most visitors' own addresses live. Reading there costs nothing. */
export const MAINNET = NETWORKS[1] as Network;
/** Mainnet first, for everything but payments. */
export const BY_USE = [...NETWORKS].sort((a, b) => Number(a.testnet) - Number(b.testnet));

/** Echo service used for the source-IP comparison. */
export const ECHO_URL = 'https://api.ipify.org';
