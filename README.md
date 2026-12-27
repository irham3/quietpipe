![Quietpipe: a request travels through a glass tube and the Nym mixnet, and the BNB Chain server sees Nym's IP address](public/og.png)

# <img src="public/favicon.svg" alt="" width="32" height="32"> Quietpipe

Quietpipe hides your IP address from BNB Chain servers. It sends a wallet's requests through the Nym mixnet, and shows which servers learn your IP when you open a BNB app.

**[Live app](https://quietpipe.pages.dev/app)** · **[Demo film, 2:12](https://youtu.be/5jHWPTRlQck)**

[![MIT license](https://img.shields.io/badge/license-MIT-0a6656)](LICENSE)

## Use it

**[Open the app](https://quietpipe.pages.dev/app)**, paste any address and press "Look up". You need no wallet, account or funds. The page opens a Nym route, usually in 15 to 52 seconds, then shows the balances and the IP the server saw. The same page can send a test payment from a throwaway wallet.

### In your own wallet

One line installs a small program. Everything it needs is in the download, which is checked against its SHA-256 checksum.

macOS and Linux:

```bash
curl -fsSL https://github.com/irham3/quietpipe/releases/latest/download/install.sh | sh
```

```bash
~/.local/bin/quietpipe proxy bsc
```

Windows, in PowerShell:

```powershell
irm https://github.com/irham3/quietpipe/releases/latest/download/install.ps1 | iex
```

```powershell
quietpipe proxy bsc
```

It opens a Nym route, usually in under a minute, and says "Ready". Then add `http://127.0.0.1:8545` as a custom network in your wallet ([step by step](https://quietpipe.pages.dev/docs#wallet)), or pass it to Foundry:

```bash
cast block-number --rpc-url http://127.0.0.1:8545
```

Each request that went through Nym appears in that window as a line such as `mixnet  eth_blockNumber  601 ms`. Your keys stay in your wallet. Press Ctrl+C to stop, and switch the wallet back to its usual network.

If a route goes silent, the proxy opens another one. It never sends a request directly. It was tried with `cast`, `curl` and a small browser extension of our own, and not yet inside MetaMask or Rabby.

You can also [download a file](https://github.com/irham3/quietpipe/releases/latest) for macOS (Apple silicon, Intel), Windows (x64) or Linux (x64, ARM64), unpack it and run it. A [public workflow](https://github.com/irham3/quietpipe/actions/workflows/release-files.yml) runs each one on its own system.

### In your own code

```bash
npm install @nymproject/mix-fetch viem
```

```ts
import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import { createPublicClient, http } from 'viem';
import { bsc } from 'viem/chains';

await setupMixTunnel();
const client = createPublicClient({
  chain: bsc,
  transport: http('https://bsc-rpc.publicnode.com', {
    fetchFn: mixFetch,
    retryCount: 0,
    timeout: 60_000,
  }),
});
```

### Check an app

```bash
quietpipe check https://pancakeswap.finance
```

It opens the app in your Google Chrome with an empty wallet and lists every server that gets your IP, and which ones also get the address. This visit does not go through Nym.

The [docs](https://quietpipe.pages.dev/docs) cover wallet settings, updates, removal and troubleshooting.

## The problem

Opening a dApp sends requests to many servers, and each one sees your IP address. Some also receive your wallet address, which ties an onchain history to a network location. On 20 December 2026, one visit to PancakeSwap with an empty test wallet reached 25 other hosts, and 4 of them received the address: 3 run by PancakeSwap itself and 1 by Sentry, an error tracker. Nine BNB apps were audited on 20 and 23 December 2026. Seven of them read the test wallet, and in each of those seven visits at least one host on another domain received the address. The captures are in [public/audits](public/audits), and [ROUTING-REPORT.md §5](ROUTING-REPORT.md#5-what-bnb-dapps-send-today) lists the hosts.

![One visit to PancakeSwap shows your IP address to 25 other servers, and 4 of them also got the wallet address](docs/servers.png)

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

15 calls per flow and path, one run of `pnpm report` on 2026-12-23. No mixnet call failed. Source: [public/report.json](public/report.json).

```mermaid
xychart-beta
  title "Median milliseconds per call: mixnet (tall bar) and direct (short bar)"
  x-axis ["Block", "Balance", "Nonce", "Gas price", "BEP-20", "Broadcast", "Receipt"]
  y-axis "ms" 0 --> 1200
  bar [808, 655, 833, 836, 852, 804, 1016]
  bar [411, 238, 213, 210, 217, 222, 243]
```

| Call | Mixnet median ms | Mixnet slowest ms | Direct median ms |
|---|---|---|---|
| Latest block | 808 | 11,999 | 411 |
| BNB balance | 655 | 3,799 | 238 |
| Nonce | 833 | 1,955 | 213 |
| Gas price | 836 | 2,315 | 210 |
| WBNB balance (BEP-20) | 852 | 1,793 | 217 |
| Signed broadcast, refused for lack of funds | 804 | 1,345 | 222 |
| Receipt poll, nothing mined | 1016 | 2,645 | 243 |
| Latest block, BNB Smart Chain | 688 | 10,187 | 257 |
| Latest block, opBNB testnet | 897 | 10,493 | 117 |

The slowest calls are mostly the first to a host, which pays for DNS, TCP and TLS through the mixnet. Tunnel setup took 7.4 s in that run. In a browser it has taken from 15 to 52 s.

## Privacy limits

- The RPC still reads your request and the address in it. It does not see your IP.
- This is network privacy only. Onchain activity stays public.
- A page cannot reroute a browser extension wallet. Use the [local proxy](#in-your-own-wallet) for those. The proxy covers RPC calls only: the wallet's own price, token and phishing-list requests still go out directly.
- Opening a transaction in a block explorer leaves the mixnet. The wallet reads the receipt over Nym and shows it, so the link is optional.
- `connect-src` has to allow `wss:` because gateway names are only known at run time.
- The audit covers one visit with no signing. It does not decode compressed or encrypted request bodies, and judges "other host" by the last two DNS labels.
- The tunnel cannot be rebuilt in place. If an exit goes quiet, the page opens another one by itself, twice, and then asks.
- The testnet key is kept in `localStorage`. Never send real funds to it.

## What is real

| | |
|---|---|
| Mixnet routing | Real: `@nymproject/mix-fetch` on the public Nym network |
| Chain reads | Real: BSC testnet, BSC mainnet (read only), opBNB testnet |
| Audit results | Real captures, dated in each file |
| Sending a transaction | Real, on testnet only: [four transactions](#addresses-and-transactions) were signed locally, broadcast and confirmed over the mixnet on 26 December 2026. They came from `pnpm send`, which uses the same signing and sending code as the page |
| Tube pictures | An explanation, rendered in Blender. The capsules on them send nothing. "Your IP" beside them is an example address |
| Answers in the app | Live, with the time they were read. A recorded example appears only when you ask for it |

## Addresses and transactions

| | |
|---|---|
| Test wallet used by `pnpm send` | `0x9bAdC8FC08cb7108E66Eb5758d09f207915eC0b0` (BSC testnet) |
| Contracts deployed | None |
| BNB transfer to itself | [block 150657186](https://testnet.bscscan.com/tx/0x975fbcdf97d3b969173f478d4b6796e52e890c18e2285fcf0a0cfe7b4001c6ed) |
| Wrap BNB into WBNB | [block 150657197](https://testnet.bscscan.com/tx/0x1bc5123ba7ed9ece88be268869d7c189af0d2c1fae037fc61a7b74ac6bf45ebd) |
| BEP-20 transfer of WBNB to itself | [block 150657209](https://testnet.bscscan.com/tx/0x4c46a1a4333397a3aa6babb926930737790fcbe457fd6c23841aa271178a0e33) |
| Hash of the routing report's raw data | [block 150657223](https://testnet.bscscan.com/tx/0x266b16e0ed44dcb98185cc7e749f7c0a44d1ff5d5758fc781c455b7aa894f983). Its input is the SHA-256 of [public/report.json](public/report.json) |

A first run that day stopped after [one transfer](https://testnet.bscscan.com/tx/0x0cc52c464c7e6709c4254f95b07f45a9a4f5df91cae7e10c7439fd1d1e7d1ea7), because the public node's transaction pool was full. The sender now offers the same signed transaction again when that happens.

## For the hackathon

Built for the Nym track of the BNB Chain Privacy Hackathon. [Routing report](ROUTING-REPORT.md), [requirements](docs/submission.md), [threat model](THREAT-MODEL.md). [Words of the demo film](docs/video-script.md).

Built with:

<a href="https://www.bnbchain.org"><picture><source media="(prefers-color-scheme: dark)" srcset="public/brand/partners/bnb-chain-logo.svg"><img src="public/brand/partners/bnb-chain-logo-black.svg" alt="BNB Chain" height="28"></picture></a> &nbsp;&nbsp;&nbsp; <a href="https://nym.com"><img src="public/brand/partners/nym-icon-green.svg" alt="" height="28" align="top"> Nym mixnet</a>

| Judged on | Evidence | State |
|---|---|---|
| Network-flow coverage | [Every flow and its route](ROUTING-REPORT.md#1-outbound-flows), and [a run of the site in Chrome](public/site-check.json) with no direct RPC connection | Met |
| Routing report | [ROUTING-REPORT.md](ROUTING-REPORT.md), generated from raw data | Met |
| End to end on BNB Chain | [Four confirmed transactions](#addresses-and-transactions) on BSC testnet, signed locally and sent over Nym | Met |
| BNB stack | BSC testnet, BSC mainnet reads, opBNB testnet, WBNB wrap and BEP-20 transfer, [local RPC endpoint](#in-your-own-wallet) | Met |

## More

[Security](SECURITY.md), [threat model](THREAT-MODEL.md)

## Contributing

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

Run the command line from source:

```bash
pnpm proxy bsc-testnet
```

```bash
pnpm leaks https://pancakeswap.finance
```

Send four testnet transactions over the mixnet: a BNB transfer, a WBNB wrap, a BEP-20 transfer and the report hash (copy `.env.example` to `.env`, set a testnet-only key and fund its address first):

```bash
pnpm send
```

Check in Chrome that the built site never contacts an RPC host directly (run `pnpm build` first):

```bash
pnpm check-site
```

Regenerate the routing report from a live run, about five minutes:

```bash
pnpm report
```

Build the release files, one per system, and test the installer from an empty folder:

```bash
pnpm release
```

The [release workflow](.github/workflows/release-files.yml) does the same on every pull request and runs each file on its own system. A maintainer publishes the files it tested with `gh release create`, then starts [Published install lines](.github/workflows/published-install.yml).

### Layout

```
src/core    transport, broadcast, guard, leak classifier (unit tested)
src/cli     the quietpipe command
src/proxy   request handling of the local RPC endpoint
src/audit   app check, routing report and site check
src/web     the site and its docs
scripts     release build, installer and its test
scene       Blender source of the pictures
brand       logo mark, colour and one-colour
```

## License

[MIT](LICENSE)

The BNB Chain and Nym logos belong to their owners, who do not endorse this project. [Sources and rules](public/brand/partners/SOURCES.md)
