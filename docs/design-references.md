# Design references

The site is one idea: a request is a capsule in a pneumatic tube, and the label on it says who sent it. Public pages were looked at for principles. No layout, asset, copy or brand was taken from them.

## What each object stands for

| Object | Real thing | What its movement means |
|---|---|---|
| Green capsule | One JSON-RPC request from your wallet, routed through Nym | It travels from the wallet to the server |
| Graphite capsule | The same request sent directly | It passes the mixer without being mixed |
| "from" label above the capsule | The source IP address the next party sees | It changes when the capsule leaves the mixer |
| Clear barrel with six slots | The Nym mixnet, and in "How it works" one barrel for each of the three mix nodes | Capsules change places inside it. It closes to a sleeve when Nym is skipped |
| Pale capsules | Other people's requests | They leave in another order than they came |
| Steel blocks with a round window | The entry gateway and the exit | The request passes through |
| Station with a capped outlet | Quietpipe on your device | The cap is the missing direct route |
| Black unit with the BNB Chain logo | The RPC server that answers for BNB Chain | It does not move |
| Sockets in the app check | Hosts recorded in a real visit | A filled socket marks a host that also got the wallet address |
| Two short tubes in Timings | The same call timed directly and through Nym | Each capsule arrives after its measured time |

Green has one meaning: a request routed through Nym. Direct requests are graphite.

## Sources, viewed 26 December 2026

| Reference | What we took |
|---|---|
| [T3 Code](https://t3.codes/) | A large, tight headline on the left, with the real app as the main picture |
| [Better Stack](https://betterstack.com/) | One scene across the full width of the first screen, and thin frames only around real UI |
| [Axiom](https://axiom.co/) | A wide log as the main object, with the text above it |
| [Resend](https://resend.com/) | One machined object in studio light, and tabs over a code window |
| [Tailscale](https://tailscale.com/) | A light grey base for a networking tool, with almost no colour |
| [Pneumatic tube history, Vox](https://www.vox.com/2015/6/24/8834989/when-the-pneumatic-tube-carried-fast-food-people-and-cats) | The capsule as the thing that travels |

Everything in the pictures is modelled in code and rendered in Blender, see [scene](../scene/README.md). Text is set in Instrument Sans, addresses and hosts in Commit Mono.
