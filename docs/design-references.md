# Design references

The site is one idea: a request is a capsule in a pipe, and the label on it says who sent it. Public pages and pictures were looked at for principles. No layout, asset, copy or brand was taken from them.

## What each object stands for

| Object | Real thing | What its movement means |
|---|---|---|
| Leather wallet | Your BNB Chain wallet, on your device | It does not move. Requests start here |
| Capsule | One JSON-RPC request | It travels from the wallet to the server |
| "Sender" label on the capsule | The source IP address the next party sees | It changes when the capsule leaves the mixnet |
| Three ribbed drums on one stand, under a Nym sign | The Nym mixnet, one drum for each of its three mix nodes | A drum turns when the request passes through it |
| Rack server with the BNB Chain logo on its plate | The RPC server that answers for BNB Chain | Its lamps turn teal when it saw Nym's address and red when it saw yours |
| Pipe through the drums | The route with Quietpipe | Only drawn while "With Quietpipe" is chosen |
| Pipe over the drums | A direct connection | Only drawn while "Without Quietpipe" is chosen |
| Cream capsules in "How it works" | Other people's requests | They leave in another order than they came |
| Server units in "Who sees your IP" | Hosts recorded in a real visit | A red lamp marks a host that also got the wallet address |
| Tiles and desk | Nothing | Background |

The entry gateway and the exit have no object of their own in the first scene. The table below the mix demonstration names them and says what each one knows.

## Cold read, 23 December 2026

Two readers who knew nothing about the project saw only the first screen, on desktop and phone. They were language-model readers, not members of the public. One saw it whole and one saw it with the headline and intro painted over.

| Question | Whole screen | Headline covered |
|---|---|---|
| What does it do | "Hides your IP address from BNB Chain servers when your wallet asks for balances or sends payments" | "Crypto wallet privacy", hides your IP from the server by going through Nym |
| Who is it for | BNB Chain wallet users who care about privacy | People with a BNB Chain wallet who do not want their IP linked to their activity |
| Objects | All three right, capsule read as the request | All three right, capsule read as the request |
| First press | "Without Quietpipe" | "Without Quietpipe" |

Both passed on the first try. What confused them, and what changed afterwards:

| Confusion | Change |
|---|---|
| The unused pipe looked active or decorative | Only the pipe in use is drawn |
| "Mixnet" is jargon | The intro calls it a network of relays |
| Is it a wallet or an add-on to mine? | The intro says it is a testnet wallet |
| The footnote was faint and odd | Larger, brighter and reworded |
| Nothing says the wallet address stays visible | Not on the first screen. The table and the limits section say it |

Two new readers, also language models, then saw the changed version. Both passed.

| Question | Whole screen | Headline covered |
|---|---|---|
| What does it do | A test wallet for BNB Chain that sends requests through Nym, so the server sees Nym's IP | "A privacy tool that hides your IP from a BNB Chain server by routing wallet requests through the Nym mixnet" |
| Who is it for | "Crypto users who care about privacy, or hackathon judges" | Wallet users who care about IP privacy, "or possibly developers. The page doesn't say which" |
| Objects | All three right | All three right. The cards in the wallet read as money or notes |
| First press | "Without Quietpipe". Expected the drums to vanish, but they stay and are marked "Skipped" | The same |

After that read, "asks through" became "sends requests through" and "test wallet" became "testnet wallet". Left as they are: the gap under the switch on desktop, where the direct pipe appears; the small drums on phones; and the question of who else sees the IP, which the table below answers.

## Sources

| Reference | What we took | What we do differently |
|---|---|---|
| [Tube room photograph, Pinterest](https://www.pinterest.com/pin/major-cities-used-to-deliver-mail-around-using-pneumatic-tube-systems-the-more-you-know-post--313211349071556495/) | Glass pipes with metal collars on a wall | One pipe at a time, between two objects a newcomer knows |
| [Pneumatic tube history, Vox](https://www.vox.com/2015/6/24/8834989/when-the-pneumatic-tube-carried-fast-food-people-and-cats) | The capsule as the thing that travels | It carries an IP address, so the label is the story |
| [3D pipes machine illustration, Dribbble](https://dribbble.com/search/3d-pipes-machine-illustration) | A bright machine on one saturated ground | Everything is modelled in code and driven by the visitor |
| [Blacklight, The Markup](https://themarkup.org/blacklight) | A privacy finding stated as plain sentences with counts | Captures are shown up front, so nothing has to be typed first |
| [Cover Your Tracks, EFF](https://coveryourtracks.eff.org) | One obvious thing to try on the first screen | The switch changes the scene at once and sends nothing |

Headings are Righteous. Text is Atkinson Hyperlegible Next and Mono, chosen because addresses and hosts have to be told apart character by character.
