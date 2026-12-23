![Quietpipe: the hosts that see your IP, and a wallet that reaches BNB Chain through the Nym mixnet](public/og.png)

# <img src="public/favicon.svg" alt="" width="32" height="32"> Quietpipe

Quietpipe shows which servers learn your IP and wallet address when you use a BNB Chain app, and routes a wallet's RPC traffic through the Nym mixnet so the RPC server cannot see your IP.

[![MIT license](https://img.shields.io/badge/license-MIT-0a6656)](LICENSE)

**[Open the app](https://quietpipe-lovat.vercel.app)** · [Routing report](ROUTING-REPORT.md) · [Requirements](docs/submission.md) · [Threat model](THREAT-MODEL.md) · Demo video: not recorded yet

Built for the Nym track of the BNB Chain Privacy Hackathon.

## The problem

Opening a dApp sends requests to many servers, and each one sees your IP address. Some also receive your wallet address, which ties an onchain history to a network location. On 20 December 2026, one visit to PancakeSwap with an empty test wallet reached 25 other hosts, and 4 of them received the address: 3 run by PancakeSwap itself and 1 by Sentry, an error tracker. Nine BNB apps were audited on 20 and 23 December 2026. Seven of them read the test wallet, and in each of those seven visits at least one host on another domain received the address. The captures are in [public/audits](public/audits), and [ROUTING-REPORT.md §5](ROUTING-REPORT.md#5-what-bnb-dapps-send-today) lists the hosts.

![Quietpipe showing the servers reached by one visit to PancakeSwap](docs/desktop.png)

## Try it

Open https://quietpipe-lovat.vercel.app. No extension or funds needed.

1. Press "Start tunnel and read". BSC testnet balance, nonce, gas price and a BEP-20 balance arrive through the mixnet. The first tunnel takes a few seconds.
2. Press "Compare both paths" to see the two IP addresses a server would get.
3. Press "Try to bypass" to watch a direct request get refused.

## What an observer sees

One balance check, before and after.

| Who is watching | Direct | Through Nym |
|---|---|---|
| Your network provider | Your IP talks to the RPC host | Your IP talks to a Nym gateway |
| RPC server | Your IP asks about your address | A Nym exit's IP asks about your address |
| Anyone reading the chain | Your transactions | Your transactions, unchanged |

## How it works

```mermaid
flowchart TD
  A[Wallet in the page] -->|createRpc| B[mixFetch]
  B --> C[Entry gateway] --> D[3 mix nodes] --> E[Exit] --> F[BNB Chain RPC]
  A -. direct request .-x G[Guard and CSP block it]
```

One read, in order:

```mermaid
sequenceDiagram
  participant W as Wallet in the page
  participant N as Nym: gateway, 3 mix nodes, exit
  participant R as BSC testnet RPC
  W->>N: set up the tunnel (your IP is visible to the gateway)
  W->>N: eth_getBalance, cut into packets
  N->>R: the request, from the exit's IP
  R-->>N: balance
  N-->>W: balance
  Note over W,R: If the tunnel fails, the request fails. There is no direct fallback.
```

| Layer | What it does |
|---|---|
| Transport | Calls only the injected `mixFetch`. Errors reach the user; there is no fallback. |
| `fetch` guard | Refuses a direct request to any routed RPC host and logs it. |
| Content Security Policy | `connect-src` lists no RPC host, so the browser blocks a direct call. |
| Node monitor | The report script watches `net.client.socket` and fails on a connection around the tunnel. |

## What it costs in time

Median of three calls per path, one run of `pnpm report` on 2026-12-23. Source: [public/report.json](public/report.json).

```mermaid
xychart-beta
  title "Milliseconds per call: mixnet (tall bar) and direct (short bar)"
  x-axis ["Block", "Balance", "Nonce", "Gas price", "BEP-20", "Broadcast", "Receipt"]
  y-axis "ms" 0 --> 2800
  bar [817, 742, 662, 823, 1229, 2667, 888]
  bar [222, 207, 199, 205, 213, 219, 209]
```

| Call | Mixnet ms | Direct ms |
|---|---|---|
| Latest block | 817 | 222 |
| BNB balance | 742 | 207 |
| Nonce | 662 | 199 |
| Gas price | 823 | 205 |
| BEP-20 balance | 1229 | 213 |
| Signed broadcast, refused for lack of funds | 2667 | 219 |
| Receipt poll, nothing mined | 888 | 209 |
| Latest block, BSC mainnet | 518 | 205 |
| Latest block, opBNB testnet | 856 | 102 |

Tunnel setup took 12.0 s in that run. In a browser it has taken from 15 to 52 s.

## Privacy limits

- The RPC still reads your request and the address in it. It does not see your IP.
- This is network privacy only. Onchain activity stays public.
- A page cannot reroute a browser extension wallet. Quietpipe signs in the page, or the wallet can use the [local proxy](#use-it-with-metamask-rabby-or-foundry). The proxy covers RPC calls only: the wallet's own price, token and phishing-list requests still go out directly.
- Opening a transaction in a block explorer leaves the mixnet. The wallet reads the receipt over Nym and shows it, so the link is optional.
- `connect-src` has to allow `wss:` because gateway names are only known at run time.
- The audit covers one visit with no signing. It does not decode compressed or encrypted request bodies, and judges "other host" by the last two DNS labels.
- The tunnel cannot be rebuilt in place. If an exit goes quiet, reload for a new circuit.
- The testnet key is kept in `localStorage`. Never send real funds to it.

## What is real

| | |
|---|---|
| Mixnet routing | Real: `@nymproject/mix-fetch` on the public Nym network |
| Chain reads | Real: BSC testnet, BSC mainnet (read only), opBNB testnet |
| Audit results | Real captures, dated in each file |
| Sending a transaction | The code signs and broadcasts for real, and a public node has answered it over the mixnet with "insufficient funds". No transaction has been confirmed on a public network: the test wallet is unfunded. The four-transaction run was rehearsed on a local fork of BSC testnet |
| Traffic band and route diagram on the site | Illustrations of Nym's route, not live packet data |
| "Who learns what" switch on the site | An explanation with example IP addresses; it sends nothing |

## Run it

Needs Node 22.17 or later, pnpm, and Google Chrome for the audit.

```bash
pnpm install
```

```bash
pnpm build
```

```bash
pnpm preview
```

The Content Security Policy is added in the production build, so test the bypass guard there.

Audit any dApp:

```bash
pnpm leaks https://pancakeswap.finance
```

Send four testnet transactions over the mixnet: a BNB transfer, a WBNB wrap, a BEP-20 transfer and the report hash (copy `.env.example` to `.env`, set a testnet-only key and fund its address first):

```bash
pnpm send
```

Regenerate the routing report from a live run, about two minutes:

```bash
pnpm report
```

## Use it with MetaMask, Rabby or Foundry

```bash
pnpm proxy bsc-testnet
```

This opens `http://127.0.0.1:8545`, an RPC URL whose only way out is the mixnet. Add it as a custom network, or pass it to `cast --rpc-url`. `bsc` and `opbnb-testnet` work too. If the tunnel fails, the call fails. Web pages are refused, so a site you visit cannot use the port, and only the request body goes upstream.

Checked with `cast` and `curl`. Not yet checked inside a wallet extension.

## Use the transport in your app

```ts
import { mixFetch } from '@nymproject/mix-fetch';
import { createPublicClient, custom } from 'viem';
import { bscTestnet } from 'viem/chains';
import { createRpc } from './src/core/rpc';

const request = createRpc({ url: 'https://bsc-testnet-rpc.publicnode.com', send: mixFetch });
const client = createPublicClient({ chain: bscTestnet, transport: custom({ request }, { retryCount: 0 }) });
```

## Layout

```
src/core    transport, broadcast, guard, leak classifier (unit tested)
src/proxy   local RPC endpoint for other wallets
src/audit   audit CLI and routing report
src/web     wallet and proof UI
brand       logo mark, colour and one-colour
```

## Addresses and transactions

| | |
|---|---|
| Test wallet used by `pnpm send` | `0x9bAdC8FC08cb7108E66Eb5758d09f207915eC0b0` (BSC testnet, unfunded) |
| Contracts deployed | None |
| Transactions | None yet. BscScan links go here once the wallet is funded |

## More

[Security](SECURITY.md) · [Threat model](THREAT-MODEL.md) · [Design references](docs/design-references.md)

## License

[MIT](LICENSE)
