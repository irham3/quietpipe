import { ArrowClockwiseIcon } from '@phosphor-icons/react';
import NumberFlow from '@number-flow/react';
import { animate } from 'motion';
import { useRef, useState } from 'react';
import { CLEARNET_EXCEPTIONS } from '../../core/routes';
import { FLOWS, RUN_FACTS, type TimedCall } from '../data';
import { REDUCED } from '../hooks';

const [FASTEST, SLOWEST] = [100, 13_000];
const TICKS = [100, 300, 1000, 3000, 10_000];
/** Position on a logarithmic axis, in percent. */
const at = (value: number) => `${(Math.log(value / FASTEST) / Math.log(SLOWEST / FASTEST)) * 100}%`;

function Race({ flow }: { flow: TimedCall }) {
  const direct = useRef<HTMLElement>(null);
  const nym = useRef<HTMLElement>(null);
  const [running, setRunning] = useState(false);

  // One second here was one second on the wire.
  const run = async () => {
    if (REDUCED || !direct.current || !nym.current) return;
    setRunning(true);
    const cross = (node: HTMLElement, time: number) => animate(node, { left: ['0%', '100%'] }, { duration: time / 1000, ease: 'linear' });
    await Promise.all([cross(direct.current, flow.direct), cross(nym.current, flow.nym)]);
    setRunning(false);
  };

  return (
    <div className="race">
      <div className="picked">
        <b>{flow.name}</b>
        <button type="button" disabled={running} onClick={() => void run()}><ArrowClockwiseIcon weight="bold" aria-hidden="true" />Replay at true speed</button>
      </div>
      <div className="lane"><span>Direct</span><div><i className="go" ref={direct} /></div><b><NumberFlow value={flow.direct} suffix=" ms" /></b></div>
      <div className="lane"><span>Through Nym</span><div><i className="go nym" ref={nym} /></div><b><NumberFlow value={flow.nym} suffix=" ms" /></b></div>
    </div>
  );
}

export function Speed() {
  const [picked, setPicked] = useState(FLOWS[0]?.label);
  const flow = FLOWS.find((f) => f.label === picked);
  const { added, calls, failures, setup, day } = RUN_FACTS;
  return (
    <section className="speed" id="speed" aria-labelledby="speed-title">
      <div className="wrap">
        <div className="lead">
          <h2 id="speed-title">Nym adds about {(added / 1000).toFixed(1)} seconds per request</h2>
          <p>We timed {calls} requests each way. {failures === 0 ? 'None' : failures} failed through Nym. Opening the tunnel comes first, once per visit: {setup} in this run, and 15 to 52 s in a browser</p>
        </div>
        <div className="chart">
          {flow && <Race flow={flow} />}
          <div className="plot">
            <div className="axis" aria-hidden="true"><span /><div>{TICKS.map((tick) => <em key={tick} style={{ left: at(tick) }}>{tick < 1000 ? `${tick} ms` : `${tick / 1000} s`}</em>)}</div></div>
            {FLOWS.map((f) => (
              <button type="button" key={f.label} aria-pressed={f === flow} aria-label={`${f.name}: direct ${f.direct} ms, through Nym ${f.nym} ms`} onClick={() => { setPicked(f.label); }}>
                <span>{f.name}</span>
                <div>
                  {f.directMs.map((value, i) => <i key={`direct ${i}`} style={{ left: at(value) }} />)}
                  {f.mixnetMs.map((value, i) => <i key={`nym ${i}`} className="nym" style={{ left: at(value) }} />)}
                </div>
              </button>
            ))}
            <p className="key"><span><i />Direct</span><span><i className="nym" />Through Nym</span><span className="when">Each mark is one request, {day}. Pick a row to time it</span></p>
          </div>
        </div>
        <div className="outside" role="region" aria-labelledby="outside-title" tabIndex={0}>
          <table>
            <caption id="outside-title">What still travels outside Nym</caption>
            <thead><tr><th scope="col">Request</th><th scope="col">Goes to</th><th scope="col">Why</th></tr></thead>
            <tbody>{CLEARNET_EXCEPTIONS.map((e) => <tr key={e.flow}><th scope="row">{e.flow}</th><td>{e.host}</td><td>{e.reason}</td></tr>)}</tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
