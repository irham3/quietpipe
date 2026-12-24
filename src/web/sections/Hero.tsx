import { ArrowsSplitIcon, WarningIcon } from '@phosphor-icons/react';
import * as ToggleGroup from '@radix-ui/react-toggle-group';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { LOGOS } from '../logos';
import type { Loaded } from '../useJson';
import type { Measurement } from '../../audit/measure';
import { onVisible, REDUCED, useBox } from '../hooks';
import { layoutFor, type Layout, SIZE } from '../scene/layout';
import type { Move, Path, Room } from '../scene/room';

/** Both reserved for documentation, so they are nobody's. */
const YOUR_IP = '203.0.113.24';
const SAMPLE_EXIT = '198.51.100.7';

/** Flat drawing of the same path: shown until the scene loads, and for browsers without WebGL. */
function Drawing({ l, path }: { l: Layout; path: Path }) {
  const s = l.scale;
  const line = (points: Layout['around']) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join('');
  const [w, r] = [SIZE.wallet, SIZE.server];
  return (
    <svg className="drawing" viewBox={`0 0 ${l.width} ${l.height}`} aria-hidden="true">
      <rect y={l.deskTop} width={l.width} height={l.height} fill="#5a2118" />
      <g fill="none" strokeWidth={l.radius * 2} strokeLinejoin="round">{path === 'direct' ? <path d={line(l.around)} stroke="#d58f7c" /> : <path d={line(l.through)} stroke="#c98f2c" />}</g>
      <g transform={`translate(${l.wallet.x} ${l.wallet.y}) scale(${s})`}>
        <rect x={-88} y={-w.h * 0.62} width="160" height="90" rx="6" fill="#f0b90b" />
        <rect x={-w.w / 2} y={-w.h / 2} width={w.w} height={w.h} rx="16" fill="#8f4a28" stroke="#6b3219" strokeWidth="6" />
        <rect x="48" y="-22" width="82" height="44" rx="8" fill="#6b3219" /><circle cx="68" r="9" fill="#d9a13c" />
      </g>
      <g transform={`translate(${l.mix.x} ${l.mix.y}) scale(${s})${l.stacked ? ' rotate(90)' : ''}`} fill="#0f7a6a" stroke="#b67c25" strokeWidth="9">
        {[-96, 0, 96].map((x) => <rect key={x} x={x - 44} y="-72" width="88" height="144" rx="6" />)}
      </g>
      <g transform={`translate(${l.server.x} ${l.server.y}) scale(${s})`}>
        <rect x={-r.w / 2} y={-r.h / 2} width={r.w} height={r.h} rx="8" fill="#33303a" />
        {[0, 1, 2, 3].map((i) => <g key={i} transform={`translate(-74 ${-90 + i * 46})`}><rect width="148" height="38" rx="4" fill="#d9d5cf" /><path d="M12 9v20M22 9v20M32 9v20M42 9v20M52 9v20" stroke="#1b1920" strokeWidth="5" /><circle cx="122" cy="19" r="5" fill="#0f7a6a" /></g>)}
      </g>
    </svg>
  );
}

