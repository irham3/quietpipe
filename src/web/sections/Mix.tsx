import { ArrowsClockwiseIcon } from '@phosphor-icons/react';
import { useEffect, useRef, useState } from 'react';
import { onVisible, REDUCED, useBox } from '../hooks';
import type { MixGame } from '../scene/mixgame';

/** Who learns the IP, the destination and the wallet address. Request bodies are TLS from the page to the server. */
const KNOWS = [
  ['Your internet provider', true, false, false],
  ['Nym entry gateway', true, false, false],
  ['Three mix nodes', false, false, false],
  ['Nym exit', false, true, false],
  ['BNB Chain server', false, true, true],
] as const;

const Cell = ({ yes }: { yes: boolean }) => <td className={yes ? 'yes' : ''}>{yes ? 'Knows' : 'No'}</td>;

type Phase = 'ready' | 'mixing' | 'guess' | 'shown';

export function Mix() {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<MixGame | null>(null);
  const size = useBox(box);
  const [spots, setSpots] = useState<{ x: number; y: number }[]>([]);
  const [flat, setFlat] = useState(false);
  const [phase, setPhase] = useState<Phase>('ready');
  const [picked, setPicked] = useState<number>();
  const [mine, setMine] = useState<number>();
  const [score, setScore] = useState({ right: 0, tries: 0 });

  useEffect(() => {
    const surface = canvas.current;
    const stage = box.current;
    if (!size || !surface || !stage) return;
    let live = true;
    let clean = () => { live = false; };
    const load = () => import('../scene/mixgame').then(({ createMixGame, GUESSES }) => {
      if (!live) return;
      const made = createMixGame(surface, size.width, size.height, REDUCED);
      if (!made) { setFlat(true); return; }
      game.current = made;
      setSpots(Array.from({ length: GUESSES }, (_, i) => ({ x: made.outX, y: made.middle + (i - (GUESSES - 1) / 2) * made.gap })));
      setPhase('ready');
      const stop = onVisible(stage, made.setVisible);
      clean = () => { live = false; stop(); made.dispose(); game.current = null; };
    }, () => { setFlat(true); });
    // The scene is built only once the reader gets close to it.
    const near = new IntersectionObserver(([entry]) => { if (entry?.isIntersecting) { near.disconnect(); void load(); } }, { rootMargin: '600px' });
    near.observe(stage);
    return () => { near.disconnect(); clean(); };
  }, [size]);

  const play = () => { setPicked(undefined); setMine(undefined); setPhase('mixing'); game.current?.play(() => { setPhase('guess'); }); };
  const guess = (i: number) => {
    const real = game.current?.reveal() ?? 0;
    setPicked(i); setMine(real); setPhase('shown');
    setScore((s) => ({ right: s.right + Number(real === i), tries: s.tries + 1 }));
  };
  const line = { ready: 'Each capsule is one person’s request. The teal one is yours. Mix them, then find it again', mixing: 'Mixing', guess: 'Which one is yours?', shown: picked === mine ? 'That is yours. A one in six guess' : 'That was someone else’s' }[phase];

  return (
    <section className="guess" id="how" aria-labelledby="guess-title">
      <div className="guess-stage" ref={box} hidden={flat}>
        <canvas ref={canvas} aria-hidden="true" />
        {(phase === 'guess' || phase === 'shown') && spots.map((spot, i) => (
          <button key={i} type="button" className={`pick ${phase === 'shown' && i === mine ? 'mine' : ''} ${phase === 'shown' && i === picked && i !== mine ? 'wrong' : ''}`} style={{ left: spot.x, top: spot.y }} disabled={phase === 'shown'} onClick={() => { guess(i); }} aria-label={`Capsule ${i + 1}`}>{i + 1}</button>
        ))}
      </div>
      <div className="guess-copy">
        <h2 id="guess-title">Why your request is hard to trace</h2>
        <p className="line" aria-live="polite">{flat ? 'Six requests go into a mix node and six identical ones come out in another order. The try-it version needs WebGL' : line}</p>
        <button type="button" className="send" onClick={play} disabled={phase === 'mixing'} hidden={flat}><ArrowsClockwiseIcon weight="bold" aria-hidden="true" /> {phase === 'ready' ? 'Mix them' : 'Mix again'}</button>
        <p className="score">{score.tries > 0 ? `You found it ${score.right} of ${score.tries} times. ` : ''}A real request passes three of these</p>
      </div>
      <div className="knows">
        <table>
          <caption>Who knows what, with Quietpipe</caption>
          <thead><tr><th scope="col">On the way</th><th scope="col">Your IP</th><th scope="col">Which server you ask</th><th scope="col">Your wallet address</th></tr></thead>
          <tbody>{KNOWS.map(([who, ip, where, address]) => <tr key={who}><th scope="row">{who}</th><Cell yes={ip} /><Cell yes={where} /><Cell yes={address} /></tr>)}</tbody>
        </table>
      </div>
    </section>
  );
}
