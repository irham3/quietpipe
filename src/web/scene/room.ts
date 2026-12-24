import gsap from 'gsap';
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { follow, type Layout, type Point, SIZE, type Spot } from './layout';
import { LOGOS } from '../logos';
import { addLight, brass, capsule, collar, COLORS, copper, cream, createStage, drum, emblem, enamel, glass, leak, mesh, paint, teal, wall, wood } from './parts';

export type Path = 'direct' | 'nym';

const leather = new THREE.MeshPhysicalMaterial({ color: '#8f4a28', roughness: 0.62, clearcoat: 0.18, clearcoatRoughness: 0.5 });
const leatherDark = new THREE.MeshPhysicalMaterial({ color: '#6b3219', roughness: 0.66, clearcoat: 0.15 });
const thread = new THREE.MeshStandardMaterial({ color: '#f3d9a4', roughness: 0.8 });
const bnbYellow = new THREE.MeshPhysicalMaterial({ color: '#f0b90b', roughness: 0.35, clearcoat: 0.6 });
const steel = new THREE.MeshPhysicalMaterial({ color: '#33303a', roughness: 0.42, metalness: 0.35, clearcoat: 0.4 });
const panel = new THREE.MeshPhysicalMaterial({ color: '#d9d5cf', roughness: 0.45, clearcoat: 0.3 });
const slot = new THREE.MeshStandardMaterial({ color: '#1b1920', roughness: 0.7 });

const box = (w: number, h: number, d: number, r: number, material: THREE.Material) => mesh(new RoundedBoxGeometry(w, h, d, 4, r), material);

/** A leather wallet with two cards showing and a snap strap. */
export function wallet(w: number): THREE.Group {
  const h = (w * SIZE.wallet.h) / SIZE.wallet.w;
  const made = new THREE.Group();
  const add = (part: THREE.Mesh, x: number, y: number, z: number) => { part.position.set(x, y, z); made.add(part); };
  add(box(w * 0.7, h * 0.5, w * 0.02, w * 0.01, cream), -w * 0.02, h * 0.42, -w * 0.02);
  add(box(w * 0.7, h * 0.5, w * 0.02, w * 0.01, bnbYellow), -w * 0.07, h * 0.33, w * 0.02);
  add(box(w, h, w * 0.1, w * 0.05, leatherDark), 0, 0, -w * 0.07);
  add(box(w * 0.98, h * 0.88, w * 0.12, w * 0.05, leather), 0, -h * 0.05, w * 0.06);
  const stitch = new THREE.InstancedMesh(new THREE.BoxGeometry(w * 0.026, w * 0.007, w * 0.006), thread, 78);
  const step = new THREE.Object3D();
  for (let i = 0; i < 78; i++) {
    const across = i < 48;
    const n = across ? i % 24 : (i - 48) % 15;
    const side = across ? (i < 24 ? 1 : -1) : i < 63 ? 1 : -1;
    step.position.set(across ? (n / 23 - 0.5) * w * 0.86 : side * w * 0.45, across ? -h * 0.05 + side * h * 0.375 : -h * 0.05 + (n / 14 - 0.5) * h * 0.68, w * 0.122);
    step.rotation.z = across ? 0 : Math.PI / 2;
    step.updateMatrix();
    stitch.setMatrixAt(i, step.matrix);
  }
  made.add(stitch);
  add(box(w * 0.34, h * 0.27, w * 0.05, w * 0.024, leatherDark), w * 0.36, -h * 0.04, w * 0.14);
  const snap = mesh(new THREE.CylinderGeometry(w * 0.04, w * 0.045, w * 0.03, 28), brass);
  snap.rotation.x = Math.PI / 2;
  add(snap, w * 0.27, -h * 0.04, w * 0.175);
  return made;
}

interface Server { group: THREE.Group; lamp: THREE.MeshStandardMaterial }

