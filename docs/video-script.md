# Video pitch script (target 2:45)

Record the production build (`pnpm build && pnpm preview`) or the deployed site. Start the tunnel once before recording so you know the network is healthy, then reload.

| Time | Screen | Voice |
|---|---|---|
| 0:00 | Hero, pancakeswap.finance tab, vermilion lines visible | "I opened PancakeSwap once, with an empty wallet. These servers got my IP address. The ones in red also got the wallet." |
| 0:20 | Click venus.io, then thena.fi | "Venus and Thena are similar. An error tracker or a CRM now knows which address belongs to which connection." |
| 0:30 | Scroll slowly through "Where your request goes" | "Over Nym, a request passes five nodes that delay and reorder packets. No one of them knows both you and the server." |
| 0:45 | Scroll to the wallet | "Quietpipe's wallet sends every request through the mixnet, or does not send it." |
| 0:52 | Press "Start tunnel and read"; wait, cut if long | "The tunnel takes a few seconds. Then balance, nonce, gas and a BEP-20 balance arrive from BSC testnet." |
| 1:10 | Send 0.0001 tBNB to yourself, wait for "Confirmed in block" | "Signed in the page, broadcast over the mixnet, and the receipt came back the same way." |
| 1:35 | Press "Compare both paths" | "The same echo service sees two different addresses." |
| 1:50 | Press "Try to bypass" | "If code tries to go around the tunnel, the guard refuses it, and the browser's own policy blocks it too." |
| 2:05 | Routing report section, latency table | "Latency is higher. These are measured medians, not estimates." |
| 2:20 | Terminal: `pnpm leaks https://lista.org`, then `pnpm proxy` | "You can audit your own app, or point Foundry and other wallets at the same route." |
| 2:35 | Name and repo URL | "Quietpipe shows which servers learn your IP and wallet address, and routes that traffic through Nym so they can't." |

If the test wallet is still unfunded, drop the 1:10 row.

Before recording: re-run `pnpm leaks` for the apps you show, so the numbers are current. The script names real apps; say only what the capture shows, and drop the names if you prefer not to.
