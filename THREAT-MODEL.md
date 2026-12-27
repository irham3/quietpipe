# Threat model

Quietpipe hides your IP address from the servers a BNB Chain wallet talks to. It does nothing more than that.

## What is protected

| Asset | Protected from |
|---|---|
| The link between your IP and the address you ask about | The RPC server, and your network provider |
| The RPC destination | Your network provider and the entry gateway |

## Who sees what

| Party | Direct | Through Nym |
|---|---|---|
| Your network provider | Your IP and the RPC host | Your IP and a Nym gateway |
| Entry gateway | Not involved | Your IP, not the destination |
| Mix nodes | Not involved | The hop before and the hop after |
| RPC server | Your IP, the request, the address | The exit's IP, the request, the address |
| Anyone reading the chain | Every transaction | Every transaction |

## Controls

| Risk | Control | Where | Limit |
|---|---|---|---|
| The transport falls back to a direct call | `createRpc` has one injected `send` and no fallback | [src/core/rpc.ts](src/core/rpc.ts) | Covers code that uses `createRpc` |
| Other code calls an RPC host with `fetch` | A guard rejects the call and records it | [src/core/guard.ts](src/core/guard.ts) | Only `fetch` |
| Any other direct connection from the page | `connect-src` lists no RPC host | [vite.config.ts](vite.config.ts) | Production build only. `wss:` stays open because gateway names are known only at run time |
| A lost broadcast reply leads to a second send | The hash is computed before the broadcast, and a timeout turns into a receipt check | [src/core/broadcast.ts](src/core/broadcast.ts) | Waits 180 s, then reports the unknown outcome with the hash |
| A web page uses the local proxy | Requests with a web origin or a foreign `Host` are refused, and the port listens on 127.0.0.1 | [src/proxy/handler.ts](src/proxy/handler.ts) | Any local program or browser extension can use it |
| A connection around the tunnel in the report script | A socket monitor fails the run | [src/audit/report.ts](src/audit/report.ts) | Misses reused sockets, UDP and other threads |

## Not protected

- The RPC reads your request, including the address in it.
- A broadcast transaction is public, and its history can be linked onchain.
- The first page load, the Nym node list and the gateway connection travel in the clear.
- An observer who can watch both ends of the mixnet at once is outside what this project claims.
- A page cannot reroute a browser extension wallet. The local proxy covers its RPC calls, not the wallet's other requests.
- A block explorer opened from the wallet sees your IP and the transaction hash together.
- The testnet faucet sees your IP and the address you ask it to fund. Open it in Tor Browser if that link matters to you.
- The testnet key sits in `localStorage`. Script running on this origin, or anyone using the browser profile, can read it.
- The app keeps the last address you looked up and its answers in `localStorage`, until you clear them. Anyone using the browser profile can read them.
