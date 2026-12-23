import { createServer } from 'node:http';
import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import { DEFAULT_NETWORK, NETWORKS } from '../core/networks';
import { createHandler } from './handler';

/** Gives MetaMask, Rabby or Foundry an RPC URL whose upstream is the mixnet. */
const id = process.argv[2] ?? DEFAULT_NETWORK.id;
const network = NETWORKS.find((n) => n.id === id);
const port = Number(process.env.PORT ?? 8545);
if (!network || !Number.isInteger(port)) {
  console.error(`usage: pnpm proxy [${NETWORKS.map((n) => n.id).join(' | ')}]`);
  process.exit(2);
}

console.log('Building the tunnel');
try {
  await setupMixTunnel();
} catch (error) {
  console.error(`Nym did not open a route: ${error instanceof Error ? error.message : String(error)}. Nothing was sent. Run it again for another route.`);
  process.exit(1);
}
const handle = createHandler(network.rpcUrl, mixFetch, console.log);
createServer((req, res) => {
  void handle(req, res).catch(() => {
    res.destroy();
  });
}).listen(port, '127.0.0.1', () => {
  console.log(`${network.name} (chain ${network.chainId}) through Nym at http://127.0.0.1:${port}`);
});
