import { AnimatePresence, motion, MotionConfig } from 'motion/react';
import { useState } from 'react';
import { DEFAULT_NETWORK } from '../../core/networks';

const rpc = new URL(DEFAULT_NETWORK.rpcUrl).host;
/** Both from the ranges reserved for documentation, so neither is anyone's. */
const YOUR_IP = '203.0.113.24';
const EXIT_IP = '198.51.100.7';
const SAMPLE = '0x1111222233334444555566667777888899990000';

type Path = 'direct' | 'mixnet';

interface Seen {
  who: string;
  learns: string;
  exposed: boolean;
}

function observers(path: Path, address: string): Seen[] {
  const who = address ? `${address.slice(0, 6)}…${address.slice(-4)}` : 'the address you ask about';
  if (path === 'direct') {
    return [
      { who: 'Your network provider', learns: `${YOUR_IP} is talking to ${rpc}.`, exposed: true },
      { who: 'The RPC server', learns: `${YOUR_IP} asks for the balance of ${who}.`, exposed: true },
    ];
  }
  return [
    { who: 'Your network provider', learns: `${YOUR_IP} is talking to a Nym gateway.`, exposed: false },
    { who: 'The entry gateway', learns: `${YOUR_IP} is sending mixnet packets. Not to whom.`, exposed: false },
    { who: 'The RPC server', learns: `${EXIT_IP}, a Nym exit, asks for the balance of ${who}.`, exposed: false },
  ];
}

export function Observer() {
  const [path, setPath] = useState<Path>('direct');
  const [address, setAddress] = useState(SAMPLE);
  return (
    <section id="observe" className="column" aria-labelledby="observe-title">
      <h2 id="observe-title">Who learns what from one balance check</h2>
      <p className="lede">Switch the path and read it from each observer’s side. The IP addresses are examples.</p>
      <label>
        Address to look up
        <input value={address} onChange={(event) => { setAddress(event.target.value.trim()); }} spellCheck={false} autoComplete="off" />
      </label>
      <fieldset className="switch">
        <legend>Path</legend>
        {(['direct', 'mixnet'] as const).map((value) => (
          <label key={value} className={path === value ? 'on' : undefined}>
            <input type="radio" name="path" value={value} checked={path === value} onChange={() => { setPath(value); }} />
            {value === 'direct' ? 'Direct' : 'Through Nym'}
          </label>
        ))}
      </fieldset>
      <MotionConfig reducedMotion="user">
        <ul className="seen" aria-live="polite">
          <AnimatePresence initial={false} mode="popLayout">
            {observers(path, address).map((seen) => (
              <motion.li key={`${path}-${seen.who}`} layout className={seen.exposed ? 'exposed' : 'safe'} initial={{ opacity: 0, x: 16 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0 }}>
                <strong>{seen.who}</strong>
                <span>{seen.learns}</span>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      </MotionConfig>
      <p className="muted">
        The address is visible to the RPC on both paths: it has to be, to answer. What changes is whether your IP is attached to it. <a href="#proof">Measure it with your own IP.</a>
      </p>
    </section>
  );
}
