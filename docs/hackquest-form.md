# HackQuest form text

Fields in [brackets] are still missing.

**Project name:** Quietpipe

**Track:** Nym: Network Privacy for Wallets, Apps and Agents

**One line:** Quietpipe shows which servers learn your IP and wallet address when you use a BNB Chain app, and routes that traffic through the Nym mixnet so they can't.

**Tech stack:** TypeScript, React, Vite, viem, @nymproject/mix-fetch, playwright-core, BNB Smart Chain testnet

**Problem**

A BNB dApp sends your requests to many servers. Each one sees your IP address, and some also receive your wallet address. In one visit with an empty test wallet on 20 December 2026, PancakeSwap reached 25 other domains, 4 of which received the address; Venus reached 16. Some of those domains belong to the same company as the app.

**What it does**

- Audits any BNB dApp and lists which servers were contacted and which received the wallet address.
- Provides a BSC testnet wallet whose reads and broadcasts go through the Nym mixnet, with no direct fallback.
- Shows the proof in the page: source IP on both paths, a bypass test, a live route log and measured latency.

**Routing report**

See ROUTING-REPORT.md: every outbound flow marked mixnet or clearnet, IP comparison, Node socket monitor, and median latency for five BSC testnet reads.

**BNB stack**

BSC testnet, BSC mainnet (read only), opBNB testnet, BEP-20 reads, and a viem transport for BNB Chain apps.

**Limits**

Network privacy only. The RPC still sees the address you ask about, and onchain activity stays public.

**Codebase:** [repo URL]
**App:** [site URL]
**X post:** [URL]
**Video:** [URL]
**Testnet transaction:** [BscScan URL]
