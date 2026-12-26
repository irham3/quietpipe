import { CaretDownIcon, CheckIcon, PauseIcon, PlayIcon } from '@phosphor-icons/react';
import * as Select from '@radix-ui/react-select';
import { AnimatePresence, motion } from 'motion/react';
import { useRef, useState } from 'react';
import { EXIT_IP, FLOWS, ms, RUN_FACTS, type TimedCall, YOUR_IP } from '../data';
import { REDUCED } from '../hooks';
import { LOGOS } from '../logos';
import { type HeroRoute, HeroStage } from './HeroStage';

const ROUTES = [{ value: 'nym', text: 'through Nym' }, { value: 'direct', text: 'directly' }] as const;
const ROWS = 7;

interface Row { id: number; flow: TimedCall; route: HeroRoute; took: number }

/** Replays the recorded calls in turn. The first sample of each flow is skipped. */
function replay(id: number, route: HeroRoute): Row[] {
  const flow = FLOWS[id % FLOWS.length];
  if (!flow) return [];
  const samples = route === 'nym' ? flow.mixnetMs : flow.directMs;
  const took = samples[1 + (Math.floor(id / FLOWS.length) % (samples.length - 1))] ?? 0;
  return [{ id, flow, route, took }];
}

function LogRow({ row, open, onToggle }: { row: Row; open: boolean; onToggle: () => void }) {
  const { flow, route, took } = row;
  return (
    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.3 }}>
      <button type="button" className="row" aria-expanded={open} onClick={onToggle}>
        <span><b>{flow.name}</b><code>{flow.method}</code></span>
        <span>{flow.host}</span>
        <span><i className={route}>{route === 'nym' ? EXIT_IP : YOUR_IP}</i></span>
        <span>{ms(took)}</span>
        <CaretDownIcon weight="bold" size={14} aria-hidden="true" />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div className="read" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} transition={{ duration: 0.28 }}>
            <pre>{`{ "method": "${flow.method}", "params": ${flow.params} }`}</pre>
            <p>The server still reads this to answer it. {route === 'nym' ? 'It arrived from Nym’s IP address' : 'It arrived from your IP address'}</p>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function RouteSelect({ route, onChoose }: { route: HeroRoute; onChoose: (route: HeroRoute) => void }) {
  return (
    <Select.Root value={route} onValueChange={(value) => { onChoose(value === 'direct' ? 'direct' : 'nym'); }}>
      <Select.Trigger className={`word ${route}`} aria-label="Route"><Select.Value /><CaretDownIcon weight="bold" size={16} aria-hidden="true" /></Select.Trigger>
      <Select.Portal>
        <Select.Content className="menu" position="popper" sideOffset={6}>
          <Select.Viewport>
            {ROUTES.map(({ value, text }) => (
              <Select.Item key={value} value={value}>
                <Select.ItemText>{text}</Select.ItemText>
                <Select.ItemIndicator><CheckIcon weight="bold" size={15} /></Select.ItemIndicator>
              </Select.Item>
            ))}
          </Select.Viewport>
        </Select.Content>
      </Select.Portal>
    </Select.Root>
  );
}

export function Hero() {
  const panel = useRef<HTMLDivElement>(null);
  const [route, setRoute] = useState<HeroRoute>('nym');
  const [rows, setRows] = useState<Row[]>(() => [5, 4, 3, 2, 1, 0].flatMap((id) => replay(id, 'nym')));
  const [paused, setPaused] = useState(REDUCED);
  const [open, setOpen] = useState<number>();
  const [drawable, setDrawable] = useState(true);
  const hidden = route === 'nym';

  const log = (arrived: HeroRoute) => {
    setRows((shown) => [...replay((shown[0]?.id ?? -1) + 1, arrived), ...shown].slice(0, ROWS));
  };
  const choose = (next: HeroRoute) => {
    setRoute(next);
    // Nothing travels while the scene is paused, so show the result at once.
    if (paused) log(next);
  };

  return (
    <section className="hero" aria-labelledby="hero-title">
      <div className="wrap intro">
        <h1 id="hero-title">Hide your IP from BNB&nbsp;Chain servers</h1>
        <p>Every balance check and payment tells a server your IP address. Quietpipe is a testnet wallet that sends them through the Nym mixnet, so the server sees Nym’s address instead</p>
      </div>
      <HeroStage route={route} paused={paused} drawable={drawable} panel={panel} onArrive={log} onFail={() => { setDrawable(false); setPaused(true); }} />
      <div className="wrap">
        <div className="log" ref={panel}>
          <div className="ends">
            <span>Your wallet</span>
            <span className="mid"><img src={LOGOS.nym} alt="" width="20" height="20" />{hidden ? 'Nym mixnet' : 'Nym, skipped'}</span>
            <span><img src={LOGOS.bnb} alt="" width="20" height="20" />BNB Chain server</span>
          </div>
          <div className="ask">
            <div className="say">Send my requests <RouteSelect route={route} onChoose={choose} /></div>
            <div className="answer" role="status">
              <AnimatePresence mode="popLayout" initial={false}>
                <motion.div key={route} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.26 }}>
                  <b>{hidden ? 'Your IP stays hidden' : 'The server sees your IP'}</b>
                  <span>{hidden ? 'The server gets Nym’s address' : 'Faster, but it can tie your wallet to where you are'}</span>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
          <div className="rows">
            <div className="row head">
              <span>Request</span><span>Server</span><span>IP the server sees</span><span>Time</span>
              <button type="button" hidden={!drawable} onClick={() => { setPaused(!paused); }}>
                {paused ? <PlayIcon weight="fill" aria-hidden="true" /> : <PauseIcon weight="fill" aria-hidden="true" />}{paused ? 'Play' : 'Pause'}
              </button>
            </div>
            <AnimatePresence initial={false}>
              {rows.map((row) => <LogRow key={row.id} row={row} open={open === row.id} onToggle={() => { setOpen(open === row.id ? undefined : row.id); setPaused(true); }} />)}
            </AnimatePresence>
          </div>
        </div>
        <p className="note">A replay of our test run on {RUN_FACTS.day}. Your address is an example</p>
      </div>
    </section>
  );
}
