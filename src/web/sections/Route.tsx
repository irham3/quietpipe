import { useRef, useState } from 'react';
import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { REDUCED } from '../hooks';
import { LOGOS } from '../logos';
import { PLATE_WIDTH, ROUTE } from '../scene/rig';

const STEPS = [
  { name: 'Quietpipe', ip: 'Knows it', request: 'Knows it', text: 'Quietpipe seals the request on your device. Its direct way out is capped, so nothing can skip the tube.' },
  { name: 'Entry gateway', logo: LOGOS.nym, ip: 'Sees it', request: 'Sealed', text: 'Nym’s first relay sees your IP, but not what you are asking or who for.' },
  { name: 'Mix nodes', logo: LOGOS.nym, ip: 'Hidden', request: 'Sealed', text: 'Three relays hold your request, shuffle it with other people’s and pass it on in a different order.' },
  { name: 'Exit', logo: LOGOS.nym, ip: 'Hidden', request: 'Destination', text: 'Nym’s last relay delivers the request from its own address. It can’t tell who sent it.' },
  { name: 'BNB Chain server', logo: LOGOS.bnb, ip: 'Sees Nym’s', request: 'Reads it', text: 'The server answers as usual. If any part of this route fails, Quietpipe stops and never goes direct.' },
] as const;
/** Where the capsule waits for each step, counted in stations from the middle one. */
const WAITS = [-2, -1.5, -0.5, 0.5, 1.5] as const;
const PITCH = 225.6;

export function Route() {
  const capsule = useRef<HTMLImageElement>(null);
  const [step, setStep] = useState(1);

  useGSAP(() => {
    gsap.to(capsule.current, { x: (WAITS[step] ?? 0) * PITCH, duration: REDUCED ? 0 : 1.1, ease: 'power2.inOut' });
  }, { dependencies: [step] });

  return (
    <section id="route" className="route" aria-labelledby="route-title">
      <div className="wrap top">
        <h2 id="route-title">No one on the way knows both who and what</h2>
        <p key={step} className="step-text" role="status">{STEPS[step]?.text}</p>
      </div>
      <div className="strip">
        <div className="wrap">
          <div className="ride" aria-hidden="true">
            <img className="photo" src="./scene/route.webp" alt="" width={PLATE_WIDTH} height={ROUTE.height} loading="lazy" />
            <img ref={capsule} className="own" src="./scene/route-capsule.webp" alt="" width={ROUTE.capsuleWidth} height={ROUTE.height} loading="lazy" />
            <img className="photo" src="./scene/route-front.webp" alt="" width={PLATE_WIDTH} height={ROUTE.height} loading="lazy" />
            <span className="capped">Direct way out, capped</span>
          </div>
          <div className="stops">
            {STEPS.map((s, i) => (
              <button type="button" key={s.name} aria-pressed={i === step} onClick={() => { setStep(i); }}>
                <b>{'logo' in s && <img src={s.logo} alt="" width="18" height="18" />}{s.name}</b>
                <span><em>Your IP</em>{s.ip}</span>
                <span><em>Request</em>{s.request}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
