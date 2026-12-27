# Security

Quietpipe routes requests. It never holds the keys of your own wallet, and the wallet inside the app works on testnets only.

What backs the claims, and can be run again by anyone:

- [ROUTING-REPORT.md](ROUTING-REPORT.md) lists every connection, with raw data and the check for traffic around Nym.
- `pnpm check-site` uses the built site in Chrome and searches the browser's own network log for a direct connection to a BNB Chain server.
- Every release file is built and used on its own system in a [public workflow](https://github.com/irham3/quietpipe/actions/workflows/release-files.yml), and the installer compares its SHA-256 checksum.

There has been no outside audit.

## Reporting a problem

Open an [issue](https://github.com/irham3/quietpipe/issues) saying that you found a security problem, without the details, and ask for a private channel.

Do not include private keys, seed phrases or anyone's IP address in a report.

## Scope

In scope: a way to make the web wallet send a request to a routed RPC host outside the mixnet, a way to read the testnet key from another origin, or a way to make the report claim a route that was not used.

What the project does not try to protect is listed in [THREAT-MODEL.md](THREAT-MODEL.md).
