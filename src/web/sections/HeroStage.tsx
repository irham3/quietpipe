import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useEffect, useRef } from 'react';
import { REDUCED } from '../hooks';
import { HERO, PLATE_WIDTH } from '../scene/rig';

const ROUTES = ['nym', 'direct'] as const;
export type HeroRoute = (typeof ROUTES)[number];

const FRAMES = Array.from({ length: HERO.frames }, (_, i) => `./scene/turn/${String(i).padStart(2, '0')}.webp`);

/** Fetches the turning mixer once the page itself has loaded. */
async function loadFrames(): Promise<ImageBitmap[]> {
  return Promise.all(FRAMES.map(async (path) => createImageBitmap(await (await fetch(path)).blob())));
}

/**
 * The tube behind the log. Everything stands still until `trip` changes; then
 * one capsule travels to the server and stays there.
 */
export function HeroStage({ route, trip }: { route: HeroRoute; trip: number }) {
  const box = useRef<HTMLDivElement>(null);
  const capsule = useRef<HTMLImageElement>(null);
  const turning = useRef<HTMLCanvasElement>(null);
  const frames = useRef<ImageBitmap[]>([]);

  useEffect(() => {
    if (REDUCED) return;
    let live = true;
    void loadFrames().then((loaded) => { if (live) frames.current = loaded; }, () => { /* The capsule then passes a still mixer. */ });
    return () => { live = false; };
  }, []);

  useGSAP(() => {
    const stage = box.current;
    const own = capsule.current;
    const pen = turning.current?.getContext('2d');
    if (!stage || !own || !pen) return;
    // Distances from the mixer, in pixels of the full-size picture.
    const style = getComputedStyle(stage);
    const start = parseFloat(style.getPropertyValue('--from'));
    const end = parseFloat(style.getPropertyValue('--to'));
    const nym = route === 'nym';
    const at = { x: end };
    const { reach } = HERO;

    const place = () => {
      own.style.transform = `translateX(${at.x}px)`;
      // Inside the mixer the turning picture shows the capsule instead, at the same place.
      const nose = HERO.capsuleWidth / 2;
      const hiddenRight = Math.max(0, at.x + nose + HERO.window);
      const hiddenLeft = Math.max(0, HERO.window - at.x + nose);
      own.style.clipPath = nym ? (at.x < 0 ? `inset(0 ${hiddenRight}px 0 0)` : `inset(0 0 0 ${hiddenLeft}px)`) : 'none';
      const { width, height } = pen.canvas;
      const image = frames.current[Math.round(((at.x + reach) / (2 * reach)) * (HERO.frames - 1))];
      if (nym && image && Math.abs(at.x) < reach) pen.drawImage(image, 0, 0, width, height);
      else pen.clearRect(0, 0, width, height);
    };
    place();
    if (REDUCED) return;

    const line = gsap.timeline({ onUpdate: place });
    if (!nym) {
      line.fromTo(at, { x: start }, { x: end, duration: 1.5, ease: 'power2.inOut' });
      return;
    }
    // It arrives fast, slows to the mixer's pace, and leaves at that pace.
    const pace = (2 * reach) / 1.4;
    const arrive = 0.95;
    const slowing = 1 - (pace * arrive) / (-reach - start);
    line.fromTo(at, { x: start }, { x: -reach, duration: arrive, ease: (p: number) => p * (1 + slowing * (1 - p)) });
    line.to(at, { x: reach, duration: 1.4, ease: 'none' });
    line.to(at, { x: end, duration: (2 * (end - reach)) / pace, ease: 'power1.out' });
  }, { dependencies: [route, trip], scope: box });

  return (
    <div className="stage" ref={box} aria-hidden="true">
      {ROUTES.map((kind) => (
        <img key={kind} className="photo" data-shown={kind === route} src={`./scene/${kind}.webp`} alt="" width={PLATE_WIDTH} height={HERO.height} fetchPriority={kind === 'nym' ? 'high' : 'low'} />
      ))}
      <canvas ref={turning} width={HERO.frameWidth * 2} height={HERO.height * 2} hidden={route === 'direct'} />
      <img ref={capsule} className="own" src={`./scene/capsule-${route}.webp`} alt="" width={HERO.capsuleWidth} height={HERO.height} />
      {ROUTES.map((kind) => (
        <img key={kind} className="photo" data-shown={kind === route} src={`./scene/${kind}-front.webp`} alt="" width={PLATE_WIDTH} height={HERO.height} />
      ))}
    </div>
  );
}