/** A rack server: two units with vents, drive bays and lamps, and a dark plate with the BNB Chain logo between them. */
export function server(w: number, onLogo: () => void): Server {
  const h = (w * SIZE.server.h) / SIZE.server.w;
  const group = new THREE.Group();
  const lamp = new THREE.MeshStandardMaterial({ color: '#8a8580', emissive: '#000000', roughness: 0.3 });
  const add = (part: THREE.Mesh, x: number, y: number, z: number) => { part.position.set(x, y, z); group.add(part); };
  add(box(w, h * 0.96, w * 0.5, w * 0.04, steel), 0, h * 0.02, 0);
  for (const x of [-0.36, 0.36]) add(box(w * 0.14, h * 0.05, w * 0.4, w * 0.01, slot), x * w, -h * 0.475, 0);
  add(box(w * 0.88, h * 0.428, w * 0.05, w * 0.018, slot), 0, h * 0.0205, w * 0.25);
  add(emblem(LOGOS.bnb, h * 0.32, onLogo), 0, h * 0.0205, w * 0.29);
  for (const unit of [0, 3]) {
    const y = h * (0.37 - unit * 0.233);
    add(box(w * 0.88, h * 0.195, w * 0.05, w * 0.018, panel), 0, y, w * 0.25);
    for (let i = 0; i < 7; i++) add(box(w * 0.026, h * 0.115, w * 0.02, w * 0.008, slot), w * (-0.36 + i * 0.052), y, w * 0.275);
    add(box(w * 0.22, h * 0.05, w * 0.02, w * 0.008, slot), w * 0.12, y, w * 0.275);
    for (const x of [0.3, 0.37]) {
      const light = mesh(new THREE.SphereGeometry(w * 0.021, 16, 12), lamp, false);
      add(light, x * w, y, w * 0.278);
    }
  }
  return { group, lamp };
}

export interface Move extends Spot { inside: boolean; past: boolean }

export interface Room {
  /** Sends one request. `onMove` follows it, `onArrive` runs when the server has it. */
  send: (path: Path, onArrive: () => void) => void;
  settle: (path: Path) => void;
  setVisible: (visible: boolean) => void;
  pointer: (x: number, y: number) => void;
  dispose: () => void;
}

