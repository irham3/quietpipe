import { useGSAP } from '@gsap/react';
import gsap from 'gsap';
import { useRef } from 'react';
import type { HostReport } from '../../core/leaks';

const ROW = 22;
const WIDTH = 560;
const END = 250;

/** One line per domain from "you" to the server. Red lines carried the wallet address. */
export function Fan({ hosts }: { hosts: HostReport[] }) {
  const svg = useRef<SVGSVGElement>(null);
  const height = hosts.length * ROW;
  const middle = height / 2;

  useGSAP(
    () => {
      gsap.matchMedia().add('(prefers-reduced-motion: no-preference)', () => {
        gsap.from('path', { strokeDashoffset: 1, duration: 0.6, stagger: 0.02, ease: 'power2.out' });
      });
    },
    { scope: svg, dependencies: [hosts], revertOnUpdate: true },
  );

  return (
    <>
    <ul className="fan-list">
      {hosts.map((host) => (
        <li key={host.host} className={host.gotAddress ? 'bad' : undefined}>
          {host.host}
        </li>
      ))}
    </ul>
    <svg ref={svg} className="fan" viewBox={`0 0 ${WIDTH} ${height}`} role="img" aria-label={`${hosts.length} servers on other domains; ${hosts.filter((h) => h.gotAddress).length} also received the wallet address`}>
      <text x="0" y={middle + 4}>
        you
      </text>
      {hosts.map((host, i) => {
        const y = i * ROW + ROW / 2;
        return (
          <g key={host.host} className={host.gotAddress ? 'leaked' : undefined}>
            <path pathLength="1" d={`M34 ${middle} C ${END / 2} ${middle}, ${END / 2} ${y}, ${END} ${y}`} />
            <text x={END + 10} y={y + 4}>
              {host.host.length > 40 ? `…${host.host.slice(-39)}` : host.host}
            </text>
          </g>
        );
      })}
    </svg>
    </>
  );
}