export function Hero({ report }: { report: Loaded<Measurement> }) {
  const box = useRef<HTMLElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const room = useRef<Room | null>(null);
  const size = useBox(box);
  const text = useBox(copy);
  const [path, setPath] = useState<Path>('nym');
  const [arrived, setArrived] = useState(false);
  const [past, setPast] = useState(false);
  const [drawn, setDrawn] = useState(false);
  const latest = useRef<Path>('nym');
  const layout = useMemo(() => (size && text ? layoutFor(size.width, size.height, text.top + text.height) : null), [size, text]);
  const exit = report.status === 'ready' ? report.data.echo.mixnet : SAMPLE_EXIT;

  useEffect(() => {
    const surface = canvas.current;
    const section = box.current;
    if (!layout || !surface || !section) return;
    let live = true;
    const clean: (() => void)[] = [];
    const follow = (move: Move) => {
      const label = tag.current;
      if (!label) return;
      setPast(move.past);
      const upright = Math.abs(Math.sin(move.angle)) > 0.3;
      const [w, h] = [label.offsetWidth, label.offsetHeight];
      const gap = layout.radius * 1.8;
      const x = upright ? move.x + (layout.stacked ? gap : -w - gap) : Math.min(Math.max(move.x - w / 2, 8), layout.width - w - 8);
      const y = upright ? move.y - h / 2 : !layout.stacked && move.y < layout.mix.y - 1 ? move.y + gap : move.y - h - gap;
      label.style.transform = `translate(${x}px, ${y}px)`;
      label.style.opacity = move.inside ? '0' : '1';
    };
    void import('../scene/room').then(({ createRoom }) => {
      if (!live) return;
      const made = createRoom(surface, layout, REDUCED, follow);
      room.current = made;
      if (!made) {
        setArrived(true);
        return;
      }
      setDrawn(true);
      clean.push(onVisible(section, made.setVisible), () => { made.dispose(); });
      if (REDUCED) {
        made.settle(latest.current);
        setArrived(true);
        return;
      }
      const move = (event: PointerEvent) => { made.pointer((event.clientX / window.innerWidth) * 2 - 1, (event.clientY / window.innerHeight) * 2 - 1); };
      window.addEventListener('pointermove', move, { passive: true });
      const first = window.setTimeout(() => { made.send(latest.current, () => { setArrived(true); }); }, 700);
      clean.push(() => { window.removeEventListener('pointermove', move); window.clearTimeout(first); });
    }, () => { setArrived(true); });
    return () => {
      live = false;
      room.current = null;
      clean.forEach((stop) => { stop(); });
    };
  }, [layout]);

  const send = (next: Path) => {
    latest.current = next;
    setPath(next);
    const made = room.current;
    if (!made || REDUCED) {
      made?.settle(next);
      setArrived(true);
      return;
    }
    setArrived(false);
    made.send(next, () => { setArrived(true); });
  };

  const direct = path === 'direct';
  const seen = direct ? YOUR_IP : exit;
  const label = (at: 'wallet' | 'mix' | 'server'): CSSProperties => {
    if (!layout) return { visibility: 'hidden' };
    if (layout.stacked) return { left: 186, right: 12, top: layout[at].y, transform: 'translateY(-50%)' };
    return { left: layout[at].x, top: layout.deskTop + (layout.height < 520 ? 10 : 28), transform: 'translateX(-50%)' };
  };

  return (
    <section className={`hero ${drawn ? 'drawn' : ''}`} ref={box} aria-labelledby="hero-title">
      {layout && <Drawing l={layout} path={path} />}
      <canvas ref={canvas} aria-hidden="true" />
      <div className="hero-copy" ref={copy}>
        <h1 id="hero-title">Hide your IP from BNB&nbsp;Chain servers</h1>
        <p>Whenever a wallet checks a balance or pays, a server sees your IP address. Quietpipe is a testnet wallet that sends requests through the Nym mixnet, a network of relays, so the server sees Nym’s address</p>
        <ToggleGroup.Root type="single" className="lever" value={path} aria-label="How the request travels" onValueChange={(value) => { send(value === 'direct' || value === 'nym' ? value : path); }}>
          <ToggleGroup.Item value="direct"><WarningIcon weight="bold" aria-hidden="true" /> Without Quietpipe</ToggleGroup.Item>
          <ToggleGroup.Item value="nym"><ArrowsSplitIcon weight="bold" aria-hidden="true" /> With Quietpipe</ToggleGroup.Item>
        </ToggleGroup.Root>
      </div>
      <div className={`tag ${direct ? 'leaks' : ''}`} ref={tag} aria-hidden="true" hidden={!drawn}><small>Sender</small>{past ? exit : YOUR_IP}</div>
      <div className="stand" style={label('wallet')}><h2>Your wallet</h2><p>Your IP address</p><code>{YOUR_IP}</code></div>
      <div className={`stand ${direct ? 'skipped' : ''}`} style={label('mix')}><h2><img src={LOGOS.nym} alt="" width="26" height="26" /> Nym mixnet</h2><p>{direct ? 'Skipped' : 'Shuffles your request with other people’s and sends it on from its own address'}</p></div>
      <div className={`stand ${arrived ? (direct ? 'leaks' : 'safe') : ''}`} style={label('server')} aria-live="polite"><h2>{!layout?.stacked && <img src={LOGOS.bnb} alt="" width="26" height="26" />} BNB Chain server</h2><p>{!arrived ? 'Sees the IP address' : direct ? 'Sees your IP address' : 'Sees Nym’s IP address'}</p><code>{arrived ? seen : 'waiting'}</code></div>
      <p className="example">Your address is shown as an example. {report.status === 'ready' ? `Nym’s was recorded in our test run on ${new Date(report.data.measuredAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' })}` : 'So is Nym’s'}</p>
    </section>
  );
}
