import { CaretDownIcon, FlagCheckeredIcon } from '@phosphor-icons/react';
import * as Select from '@radix-ui/react-select';
import gsap from 'gsap';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import type { Measurement } from '../../audit/measure';
import { median } from '../../audit/render';
import { DEFAULT_NETWORK } from '../../core/networks';
import { CLEARNET_EXCEPTIONS } from '../../core/routes';
import { REDUCED } from '../hooks';
import { LOGOS } from '../logos';
import type { Loaded } from '../useJson';

/** Its input is the SHA-256 of public/report.json. A new report needs a new `pnpm send`. */
const REPORT_ANCHOR = '0x266b16e0ed44dcb98185cc7e749f7c0a44d1ff5d5758fc781c455b7aa894f983';

const ms = (value: number) => `${Math.round(value).toLocaleString('en-US')} ms`;

interface Lap { label: string; direct: number; nym: number }

const day = (iso: string) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

function Race({ data }: { data: Measurement }) {
  const flows: Lap[] = data.flows.map((f) => ({ label: f.label, direct: median(f.directMs) ?? 0, nym: median(f.mixnetMs) ?? 0 }));
  const [label, setLabel] = useState(flows[0]?.label ?? '');
  const flow = flows.find((f) => f.label === label) ?? flows[0] ?? { label: '', direct: 0, nym: 0 };
  const [clock, setClock] = useState<{ direct: number; nym: number }>();
  const root = useRef<HTMLDivElement>(null);
  const run = useRef<gsap.core.Timeline | null>(null);
  const race = (target: Lap) => {
    run.current?.kill();
    if (REDUCED) { setClock({ direct: target.direct, nym: target.nym }); gsap.set(root.current?.querySelectorAll('.runner') ?? [], { left: '100%', xPercent: -100 }); return; }
    const pick = gsap.utils.selector(root);
    const time = { value: 0 };
    // Runs at true speed: one second here is one second on the wire.
    run.current = gsap.timeline()
      .set(pick('.runner'), { left: '0%', xPercent: 0 })
      .to(pick('.runner.direct'), { left: '100%', xPercent: -100, duration: target.direct / 1000, ease: 'none' }, 0.35)
      .to(pick('.runner.nym'), { left: '100%', xPercent: -100, duration: target.nym / 1000, ease: 'none' }, 0.35)
      .to(time, { value: target.nym, duration: target.nym / 1000, ease: 'none', onUpdate: () => { setClock({ direct: Math.min(time.value, target.direct), nym: time.value }); } }, 0.35);
  };
  const start = useEffectEvent(() => { race(flow); });
  useEffect(() => {
    const node = root.current;
    if (!node) return;
    if (REDUCED) return;
    // The first race runs by itself, once, when the tubes come into view.
    const watch = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { watch.disconnect(); start(); } }, { threshold: 0.7 });
    watch.observe(node);
    return () => { watch.disconnect(); run.current?.kill(); };
  }, []);
  const shown = clock ?? { direct: flow.direct, nym: flow.nym };

  return (
    <>
      <div className="race-head">
        <h2 id="race-title">Most requests take about a second</h2>
        <div className="race-controls">
          <Select.Root value={flow.label} onValueChange={(value) => { setLabel(value); const next = flows.find((f) => f.label === value); if (next) race(next); }}>
            <Select.Trigger className="chooser" aria-label="Request to time"><Select.Value /><CaretDownIcon weight="bold" aria-hidden="true" /></Select.Trigger>
            <Select.Portal>
              <Select.Content className="choices" position="popper" sideOffset={4}>
                <Select.Viewport>{flows.map((f) => <Select.Item key={f.label} value={f.label}><Select.ItemText>{f.label}</Select.ItemText></Select.Item>)}</Select.Viewport>
              </Select.Content>
            </Select.Portal>
          </Select.Root>
          <button type="button" className="send" onClick={() => { race(flow); }}><FlagCheckeredIcon weight="fill" aria-hidden="true" /> Replay at true speed</button>
        </div>
      </div>
      <div className="lanes" ref={root}>
        <div className="lane"><p><b>{ms(shown.direct)}</b> Direct, showing your IP</p><div className="glass-tube"><span className="runner direct" /></div></div>
        <div className="lane"><p><b>{ms(shown.nym)}</b> <img src={LOGOS.nym} alt="" width="24" height="24" /> Through Nym</p><div className="glass-tube"><span className="runner nym" /></div></div>
      </div>
      <p className="source">
        Median of {data.flows[0]?.mixnetMs.length ?? 0} calls each, measured {day(data.measuredAt)}. The slowest single call through Nym took {(Math.max(...data.flows.flatMap((f) => f.mixnetMs)) / 1000).toFixed(1)} s. Opening the tunnel took {(data.setupMs / 1000).toFixed(1)} s, once per visit; in a browser we have seen up to 52 s.{' '}
        {data.bypassHosts.length === 0 ? 'The socket monitor saw no connection around the tunnel.' : `The socket monitor saw direct connections to ${data.bypassHosts.join(', ')}.`}{' '}
        <a href="https://github.com/irham3/quietpipe/blob/main/ROUTING-REPORT.md">Read the full routing report</a>.{' '}
        The hash of its raw data is <a href={`${DEFAULT_NETWORK.explorer}/tx/${REPORT_ANCHOR}`}>recorded on BSC testnet</a>, sent through Nym
      </p>
    </>
  );
}

export function Report({ report }: { report: Loaded<Measurement> }) {
  return (
    <section className="race" id="report" aria-labelledby="race-title">
      {report.status === 'ready' ? <Race data={report.data} /> : (
        <div className="race-head">
          <h2 id="race-title">What it costs in time</h2>
          <p role="status">{report.status === 'loading' ? 'Loading the measurements' : 'The measurements did not load. ROUTING-REPORT.md in the repository has the same numbers'}</p>
        </div>
      )}
      <div className="table-wrap">
        <table>
          <caption>What still travels outside Nym, and why</caption>
          <thead><tr><th scope="col">Request</th><th scope="col">Goes to</th><th scope="col">Reason</th></tr></thead>
          <tbody>{CLEARNET_EXCEPTIONS.map((e) => <tr key={e.flow}><th scope="row">{e.flow}</th><td>{e.host}</td><td>{e.reason}</td></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
