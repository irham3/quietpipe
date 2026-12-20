# Quietpipe

Quietpipe shows which servers learn your IP and wallet address when you use a BNB Chain app, and routes that traffic through the Nym mixnet so they can't.

App: https://quietpipe-lovat.vercel.app

Built for the Nym track of the BNB Chain Privacy Hackathon. Routing evidence: [ROUTING-REPORT.md](ROUTING-REPORT.md).

## What it does

1. **Audit.** `pnpm leaks <url>` opens a BNB dApp in headless Chrome with an empty "canary" wallet and lists every server that was contacted, and which of them received the wallet address.
2. **Wallet.** A BSC testnet wallet in the browser whose reads and broadcasts go through the Nym mixnet or fail.
3. **Proof.** Source-IP comparison, a bypass test you can press yourself, a live log of every request and its route, and measured latency.

## Run it

Needs Node 22.17 or later, pnpm, and Google Chrome for the audit.

```bash
pnpm install
```

```bash
pnpm dev
```

The Content Security Policy is added in the production build, so test the bypass guard with:

```bash
pnpm build && pnpm preview
```

Audit any dApp:

```bash
pnpm leaks https://pancakeswap.finance
```

Send a real testnet transfer and anchor the report hash over the mixnet (put a testnet-only `TESTNET_PRIVATE_KEY` in `.env` and fund its address first):

```bash
pnpm send
```

Regenerate the routing report from a live run (about two minutes):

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

`request` is a plain EIP-1193 request function. It has one way out, the `send` you give it, and no fallback.

## How the routing is enforced

| Layer | What it does |
|---|---|
| Transport | Only calls the injected `mixFetch`. Errors surface to the user. |
| `fetch` guard | Refuses a direct request to any routed RPC host and logs it. |
| Content Security Policy | `connect-src` lists no RPC host, so the browser blocks a direct call. |
| Node monitor | The report script watches `net.client.socket` and fails on a connection around the tunnel. |

## Real and not real

| | |
|---|---|
| Mixnet routing | Real, `@nymproject/mix-fetch` on the public Nym network |
| Chain calls | Real, BSC testnet, BSC mainnet (read only) and opBNB testnet |
| Audit results | Real captures; date and method are in each file under `public/audits/` |
| Sending a transaction | Signs and broadcasts for real; you need testnet BNB on the shown address |

## Limits

- The RPC still sees your request and the address in it. It does not see your IP.
- This is network privacy only. Onchain activity stays public.
- A browser extension wallet sends through its own RPC. Quietpipe's wallet signs in the page for that reason; it cannot reroute an extension.
- `connect-src` has to allow `wss:` because gateway names are only known at run time.
- The audit sees one visit with no signing. It can miss leaks: compressed or encrypted request bodies are not decoded, and "other domain" is judged by the last two DNS labels.
- The tunnel cannot be rebuilt in place. If an exit goes quiet, reload the page for a new circuit.
- The testnet key is kept in `localStorage`. Never send real funds to it.

## Layout

```
src/core    transport, guard, leak classifier (unit tested)
src/audit   audit CLI and routing report
src/web     wallet and proof UI
```

MIT licensed.
