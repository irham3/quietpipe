import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef, useState } from 'react';

const ROWS = [30, 120, 210, 300, 390, 480, 565];
const LANES = [36, 90, 144, 198];
const OUT = 117;

const STAGES = [
  ['You', 'among everyone', 'else using Nym'],
  ['Entry gateway', 'knows your IP,', 'not where you go'],
  ['Mix node 1', 'delays and', 'reorders packets'],
  ['Mix node 2', 'delays and', 'reorders packets'],
  ['Mix node 3', 'delays and', 'reorders packets'],
  ['Exit', 'knows the server,', 'not your IP'],
  ['RPC server', 'sees the exit’s', 'address, not yours'],
] as const;

/** The lane each packet takes at every stage; the first one is yours. */
const PACKETS = [
  [0, 0, 2, 1, 3, 2],
  [1, 1, 3, 0, 1, 0],
  [2, 2, 0, 3, 2, 1],
  [3, 3, 1, 2, 0, 3],
];

/** Time spent reaching each next stage. Uneven, so the arrival order differs from the order sent. */
const HOLD = [
  [1, 1.6, 1, 1.4, 1, 1],
  [1, 0.8, 1, 0.8, 1, 1],
  [1, 1, 1.8, 1, 1, 1],
  [1, 0.7, 0.8, 1, 1, 1],
];
/** Where each packet comes to rest at the server, left to right in arrival order. */
const ARRIVED = [123, 75, 147, 99];

const point = (lane: number, row: number) => ({ cx: LANES[lane] ?? OUT, cy: ROWS[row] ?? 0 });
const path = (i: number) => [...(PACKETS[i] ?? []).map((lane, row) => point(lane, row)), { cx: ARRIVED[i] ?? OUT, cy: ROWS[6] ?? 0 }];
/** Drawn back to front, so yours stays on top. */
const DRAW = [3, 2, 1, 0];
const START = [2, 3, 2, 1];

/** Scroll drives the packets through Nym's route, so the reordering can be watched. */
export function Route() {
  const root = useRef<HTMLElement>(null);
  // Without motion no step is singled out: they all read at full strength.
  const [step, setStep] = useState<number>();

  useGSAP(
    () => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        const timeline = gsap.timeline({
          scrollTrigger: { trigger: 'svg', start: 'top 75%', end: 'bottom 55%', scrub: 0.6 },
          // Follows the teal packet, which reaches one stage after another.
          onUpdate: () => {
            const reached = arrivals.filter((at) => timeline.time() >= at).length;
            setStep(Math.min(reached, STAGES.length - 1));
          },
        });
        const arrivals = (HOLD[0] ?? []).map((_, i, holds) => holds.slice(0, i + 1).reduce((sum, hold) => sum + hold, 0));
        PACKETS.forEach((_, i) => {
          const [first, ...rest] = path(i);
          timeline.fromTo(
            `.packet-${i}`,
            { attr: first ?? {} },
            { keyframes: rest.map((to, step) => ({ attr: to, duration: HOLD[i]?.[step] ?? 1, ease: 'power1.inOut' })) },
            i * 0.25,
          );
        });
      });
    },
    { scope: root },
  );

  return (
    <section id="route" ref={root} className="split" aria-labelledby="route-title">
      <div className="route-text">
        <h2 id="route-title">Where your request goes</h2>
        <p className="lede">A direct call tells the RPC server who you are. Over Nym, the request is cut into packets of one size and passed through five nodes, and no single one of them knows both you and the server.</p>
        <p className="lede">Follow the teal path. That packet goes in first and does not come out first.</p>
        {step !== undefined && (
          <p className="step" aria-hidden="true">
            <b>{STAGES[step]?.[0]}</b> {STAGES[step]?.[1]} {STAGES[step]?.[2]}
          </p>
        )}
        <p className="muted">The RPC still reads the request itself, including any address you ask about.</p>
      </div>
      <ol className="sr-only">
        {STAGES.map(([name, ...note]) => (
          <li key={name}>
            {name}: {note.join(' ')}
          </li>
        ))}
      </ol>
      <svg viewBox="0 0 450 632" aria-hidden="true">
        {DRAW.map((i) => (
          <polyline key={i} className={i === 0 ? 'trail mine' : 'trail'} points={path(i).map((p) => `${p.cx},${p.cy}`).join(' ')} />
        ))}
        {STAGES.map(([name, first, second], row) => (
          <g key={name} className={step === row ? 'on' : undefined} transform={`translate(0 ${ROWS[row] ?? 0})`}>
            {row > 0 && row < 6 && <line className="stage" x1="16" x2="218" />}
            <text className="stage-name" x="236">
              {name}
            </text>
            <text className="stage-note">
              <tspan x="236" dy="1.35em">
                {first}
              </tspan>
              <tspan x="236" dy="1.2em">
                {second}
              </tspan>
            </text>
          </g>
        ))}
        {DRAW.map((i) => {
          const at = START[i] ?? 0;
          return <circle key={i} className={`packet packet-${i}${i === 0 ? ' mine' : ''}`} r="9" {...point(PACKETS[i]?.[at] ?? 0, at)} />;
        })}
      </svg>
    </section>
  );
}
