import { useGSAP } from '@gsap/react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { useEffect, useRef, useState } from 'react';
import { animateOnScreen, REDUCED } from '../hooks';
import { LOGOS, MARK } from '../logos';
import type { RouteScene } from '../scene/route-scene';

const STEPS = [
  { name: 'Quietpipe', ip: 'Knows it', request: 'Knows it', text: 'Quietpipe seals the request on your device. The direct way out is capped, so nothing can skip the tube' },
  { name: 'Entry gateway', logo: LOGOS.nym, ip: 'Sees it', request: 'Sealed', text: 'Nym’s first relay sees your IP, but not what you are asking or who for' },
  { name: 'Mix nodes', logo: LOGOS.nym, ip: 'Hidden', request: 'Sealed', text: 'Three relays hold your request, shuffle it with other people’s and pass it on in a different order' },
  { name: 'Exit', logo: LOGOS.nym, ip: 'Hidden', request: 'Destination', text: 'Nym’s last relay delivers the request from its own address. It can’t tell who sent it' },
  { name: 'BNB Chain server', logo: LOGOS.bnb, ip: 'Sees Nym’s', request: 'Reads it', text: 'The server answers as usual. If any part of this route fails, Quietpipe stops and never goes direct' },
] as const;
const LAST = STEPS.length - 1;

/** Each step holds for a moment, so that its text can be read. */
function hold(value: number): number {
  const step = Math.min(Math.floor(value), LAST - 1);
  return step + Math.min(Math.max((value - step - 0.22) / 0.56, 0), 1);
}

/** The capped outlet on the station, which carries a label. */
const OUTLET = { x: -70, y: 232 };

export function Route() {
  const pinned = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const ride = useRef<HTMLDivElement>(null);
  const cap = useRef<HTMLDivElement>(null);
  const progress = useRef(0);
  const trigger = useRef<ReturnType<typeof ScrollTrigger.create>>(undefined);
  const [step, setStep] = useState(0);
  const [drawable, setDrawable] = useState(true);

  useGSAP(() => {
    trigger.current = ScrollTrigger.create({
      trigger: pinned.current,
      start: 'top top',
      end: '+=2600',
      pin: true,
      onUpdate: (self) => {
        const at = hold(self.progress * LAST);
        progress.current = REDUCED ? Math.round(at) : at;
        setStep(Math.round(at));
      },
    });
  }, { scope: pinned });

  useEffect(() => {
    const surface = canvas.current;
    const box = ride.current;
    let stop: (() => void) | undefined;
    let live = true;

    const start = (scene: RouteScene, node: HTMLElement) => {
      let shown = progress.current;
      const unwatch = animateOnScreen(node, {
        resize: () => { scene.resize(node.clientWidth, node.clientHeight); },
        draw: (now, seconds) => {
          // Eases towards the scroll position, so wheel steps do not show.
          shown += (progress.current - shown) * (REDUCED ? 1 : 1 - Math.exp(-seconds * 9));
          scene.draw(shown, REDUCED ? 0 : now / 1000);
          if (!cap.current) return;
          const { x, y } = scene.project(OUTLET.x, OUTLET.y, node.clientWidth);
          cap.current.style.transform = `translate(${x + 70}px, ${y - 14}px)`;
          cap.current.style.opacity = String(Math.max(0, 1 - shown * 2.5));
        },
      });
      return () => {
        unwatch();
        scene.dispose();
      };
    };

    void import('../scene/route-scene').then(({ createRouteScene }) => {
      if (live && surface && box) stop = start(createRouteScene(surface, { mark: MARK, server: LOGOS.bnb }), box);
    }).catch(() => { if (live) setDrawable(false); });
    return () => {
      live = false;
      stop?.();
    };
  }, []);

  const go = (to: number) => {
    const pin = trigger.current;
    if (pin) window.scrollTo({ top: pin.start + ((pin.end - pin.start) * to) / LAST, behavior: REDUCED ? 'auto' : 'smooth' });
  };

  return (
    <section id="route" aria-labelledby="route-title">
      <div className="route" ref={pinned}>
        <div className="wrap top">
          <h2 id="route-title">No one on the way knows both who and what</h2>
          <p key={step} className="step-text">{STEPS[step]?.text}</p>
        </div>
        <div className={`ride ${drawable ? '' : 'flat'}`} ref={ride} aria-hidden="true">
          <canvas ref={canvas} />
          <div className="capped" ref={cap}>Direct way out, capped</div>
        </div>
        <div className="wrap stops">
          {STEPS.map((s, i) => (
            <button type="button" key={s.name} aria-current={i === step ? 'step' : undefined} onClick={() => { go(i); }}>
              <b>{'logo' in s && <img src={s.logo} alt="" width="18" height="18" />}{s.name}</b>
              <span><em>Your IP</em>{s.ip}</span>
              <span><em>Request</em>{s.request}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
