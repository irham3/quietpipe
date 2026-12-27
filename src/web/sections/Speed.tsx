import NumberFlow from '@number-flow/react';
import { animate, inView } from 'motion';
import { type RefObject, useEffect, useRef, useState } from 'react';
import { FLOWS, RUN_FACTS, type TimedCall } from '../data';
import { REDUCED } from '../hooks';

const [FASTEST, SLOWEST] = [100, 13_000];
const TICKS = [100, 300, 1000, 3000, 10_000];
/** Position on a logarithmic axis, in percent. */
const at = (value: number) => `${(Math.log(value / FASTEST) / Math.log(SLOWEST / FASTEST)) * 100}%`;

function Tube({ route, capsule }: { route: 'nym' | 'direct'; capsule: RefObject<HTMLImageElement | null> }) {
  return (
    <div>
      <img className="glass" src="/scene/lane.webp" alt="" loading="lazy" />
      <span><img ref={capsule} src={`/scene/lane-${route}.webp`} alt="" width="68" height="42" loading="lazy" /></span>
    </div>
  );
}

function Race({ flow }: { flow: TimedCall }) {
  const direct = useRef<HTMLImageElement>(null);
  const nym = useRef<HTMLImageElement>(null);

  // One second here was one second on the wire. It runs for each picked row, and when it first scrolls into view.
  useEffect(() => {
    const [a, b] = [direct.current, nym.current];
    if (REDUCED || !a || !b) return;
    let runs: { stop: () => void }[] = [];
    const cross = (node: HTMLElement, time: number) => animate(node, { left: ['0%', '100%'] }, { duration: time / 1000, ease: 'linear' });
    const stopWatching = inView(a, () => { runs = [cross(a, flow.direct), cross(b, flow.nym)]; });
    return () => {
      stopWatching();
      runs.forEach((run) => { run.stop(); });
    };
  }, [flow]);

  return (
    <div className="race">
      <div className="picked">
        <b>{flow.name}</b>
      </div>
      <div className="lane"><span>Direct</span><Tube route="direct" capsule={direct} /><b><NumberFlow value={flow.direct} suffix=" ms" /></b></div>
      <div className="lane"><span>Through Nym</span><Tube route="nym" capsule={nym} /><b><NumberFlow value={flow.nym} suffix=" ms" /></b></div>
    </div>
  );
}

export function Speed() {
  const [picked, setPicked] = useState(FLOWS[0]?.label);
  const flow = FLOWS.find((f) => f.label === picked);
  const { added, calls, failures, day } = RUN_FACTS;
  return (
    <section className="speed" id="speed" aria-labelledby="speed-title">
      <div className="wrap">
        <div className="lead">
          <h2 id="speed-title">Nym adds about {(added / 1000).toFixed(1)} seconds per request</h2>
          <p>We timed {calls} requests each way on {day}. {failures === 0 ? 'None' : failures} failed through Nym.</p>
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
            <p className="key"><span><i />Direct</span><span><i className="nym" />Through Nym</span><span className="when">Each mark is one request. Pick a row to time it</span></p>
          </div>
        </div>
      </div>
    </section>
  );
}
