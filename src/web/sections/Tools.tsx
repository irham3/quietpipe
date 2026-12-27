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
    return `Your wallet accepted ${name}. Check in its network settings that it uses ${PROXY}.`;
  } catch (error) {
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
  const network = NETWORKS.find(({ id }) => id === chain) ?? MAINNET;
  const { install, program, terminal } = SYSTEMS[system];
  return (
    <section className="tools" id="wallet" aria-labelledby="tools-title">
      <div className="wrap">
        <h2 id="tools-title">Put your own wallet behind Nym</h2>
        <div className="term">
          <div className="body">
            <Step title="1. Install" note={terminal}><Command text={install} /></Step>
            <Step title="2. Start" note="It works once it says “Ready”. Keep the window open">
              <Command text={`${program} proxy ${chain}`} />
              <pre>{`Ready. Add this network to your wallet, or pass the URL to Foundry:\n\n  RPC URL   ${PROXY}\n  Chain ID  ${network.chainId}`}</pre>
            </Step>
            <Step title="3. Add to your wallet" note="Tried with Foundry, not yet inside MetaMask or Rabby">
              <div className="add">
                <Choice name="Network" className="chain" value={chain} options={CHAINS} onChoose={setChain} />
                <button type="button" className="solid" onClick={() => void addNetwork(network).then(setResult)}>Add to my wallet</button>
                <Copy text={PROXY} label={PROXY.slice(7)} />
              </div>
              {result && <p role="status">{result}</p>}
            </Step>
          </div>
          <p className="more"><a href="/docs">Read the docs</a> for Foundry, your own code, updates and removal.</p>
        </div>
      </div>
    </section>
  );
}
