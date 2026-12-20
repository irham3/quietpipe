# Submission kit

## One sentence

Quietpipe shows which servers learn your IP and wallet address when you use a BNB Chain app, and routes that traffic through the Nym mixnet so they can't.

## X post draft

> Open a BNB app once and watch who gets your IP and wallet address.
> Quietpipe audits that, then routes the wallet's RPC traffic through @nymproject, with a bypass guard and measured latency.
> BNB Chain Privacy Hackathon, Nym track.
> [site] [repo]

## Owner actions, in order

1. Run `pnpm build && pnpm preview`, copy the wallet address, get testnet BNB to it (BNB faucet; it may require a captcha or a mainnet balance).
2. Press "Send over mixnet" and "Anchor the report hash"; put both BscScan links in README.md.
3. Ask in the BNB Hack Telegram whether one person may enter a separate project per track.
4. Create a public GitHub repo, push, and deploy `dist/` to a static host that honours `_headers` (Cloudflare Pages or Netlify).
5. On the deployed site, repeat the tunnel, IP compare and bypass checks.
6. Record the video (docs/video-script.md), post on X, submit all four links on HackQuest. Declare AI assistance if the form asks.
