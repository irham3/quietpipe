# Video pitch script (target 2:45)

Record the production build (`pnpm build && pnpm preview`) or the deployed site. Start the tunnel once before recording so you know the network is healthy, then reload.

| Time | Screen | Voice |
|---|---|---|
| 0:00 | First screen, press "Without Quietpipe". The red label reaches the server | "Every time your wallet checks a balance, a server sees your IP address." |
| 0:12 | Press "With Quietpipe". The label changes after the three drums | "Quietpipe sends the same request through the Nym mixnet. The server gets Nym's address." |
| 0:25 | "Who sees your IP": PancakeSwap, then Venus | "This is one real visit to PancakeSwap with an empty wallet. 25 other servers got my IP. The red ones also got the wallet address." |
| 0:45 | "How it works": press "Mix them", pick one, then the table below | "Each relay reorders requests. No one on the way knows both who asked and what they asked." |
| 1:00 | Wallet: press "Connect and read balances". Cut the wait | "This wallet has no other way out. Balance, nonce and gas arrive from BSC testnet through Nym." |
| 1:15 | Send 0.0001 tBNB to yourself, wait for "Confirmed in block" | "Signed in the page, broadcast over the mixnet, and the receipt came back the same way." |
| 1:40 | Press "Compare my two IPs". Blur your own address | "The same test server sees two different addresses." |
| 1:55 | Press "Try to skip Nym" | "If code tries to go around, the guard refuses it, and the browser's own policy blocks it too." |
| 2:10 | "Speed": replay a request | "It is slower. These are measured medians." |
| 2:20 | Terminal: `pnpm leaks https://lista.org`, then `pnpm proxy` | "You can audit your own app, or point Foundry and other wallets at the same route." |
| 2:35 | "What Quietpipe can't hide", then name and repo URL | "It hides your IP. Your wallet address and your transactions stay public." |

If the test wallet is still unfunded, drop the 1:15 row.

Before recording: re-run `pnpm leaks` for the apps you show, so the numbers are current. The script names real apps; say only what the capture shows, and drop the names if you prefer not to.
