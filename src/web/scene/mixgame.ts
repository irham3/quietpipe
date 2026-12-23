import gsap from 'gsap';
import { addLight, capsule, collar, cream, createStage, drum, glass, mesh, paint, teal, wall } from './parts';
import * as THREE from 'three';

export const GUESSES = 6;

export interface MixGame {
  gap: number;
  middle: number;
  outX: number;
  play: (onDone: () => void) => void;
  reveal: () => number;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

/** Six capsules go in, six identical ones come out in another order. */
export function createMixGame(canvas: HTMLCanvasElement, width: number, height: number, still: boolean): MixGame | null {
  const stage = createStage(canvas);
  if (!stage) return null;
  const { scene } = stage;
  stage.resize(width, height);
  addLight(scene, width, height);
  const phone = width < 700;
  const gap = phone ? 50 : 58;
  const radius = phone ? 11 : 17;
  const middle = height / 2;
  const place = (x: number, y: number, z = 0) => new THREE.Vector3(x - width / 2, height / 2 - y, z);
  const laneY = (lane: number) => middle + (lane - (GUESSES - 1) / 2) * gap;
  const back = wall(width, height, '#efc896', phone ? 48 : 72);
  back.position.z = -radius * 3;
  scene.add(back);

  for (let lane = 0; lane < GUESSES; lane++) {
    const pipe = mesh(new THREE.CylinderGeometry(radius, radius, width * 1.1, 24), glass, false);
    pipe.rotation.z = Math.PI / 2;
    pipe.position.copy(place(width / 2, laneY(lane)));
    pipe.renderOrder = 2;
    scene.add(pipe);
    for (const at of phone ? [0.27, 0.69] : [0.12, 0.31, 0.69, 0.88]) {
      const ring = collar(radius);
      ring.position.copy(place(width * at, laneY(lane)));
      scene.add(ring);
    }
  }
  const length = phone ? 86 : 240;
  const big = drum((GUESSES * gap) / 2 + 8, length, 20);
  big.position.copy(place(width / 2, middle, radius));
  scene.add(big);

  const inX = phone ? width * 0.13 : width * 0.21;
  const outX = phone ? width * 0.79 : width * 0.79;
  const capsules = Array.from({ length: GUESSES }, (_, i) => {
    const group = capsule(radius, i === 2 ? teal : cream);
    group.position.copy(place(inX, laneY(i)));
    scene.add(group);
    return group;
  });
  const MINE = 2;
  let exits = [0, 1, 2, 3, 4, 5];
  let run: gsap.core.Timeline | null = null;
  let visible = true;
  const tick = () => { if (visible) stage.render(); };
  if (still) stage.render(); else gsap.ticker.add(tick);

  const shuffle = () => {
    for (let i = exits.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [exits[i], exits[j]] = [exits[j] ?? 0, exits[i] ?? 0];
    }
  };

  return {
    gap, middle, outX,
    play(onDone) {
      run?.kill();
      exits = [0, 1, 2, 3, 4, 5];
      shuffle();
      capsules.forEach((group, i) => { paint(group, i === MINE ? teal : cream); group.position.copy(place(inX, laneY(i))); });
      const out = () => { capsules.forEach((group, i) => { paint(group, cream); group.position.copy(place(outX, laneY(exits[i] ?? 0))); }); };
      if (still) { out(); stage.render(); onDone(); return; }
      run = gsap.timeline({ onComplete: onDone });
      run.to(capsules.map((g) => g.position), { x: 0, duration: 0.9, ease: 'power2.in', stagger: 0.07 }, 0.25);
      run.to(big.rotation, { x: `+=${Math.PI * 2.5}`, duration: 1.7, ease: 'power2.inOut' }, 0.6);
      run.call(() => { capsules.forEach((group, i) => { paint(group, cream); group.position.copy(place(width / 2, laneY(exits[i] ?? 0))); }); }, [], 1.9);
      const order = [...capsules].sort(() => Math.random() - 0.5);
      run.to(order.map((g) => g.position), { x: outX - width / 2, duration: 0.8, ease: 'power3.out', stagger: 0.16 }, 1.95);
    },
    reveal() {
      const group = capsules[MINE];
      if (group) {
        paint(group, teal);
        if (!still) gsap.fromTo(group.scale, { x: 1.35, y: 1.35, z: 1.35 }, { x: 1, y: 1, z: 1, duration: 0.7, ease: 'elastic.out(1,.5)' });
        else stage.render();
      }
      return exits[MINE] ?? 0;
    },
    setVisible(next) { visible = next; },
    dispose() { gsap.ticker.remove(tick); run?.kill(); stage.dispose(); },
  };
}
