import { type RefObject, useEffect, useEffectEvent, useRef } from 'react';
import { EXIT_IP, YOUR_IP } from '../data';
import { animateOnScreen, REDUCED } from '../hooks';
import type { HeroLayout, HeroScene } from '../scene/hero-scene';

export type HeroRoute = 'nym' | 'direct';

const TRAVEL_SECONDS = { nym: 3.4, direct: 1.9 };
const REST_SECONDS = 0.55;
/** Where a paused capsule waits: past the mixer, so its label shows the result. */
const PAUSED_AT = 0.8;

interface Props {
  route: HeroRoute;
  paused: boolean;
  /** False when the browser cannot draw the scene. */
  drawable: boolean;
  /** The request log that the tube runs across. */
  panel: RefObject<HTMLDivElement | null>;
  onArrive: (route: HeroRoute) => void;
  onFail: () => void;
}

function measure(box: HTMLElement, panel: HTMLElement): HeroLayout {
  const width = box.clientWidth;
  const height = box.clientHeight;
  const small = width < 700;
  const { left, right, width: span } = panel.getBoundingClientRect();
  return {
    width,
    height,
    axis: height / 2,
    tubeRadius: Math.min(small ? 24 : 40, height * 0.11),
    mixerRadius: Math.min(small ? 54 : 98, height * 0.3),
    mixerLength: small ? 74 : Math.min(220, height * 0.6),
    mixerAt: small ? width / 2 : left + span * 0.56,
    from: left + (small ? 52 : 90),
    to: right - (small ? 50 : 70),
    clamps: small ? [] : [left + 132, left + span * (width < 1000 ? 0.71 : 0.75)],
  };
}

/** The tube across the first screen. It only illustrates; nothing is sent. */
export function HeroStage({ route, paused, drawable, panel, onArrive, onFail }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const tag = useRef<HTMLDivElement>(null);
  const address = useRef<HTMLElement>(null);
  const current = useEffectEvent(() => ({ route, paused }));
  const arrive = useEffectEvent(onArrive);
  const fail = useEffectEvent(onFail);

  useEffect(() => {
    const stage = box.current;
    const surface = canvas.current;
    let stop: (() => void) | undefined;
    let live = true;

    const start = (scene: HeroScene, node: HTMLElement, log: HTMLElement) => {
      let layout = measure(node, log);
      let sending = current().route;
      let progress = 0;
      let rest = 0;
      let mixing = 1;
      let turn = 0;
      let time = 0;

      const advance = (seconds: number) => {
        const now = current();
        if (now.route !== sending) {
          sending = now.route;
          progress = 0;
          rest = 0;
        }
        mixing += (Number(sending === 'nym') - mixing) * (REDUCED ? 1 : 1 - Math.exp(-seconds * 7));
        if (now.paused) {
          if (progress === 0) progress = PAUSED_AT;
          return;
        }
        time += seconds;
        turn += seconds * 1.5 * mixing;
        if (rest > 0) {
          rest -= seconds;
          if (rest <= 0) progress = 0;
          return;
        }
        progress = Math.min(1, progress + seconds / TRAVEL_SECONDS[sending]);
        if (progress === 1) {
          rest = REST_SECONDS;
          arrive(sending);
        }
      };

      const label = (x: number, inside: boolean) => {
        const node = tag.current;
        if (!node || !address.current) return;
        const { width, axis, tubeRadius, mixerAt, mixerLength } = layout;
        const routed = sending === 'nym' && x > mixerAt;
        const ip = routed ? EXIT_IP : YOUR_IP;
        if (address.current.textContent !== ip) address.current.textContent = ip;
        node.dataset.routed = String(routed);
        const half = node.offsetWidth / 2;
        const left = Math.min(Math.max(x, half + 14), width - half - 14) - half;
        node.style.transform = `translate(${left}px, ${axis - tubeRadius * 1.65 - node.offsetHeight}px)`;
        const overMixer = mixing > 0.5 && Math.abs(x - mixerAt) < mixerLength / 2 + half + 26;
        node.style.opacity = rest > 0 || inside || overMixer ? '0' : '1';
      };

      const unwatch = animateOnScreen(node, {
        resize: () => {
          layout = measure(node, log);
          scene.layout(layout);
        },
        draw: (_, seconds) => {
          advance(seconds);
          const { x, inside } = scene.draw({ progress, routed: sending === 'nym', mixing, turn, visible: rest <= 0, time });
          label(x, inside);
        },
      });
      return () => {
        unwatch();
        scene.dispose();
      };
    };

    void import('../scene/hero-scene').then(({ createHeroScene }) => {
      if (live && stage && surface && panel.current) stop = start(createHeroScene(surface), stage, panel.current);
    }).catch(() => { if (live) fail(); });
    return () => {
      live = false;
      stop?.();
    };
  }, [panel]);

  return (
    <div className={`stage ${drawable ? '' : 'flat'}`} ref={box} aria-hidden="true">
      <canvas ref={canvas} />
      <div className="tag" ref={tag}>from <b ref={address}>{YOUR_IP}</b></div>
    </div>
  );
}
