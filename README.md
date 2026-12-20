<img src="public/favicon.svg" alt="" width="64" height="64">

# Quietpipe

Quietpipe shows which servers learn your IP and wallet address when you use a BNB Chain app, and routes that traffic through the Nym mixnet so they can't.

Built for the Nym track of the BNB Chain Privacy Hackathon.

## The problem

Opening a dApp sends requests to many servers, and each one sees your IP address. Some also receive your wallet address, which ties an onchain history to a network location. On 20 December 2026, one visit to PancakeSwap with an empty test wallet reached 25 other hosts, and 4 of them received the address: 3 run by PancakeSwap itself and 1 by Sentry, an error tracker. The captures are in [public/audits](public/audits).

![Quietpipe showing the servers reached by one visit to PancakeSwap](docs/desktop.png)

## Try it

Open https://quietpipe-lovat.vercel.app. No extension or funds needed.

1. Press "Start tunnel and read". BSC testnet balance, nonce, gas price and a BEP-20 balance arrive through the mixnet. The first tunnel takes a few seconds.
2. Press "Compare both paths" to see the two IP addresses a server would get.
3. Press "Try to bypass" to watch a direct request get refused.

## How it works

```mermaid
flowchart LR
  A[Wallet in the page] -->|createRpc| B[mixFetch]
  B --> C[Entry gateway] --> D[3 mix nodes] --> E[Exit] --> F[BNB Chain RPC]
  A -. direct request .-x G[Guard and CSP block it]
```

| Layer | What it does |
|---|---|
| Transport | Calls only the injected `mixFetch`. Errors reach the user; there is no fallback. |
| `fetch` guard | Refuses a direct request to any routed RPC host and logs it. |
| Content Security Policy | `connect-src` lists no RPC host, so the browser blocks a direct call. |
| Node monitor | The report script watches `net.client.socket` and fails on a connection around the tunnel. |

Measured routing and latency: [ROUTING-REPORT.md](ROUTING-REPORT.md).

## Privacy limits

- The RPC still reads your request and the address in it. It does not see your IP.
- This is network privacy only. Onchain activity stays public.
- A browser extension wallet sends through its own RPC and cannot be rerouted from a page. That is why Quietpipe signs in the page.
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
| Sending a transaction | The code signs and broadcasts for real, but no transaction has been sent yet: the test wallet is unfunded |
| Traffic band and route diagram on the site | Illustrations of Nym's route, not live packet data |
| "Who learns what" switch on the site | An explanation with example IP addresses; it sends nothing |

## Run it

Needs Node 22.17 or later, pnpm, and Google Chrome for the audit.

```bash
pnpm install
```

The Content Security Policy is added in the production build, so test the bypass guard there:

```bash
pnpm build && pnpm preview
```

Audit any dApp:

```bash
pnpm leaks https://pancakeswap.finance
```

Send a testnet transfer and anchor the report hash over the mixnet (put a testnet-only `TESTNET_PRIVATE_KEY` in `.env` and fund its address first):

```bash
pnpm send
```

Regenerate the routing report from a live run, about two minutes:

```bash
pnpm report
```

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
src/core    transport, guard, leak classifier (unit tested)
src/audit   audit CLI and routing report
src/web     wallet and proof UI
brand       logo mark, colour and one-colour
```

## Transactions

None yet. BscScan links go here once the test wallet is funded.

MIT licensed.
