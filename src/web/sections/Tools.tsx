import { useState } from 'react';
import type { ReactNode } from 'react';
import { BY_USE, MAINNET, NETWORKS, type Network } from '../../core/networks';
import { type System, SYSTEMS } from '../install';
import { Choice } from './Choice';
import { Command } from './Command';
import { Copy } from './Copy';

const PROXY = 'http://127.0.0.1:8545';
const CHAINS = BY_USE.map(({ id, name }) => ({ value: id, text: name }));

type Provider = { request: (args: { method: string; params: unknown[] }) => Promise<unknown> };

/** Asks the visitor's wallet to add the local proxy as a network. */
async function addNetwork({ chainId, name, explorer, testnet }: Network): Promise<string> {
  const wallet = (window as Window & { ethereum?: Provider }).ethereum;
  if (!wallet) return 'This browser has no wallet. Copy the address into your wallet’s network settings instead.';
  const nativeCurrency = testnet ? { name: 'Test BNB', symbol: 'tBNB', decimals: 18 } : { name: 'BNB', symbol: 'BNB', decimals: 18 };
  try {
    await wallet.request({
      method: 'wallet_addEthereumChain',
      params: [{ chainId: `0x${chainId.toString(16)}`, chainName: `${name} through Nym`, nativeCurrency, rpcUrls: [PROXY], blockExplorerUrls: [explorer] }],
    });
    return `Your wallet accepted ${name}. Open it on that network, and each request shows up in the window from step 2. If none does, check that the network uses ${PROXY}.`;
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 4001) return 'You declined it in your wallet, so nothing changed.';
    const said = error && typeof error === 'object' && 'message' in error && typeof error.message === 'string' ? error.message : 'no reason given';
    return `The wallet said no: ${said.replace(/\.$/, '')}. Is step 2 still running?`;
  }
}

function Step({ title, note, children }: { title: string; note: string; children: ReactNode }) {
  return <div className="step"><div><h3>{title}</h3><p>{note}</p></div><div>{children}</div></div>;
}

export function Tools({ system }: { system: System }) {
  const [chain, setChain] = useState(MAINNET.id);
  const [result, setResult] = useState<string>();
  async function add() {
    setResult('Answer the question in your wallet. Nothing there? Press the button again.');
    setResult(await addNetwork(network));
  }
  const network = NETWORKS.find(({ id }) => id === chain) ?? MAINNET;
  const { install, program, terminal } = SYSTEMS[system];
  return (
    <section className="tools" id="wallet" aria-labelledby="tools-title">
      <div className="wrap">
        <h2 id="tools-title">Put your own wallet behind Nym</h2>
        <p className="tools-lead">A small free program on your computer passes your wallet’s blockchain requests through Nym. Prices and phishing lists the wallet loads itself still go out directly.</p>
        <div className="term">
          <div className="body">
            <Step title="1. Install" note={terminal}><Command text={install} /></Step>
            <Step title="2. Start" note="Wait for “Ready”, then keep the window open. Ctrl+C stops it">
              <Command text={`${program} proxy ${chain}`} />
              <pre>{`Ready. Add this network to your wallet, or pass the URL to Foundry:\n\n  RPC URL   ${PROXY}\n  Chain ID  ${network.chainId}`}</pre>
            </Step>
            <Step title="3. Add to your wallet" note="Any wallet that takes a custom RPC URL, though not yet tried in MetaMask or Rabby. Your keys stay in it">
              <div className="add">
                <Choice name="Network" className="chain" value={chain} options={CHAINS} onChoose={setChain} />
                <button type="button" className="solid" onClick={() => void add()}>Add to my wallet</button>
                <Copy text={PROXY} label={PROXY.slice(7)} />
              </div>
              <p role="status">{result ?? 'Then open your wallet on that network. Each request shows up in the window from step 2.'}</p>
            </Step>
          </div>
          <p className="more"><a href="/docs">Read the docs</a> for adding it by hand, Foundry, your own code, updates and removal.</p>
        </div>
      </div>
    </section>
  );
}