export function createRoom(canvas: HTMLCanvasElement, l: Layout, still: boolean, onMove: (move: Move) => void): Room | null {
  const stage = createStage(canvas);
  if (!stage) return null;
  const { scene, camera } = stage;
  const s = l.scale;
  stage.resize(l.width, l.height);
  addLight(scene, l.width, l.height);
  const place = (p: Point, z = 0) => new THREE.Vector3(p.x - l.width / 2, l.height / 2 - p.y, z);
  const depth = 60 * s;
  let live = true;
  /** The ticker draws a moving scene; a still one needs a new frame when a logo arrives. */
  const redraw = () => { if (live && still) stage.render(); };

  const tiles = wall(l.width, l.height, COLORS.wall, l.stacked ? 46 : 84 * Math.max(s, 0.6));
  tiles.position.z = -depth * 1.4;
  scene.add(tiles);

  const paths: Record<Path, (t: number) => Spot> = { nym: follow(l.through, l.bend), direct: follow(l.around, l.bend) };
  /** Only the pipe in use is on the wall. */
  const pipes: Record<Path, THREE.Group> = { nym: new THREE.Group(), direct: new THREE.Group() };
  scene.add(pipes.nym, pipes.direct);
  const pipe = (path: Path, z: number, rings: readonly number[], metal: THREE.Material) => {
    const at = paths[path];
    class Curve extends THREE.Curve<THREE.Vector3> { override getPoint(t: number) { return place(at(t), z); } }
    const tube = mesh(new THREE.TubeGeometry(new Curve(), 160, l.radius, 20), glass, false);
    tube.renderOrder = 2;
    pipes[path].add(tube);
    for (const t of rings) {
      const spot = at(t);
      const ring = collar(l.radius);
      ring.material = metal;
      ring.position.copy(place(spot, z));
      ring.rotation.z = spot.angle + Math.PI / 2;
      pipes[path].add(ring);
    }
  };
  const behind = -depth * 0.55;

  const purse = wallet(SIZE.wallet.w * s);
  purse.position.copy(place(l.wallet, depth * 0.3));
  purse.rotation.y = 0.2;
  scene.add(purse);
  const rack = server(SIZE.server.w * s, redraw);
  rack.group.position.copy(place(l.server, 0));
  rack.group.rotation.y = -0.26;
  scene.add(rack.group);

  // One machine for the mixnet: three drums on a shared stand, one for each mix node.
  const mixer = new THREE.Group();
  mixer.position.copy(place(l.mix, 0));
  if (l.stacked) mixer.rotation.z = -Math.PI / 2;
  scene.add(mixer);
  const drums = [-1, 0, 1].map((i) => {
    const made = drum(68 * s, 72 * s, 12);
    made.position.set(i * 96 * s, 0, 0);
    mixer.add(made);
    return made;
  });
  for (const x of [-1, 1]) {
    const flange = mesh(new THREE.CylinderGeometry(l.radius * 1.9, l.radius * 1.9, 16 * s, 32), brass);
    flange.rotation.z = Math.PI / 2;
    flange.position.x = x * 142 * s;
    mixer.add(flange);
  }
  if (!l.stacked) {
    const stand = box(310 * s, 34 * s, 120 * s, 6 * s, enamel);
    stand.position.copy(place({ x: l.mix.x, y: l.deskTop - 17 * s }, 0));
    scene.add(stand);
    // The mixnet's sign stands behind the middle drum. A phone has no room for it, so there the logo is in the label only.
    const sign = emblem(LOGOS.nym, 62 * s, redraw);
    sign.position.copy(place({ x: l.mix.x, y: l.mix.y - 112 * s }, 0));
    const post = mesh(new THREE.CylinderGeometry(5 * s, 5 * s, 60 * s, 16), brass);
    post.position.copy(place({ x: l.mix.x, y: l.mix.y - 80 * s }, -8 * s));
    scene.add(sign, post);
  }

  // How far along the straight pipe the machine starts and ends, and where a request comes to rest.
  const length = l.stacked ? l.server.y - l.wallet.y : l.server.x - l.wallet.x;
  const middle = ((l.stacked ? l.mix.y - l.wallet.y : l.mix.x - l.wallet.x)) / length;
  const half = (150 * s) / length;
  const edge = ((l.stacked ? SIZE.wallet.h * 0.5 : SIZE.wallet.w * 0.5) * s) / length;
  const face = 1 - ((l.stacked ? SIZE.server.h * 0.5 : SIZE.server.w * 0.5) * s) / length;
  const gap = (middle + half + face) / 2;
  // Stacked, the outer pipe adds one lane at each end; stop level with the gap above the server.
  const lane = l.stacked ? l.wallet.x - (l.around[1]?.x ?? 0) : 0;
  const rest = { nym: gap, direct: l.stacked ? (lane + gap * length) / (length + 2 * lane) : s < 0.8 ? 0.92 : 0.9 };
  pipe('nym', 0, [(edge + middle - half) / 2, rest.nym + (face - rest.nym) * 0.72], brass);
  pipe('direct', behind, l.stacked ? [0.3, 0.6] : [0.24, 0.42, 0.58, 0.76], copper);

  const deskHeight = l.height - l.deskTop;
  const desk = box(l.width * 1.4, deskHeight * 2, depth * 5, 5, wood);
  desk.position.copy(place({ x: l.width / 2, y: l.deskTop + deskHeight }, 0));
  scene.add(desk);

  const mine = capsule(l.radius * 1.02, teal);
  scene.add(mine);
  const light = (path: Path | null) => {
    rack.lamp.color.set(path === null ? '#8a8580' : path === 'nym' ? '#2fd6b8' : '#ff5238');
    rack.lamp.emissive.set(path === null ? '#000000' : path === 'nym' ? '#0f9c84' : '#d42a12');
  };
  const pose = (path: Path, t: number) => {
    const spot = paths[path](t);
    mine.position.copy(place(spot, path === 'nym' ? 0 : behind));
    mine.rotation.z = spot.angle;
    onMove({ ...spot, inside: path === 'nym' && Math.abs(t - middle) < half, past: path === 'nym' && t > middle });
  };
  let run: gsap.core.Timeline | null = null;
  const begin = (path: Path) => {
    run?.kill();
    pipes.nym.visible = path === 'nym';
    pipes.direct.visible = path === 'direct';
    paint(mine, path === 'nym' ? teal : leak);
    light(null);
  };

  const aim = { x: 0, y: 0 };
  let visible = true;
  const tick = () => {
    if (!visible) return;
    camera.position.x += (aim.x * 30 - camera.position.x) * 0.05;
    camera.position.y += (-aim.y * 16 - camera.position.y) * 0.05;
    camera.lookAt(0, 0, 0);
    stage.render();
  };
  begin('nym');
  pose('nym', 0);
  if (still) stage.render();
  else gsap.ticker.add(tick);

  return {
    settle(path) {
      begin(path);
      pose(path, rest[path]);
      light(path);
      stage.render();
    },
    send(path, onArrive) {
      begin(path);
      const state = { t: 0 };
      const step = (to: number, duration: number, ease: string) => { run?.to(state, { t: to, duration, ease, onUpdate: () => { pose(path, state.t); } }); };
      run = gsap.timeline();
      if (path === 'direct') step(rest.direct, 2.1, 'power1.inOut');
      else {
        step(middle - half, 1.3, 'power1.inOut');
        drums.forEach((made, i) => {
          run?.to(made.rotation, { x: `+=${Math.PI * 1.4}`, duration: 0.7, ease: 'back.out(1.4)' }, i ? '-=0.35' : undefined);
        });
        step(rest.nym, 1.1, 'power2.out');
      }
      run.call(() => { light(path); onArrive(); });
    },
    setVisible(next) {
      visible = next;
      if (next) run?.resume();
      else run?.pause();
    },
    pointer(x, y) { aim.x = x; aim.y = y; },
    dispose() {
      live = false;
      gsap.ticker.remove(tick);
      run?.kill();
      stage.dispose();
    },
  };
}
