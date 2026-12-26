import { ArrowUpRightIcon, CheckIcon, CopyIcon } from '@phosphor-icons/react';
import { AnimatePresence, motion } from 'motion/react';
import { useState } from 'react';
import { DEFAULT_NETWORK } from '../../core/networks';
import { TRANSACTIONS } from '../data';
import { LOGOS } from '../logos';
import { Guard } from './Guard';

const TOOLS = [
  {
    tab: 'Check an app',
    command: 'pnpm leaks https://venus.io',
    prompt: '$ ',
    output: ['18 hosts see this machine’s IP,', '16 of them on other domains.', 'Hosts that also got the address: 5.'],
    text: 'Opens the app in Chrome with an empty wallet and lists every server it contacts',
  },
  {
    tab: 'Foundry or another wallet',
    command: 'pnpm proxy bsc',
    prompt: '$ ',
    output: ['BNB Smart Chain through Nym at http://127.0.0.1:8545', '$ cast chain-id --rpc-url http://127.0.0.1:8545', '56'],
    text: 'Gives any tool an RPC address whose only way out is Nym. Checked with cast and curl, not yet inside a wallet extension',
  },
  {
    tab: 'Your own code',
    command: 'const request = createRpc({ url, send: mixFetch })',
    prompt: '',
    output: ['const client = createPublicClient({', '  chain: bscTestnet,', '  transport: custom({ request }, { retryCount: 0 }),', '})'],
    text: 'Works with viem. If Nym is down the call fails, with no direct fallback',
  },
] as const;

function Copy({ text }: { text: string }) {
  const [state, setState] = useState<'Copy' | 'Copied' | 'Select it'>('Copy');
  const show = (next: typeof state) => {
    setState(next);
    window.setTimeout(() => { setState('Copy'); }, 1600);
  };
  const copy = () => { void navigator.clipboard.writeText(text).then(() => { show('Copied'); }, () => { show('Select it'); }); };
  return (
    <button type="button" className="copy" onClick={copy}>
      {state === 'Copied' ? <CheckIcon weight="bold" aria-hidden="true" /> : <CopyIcon aria-hidden="true" />}<span aria-live="polite">{state}</span>
    </button>
  );
}

function Terminal() {
  const [picked, setPicked] = useState<string>(TOOLS[0].tab);
  const { tab, command, prompt, output, text } = TOOLS.find((tool) => tool.tab === picked) ?? TOOLS[0];
  return (
    <div className="term">
      <div role="group" aria-label="Ways to use Quietpipe">
        {TOOLS.map((tool) => (
          <button type="button" key={tool.tab} aria-pressed={tool.tab === tab} onClick={() => { setPicked(tool.tab); }}>
            {tool.tab}{tool.tab === tab && <motion.i layoutId="tool" />}
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait" initial={false}>
        <motion.div className="body" key={tab} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.18 }}>
          <div className="cmd"><code>{prompt}{command}</code><Copy text={prompt ? command : [command, ...output].join('\n')} /></div>
          <pre>{output.join('\n')}</pre>
          <p>{text}</p>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function Transactions() {
  const [open, setOpen] = useState<string | undefined>(TRANSACTIONS[3].hash);
  return (
    <div className="txs">
      <div>
        <h3>Four transactions confirmed through Nym</h3>
        <p><img src={LOGOS.bnb} alt="" width="20" height="20" />BSC testnet, 26 December 2026</p>
      </div>
      <ol>
        {TRANSACTIONS.map(({ name, block, hash }) => (
          <li key={hash}>
            <button type="button" aria-expanded={open === hash} onClick={() => { setOpen(open === hash ? undefined : hash); }}>
              <CheckIcon weight="bold" aria-hidden="true" /><b>{name}</b><code>block {block}</code>
            </button>
            <AnimatePresence initial={false}>
              {open === hash && (
                <motion.div initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.26 }}>
                  <a href={`${DEFAULT_NETWORK.explorer}/tx/${hash}`} target="_blank" rel="noreferrer"><code>{hash}</code><ArrowUpRightIcon weight="bold" aria-label="opens the explorer" /></a>
                </motion.div>
              )}
            </AnimatePresence>
          </li>
        ))}
      </ol>
    </div>
  );
}

export function Tools() {
  return (
    <section className="tools wrap" id="tools" aria-labelledby="tools-title">
      <h2 id="tools-title">Use it from your terminal or your own code</h2>
      <div className="grid"><Terminal /><Guard /><Transactions /></div>
    </section>
  );
}
