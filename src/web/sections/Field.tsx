import gsap from 'gsap';
import { useEffect, useRef, useState } from 'react';

const LANES = 11;
/** Entry gateway, three mix nodes, exit, as fractions of the width. */
const NODES = [0.1, 0.3, 0.5, 0.7, 0.9];
/** Each node sends lane i to another lane. Coprime steps keep it a permutation. */
const SHUFFLE = [3, 7, 4, 6, 8];
const STOP_NAMES = ['Entry', 'Mix 1', 'Mix 2', 'Mix 3', 'Exit'];
const PACKETS = 44;
const MINE = 4;

const next = (lane: number, node: number) => (lane * (SHUFFLE[node] ?? 1) + node) % LANES;

/** The lane a packet holds in each stretch: before the entry, between nodes, after the exit. */
const route = (start: number) => NODES.reduce<number[]>((lanes, _, node) => [...lanes, next(lanes[node] ?? start, node)], [start]);
const ROUTES = Array.from({ length: LANES }, (_, lane) => route(lane));
const STOPS = [0, ...NODES, 1];

const ease = (t: number) => t * t * (3 - 2 * t);
const laneY = (lane: number, height: number) => height * (0.07 + (0.86 * lane) / (LANES - 1));

function point(lanes: number[], stretch: number, t: number, width: number, height: number) {
  const x0 = (STOPS[stretch] ?? 0) * width;
  const x1 = (STOPS[stretch + 1] ?? 1) * width;
  const y0 = laneY(lanes[Math.max(stretch - 1, 0)] ?? 0, height);
  const y1 = laneY(lanes[stretch] ?? 0, height);
  // The lane changes in the first half of a stretch, right after leaving a node.
  return { x: x0 + (x1 - x0) * t, y: y0 + (y1 - y0) * ease(Math.min(t * 2, 1)) };
}

function drawRoutes(context: CanvasRenderingContext2D, width: number, height: number) {
  context.lineWidth = 1;
  ROUTES.forEach((lanes) => {
    context.strokeStyle = 'rgba(95, 214, 189, 0.22)';
    context.beginPath();
    context.moveTo(0, laneY(lanes[0] ?? 0, height));
    for (let stretch = 0; stretch < STOPS.length - 1; stretch++) {
      for (let step = 1; step <= 12; step++) {
        const { x, y } = point(lanes, stretch, step / 12, width, height);
        context.lineTo(x, y);
      }
    }
    context.stroke();
  });
  context.fillStyle = 'rgba(238, 241, 238, 0.55)';
  NODES.forEach((node) => {
    for (let lane = 0; lane < LANES; lane++) context.fillRect(node * width - 1.5, laneY(lane, height) - 9, 3, 18);
  });
}

/**
 * One frame. A packet is exposed (vermilion) until the entry gateway, waits a
 * different time at every node, and so leaves in another order than it arrived.
 */
function drawPackets(context: CanvasRenderingContext2D, width: number, height: number, time: number): number {
  let mine = 0;
  for (let i = 0; i < PACKETS; i++) {
    const lanes = ROUTES[(i * 5) % LANES] ?? [];
    const stretches = STOPS.length - 1;
    const waits = NODES.map((_, node) => 0.15 + ((i * 7 + node * 11) % 9) / 14);
    const cycle = stretches + waits.reduce((sum, wait) => sum + wait, 0);
    let clock = (time * 0.42 + i * 1.37) % cycle;
    let stretch = 0;
    while (stretch < stretches - 1 && clock > 1 + (waits[stretch] ?? 0)) clock -= 1 + (waits[stretch++] ?? 0);
    if (i === MINE) mine = stretch;
    const { x, y } = point(lanes, stretch, Math.min(clock, 1), width, height);
    context.fillStyle = i === MINE ? '#5fd6bd' : stretch === 0 ? '#ff7a52' : 'rgba(238, 241, 238, 0.7)';
    const [long, tall] = i === MINE ? [30, 12] : [18, 8];
    context.fillRect(x - long / 2, y - tall / 2, long, tall);
  }
  return mine;
}

/** The hero centrepiece: traffic crossing the mixnet. */
export function Field({ onStretch }: { onStretch: (stretch: number) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [still] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  const [paused, setPaused] = useState(still);

  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext('2d');
    if (!element || !context) return;
    const routes = document.createElement('canvas');
    let width = 0;
    let height = 0;
    let visible = true;
    // Start mid-traffic, so the still frame is as full as the moving one.
    let time = 20;

    const draw = () => {
      context.clearRect(0, 0, width, height);
      context.drawImage(routes, 0, 0, width, height);
      // React skips the render when the value has not changed.
      onStretch(drawPackets(context, width, height, time));
    };
    const resize = new ResizeObserver(() => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      ({ clientWidth: width, clientHeight: height } = element);
      for (const layer of [element, routes]) {
        layer.width = width * ratio;
        layer.height = height * ratio;
        layer.getContext('2d')?.setTransform(ratio, 0, 0, ratio, 0, 0);
      }
      const under = routes.getContext('2d');
      if (under) drawRoutes(under, width, height);
      draw();
    });
    const seen = new IntersectionObserver(([entry]) => {
      visible = entry?.isIntersecting ?? true;
    });
    const tick = (_: number, delta: number) => {
      if (!visible) return;
      time += delta / 1000;
      draw();
    };
    resize.observe(element);
    seen.observe(element);
    if (!paused) gsap.ticker.add(tick);
    return () => {
      gsap.ticker.remove(tick);
      resize.disconnect();
      seen.disconnect();
    };
  }, [paused, onStretch]);

  return (
    <div className="stage-band">
      <canvas ref={canvas} className="field" aria-hidden="true" />
      <div className="stops">
        {STOP_NAMES.map((name, i) => (
          <span key={name} style={{ left: `${(NODES[i] ?? 0) * 100}%` }}>
            {name}
          </span>
        ))}
      </div>
      <p className="legend">
        <span className="exposed">carries your IP</span>
        <span>mixed</span>
        <span className="yours">one request, followed</span>
        {!still && (
          <button type="button" className="pause" aria-pressed={paused} onClick={() => { setPaused(!paused); }}>
            {paused ? 'Play traffic' : 'Pause traffic'}
          </button>
        )}
      </p>
    </div>
  );
}
