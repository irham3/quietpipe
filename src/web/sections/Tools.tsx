import { AnimatePresence, motion } from 'motion/react';
import { type ReactNode, useState } from 'react';
import { DEFAULT_NETWORK, NETWORKS, type Network } from '../../core/networks';
import { message } from '../net';
import { Choice } from './Choice';
import { Copy } from './Copy';

const INSTALL = 'curl -fsSL https://github.com/irham3/quietpipe/releases/latest/download/install.sh | sh';
const CODE = `import { mixFetch, setupMixTunnel } from '@nymproject/mix-fetch';
import { createPublicClient, http } from 'viem';
import { bsc } from 'viem/chains';

await setupMixTunnel();
const client = createPublicClient({
  chain: bsc,
  transport: http('https://bsc-rpc.publicnode.com', {
    fetchFn: mixFetch,
    retryCount: 0,
    timeout: 60_000,
  }),
});`;
const PROXY = 'http://127.0.0.1:8545';
const CHAINS = NETWORKS.map(({ id, name }) => ({ value: id, text: name }));

type Provider = { request: (args: { method: string; params: unknown[] }) => Promise<unknown> };

/** Asks the visitor's wallet to add the local proxy as a network. */
async function addNetwork({ chainId, name, explorer, testnet }: Network): Promise<string> {
  const wallet = (window as Window & { ethereum?: Provider }).ethereum;
  if (!wallet) return 'No wallet found in this browser. Copy the URL into your wallet’s network settings instead.';
  const nativeCurrency = testnet ? { name: 'Test BNB', symbol: 'tBNB', decimals: 18 } : { name: 'BNB', symbol: 'BNB', decimals: 18 };
  try {
    await wallet.request({
      method: 'wallet_addEthereumChain',
      params: [{ chainId: `0x${chainId.toString(16)}`, chainName: `${name} through Nym`, nativeCurrency, rpcUrls: [PROXY], blockExplorerUrls: [explorer] }],
    });
    return `Your wallet accepted ${name}. Check in its network settings that it uses ${PROXY}.`;
  } catch (error) {
    return `The wallet said no: ${message(error).replace(/\.$/, '')}. Is the proxy running?`;
  }
}

function Command({ text }: { text: string }) {
  return <div className="cmd"><code>{text}</code><Copy text={text} /></div>;
}

function Step({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return <div className="step"><div><h3>{title}</h3><p>{note}</p></div><div>{children}</div></div>;
}

function OwnWallet() {
  const [chain, setChain] = useState(DEFAULT_NETWORK.id);
  const [result, setResult] = useState<string>();
  const network = NETWORKS.find(({ id }) => id === chain) ?? DEFAULT_NETWORK;
  return (
    <>
      <Step title="Install it" note="macOS and Linux. No Node.js needed, and the download is checked against its checksum."><Command text={INSTALL} /></Step>
      <Step title="Start it" note="Leave the window open while you use your wallet."><Command text={`quietpipe proxy ${chain}`} /></Step>
      <Step title="Add it to your wallet" note="Tried with Foundry and curl, not yet inside a wallet extension.">
        <div className="add">
          <Choice name="Network" className="chain" value={chain} options={CHAINS} onChoose={setChain} />
          <button type="button" className="solid" onClick={() => void addNetwork(network).then(setResult)}>Add to my wallet</button>
          <Copy text={PROXY} label={PROXY.slice(7)} />
        </div>
        {result && <p role="status">{result}</p>}
      </Step>
    </>
  );
}

const TABS = ['Your wallet or Foundry', 'Your own code', 'Check any app'] as const;

export function Tools() {
  const [tab, setTab] = useState<(typeof TABS)[number]>(TABS[0]);
  return (
    <section className="tools" id="tools" aria-labelledby="tools-title">
      <div className="wrap">
        <h2 id="tools-title">Put your own wallet behind Nym</h2>
        <div className="term">
          <div role="group" aria-label="Ways to use Quietpipe">
            {TABS.map((name) => (
              <button type="button" key={name} aria-pressed={name === tab} onClick={() => { setTab(name); }}>
                {name === tab && <motion.i layoutId="tool" />}<span>{name}</span>
              </button>
            ))}
          </div>
          <AnimatePresence mode="wait" initial={false}>
            <motion.div className="body" key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
              {tab === TABS[0] && <OwnWallet />}
              {tab === TABS[1] && <Step title="viem over Nym" note="Two published packages. If Nym is down the call fails and nothing goes direct."><Command text="npm install @nymproject/mix-fetch viem" /><div className="cmd block"><pre>{CODE}</pre><Copy text={CODE} /></div></Step>}
              {tab === TABS[2] && <Step title="See who an app talks to" note="Uses the same install and your Google Chrome, with an empty wallet. This visit does not go through Nym."><Command text="quietpipe check https://venus.io" /><pre>{'18 hosts saw this machine’s IP, 16 of them on other domains.\nHosts that also got the address: 5.'}</pre><p>Result from 23 December 2026.</p></Step>}
            </motion.div>
          </AnimatePresence>
          <p className="more"><a href="./docs.html">Read the docs</a> for updates, removal and what to do when a route goes silent.</p>
        </div>
      </div>
    </section>
  );
}
