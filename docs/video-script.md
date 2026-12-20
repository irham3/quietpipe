# Video pitch script (target 2:45)

Record the production build (`pnpm build && pnpm preview`) or the deployed site. Start the tunnel once before recording so you know the network is healthy, then reload.

| Time | Screen | Voice |
|---|---|---|
| 0:00 | Hero, pancakeswap.finance tab, red lines visible | "I opened PancakeSwap once, with an empty wallet. These servers got my IP address. The red ones also got the wallet." |
| 0:20 | Click venus.io, then thena.fi | "Venus and Thena are similar. An error tracker or a CRM now knows which address belongs to which connection." |
| 0:35 | Scroll to the wallet | "Quietpipe's wallet sends every request through the Nym mixnet, or does not send it." |
| 0:45 | Press "Start tunnel and read"; wait, cut if long | "The tunnel takes a few seconds. Then balance, nonce, gas and a BEP-20 balance arrive from BSC testnet." |
| 1:10 | Send 0.0001 tBNB to yourself, open BscScan | "Signed in the page, broadcast over the mixnet, confirmed on BSC testnet." |
| 1:35 | Press "Compare both paths" | "The same echo service sees two different addresses." |
| 1:50 | Press "Try to bypass" | "If code tries to go around the tunnel, the guard refuses it, and the browser's own policy blocks it too." |
| 2:05 | Routing report section, latency table | "Latency is higher. These are measured medians, not estimates." |
| 2:20 | Terminal: `pnpm leaks https://lista.org` | "You can run the same audit on your own app." |
| 2:35 | Name and repo URL | "Quietpipe shows which servers learn your IP and wallet address, and routes that traffic through Nym so they can't." |

Before recording: re-run `pnpm leaks` for the apps you show, so the numbers are current. The script names real apps; say only what the capture shows, and drop the names if you prefer not to.
