import { CanvasTexture, CircleGeometry, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace, TextureLoader, TorusGeometry, Vector3 } from 'three';
import { add, box, createCapsule, createClamp, createMaterials, createMixer, createStage, createTube, type Materials, shadowWall, SLOTS, smooth } from './kit';

const RADIUS = 46;
const GATEWAYS = [1050, 2850] as const;
const MIXERS = [1620, 1950, 2280] as const;
const SLOT = (Math.PI * 2) / SLOTS;
/** Where the capsule stops for each step, and how far the camera stands from it. */
const STOPS = [{ x: 130, zoom: 1080 }, { x: 1050, zoom: 1000 }, { x: 1950, zoom: 1330 }, { x: 2850, zoom: 1000 }, { x: 3560, zoom: 1150 }] as const;

/** Quietpipe itself: the sending station. Its direct outlet is capped. */
function createStation(materials: Materials, mark: string): Group {
  const station = new Group();
  add(station, box(230, 250, 170, 18), materials.aluminium, [-70, 0, 0]);
  add(station, box(196, 214, 10, 12), materials.dark, [-70, 0, 84]);
  add(station, box(184, 202, 10, 10), new MeshStandardMaterial({ color: '#eef1f2', roughness: 0.5 }), [-70, 0, 88]);
  add(station, new CylinderGeometry(RADIUS + 18, RADIUS + 18, 26, 64), materials.steel, [56, 0, 0], { along: true });
  add(station, new CylinderGeometry(36, 36, 74, 48), materials.steel, [-70, 160, 0]);
  add(station, new CylinderGeometry(50, 50, 34, 8), materials.dark, [-70, 208, 0]);
  add(station, new CylinderGeometry(24, 24, 20, 6), materials.steel, [-70, 232, 0]);

  const face = document.createElement('canvas');
  face.width = 368;
  face.height = 404;
  const print = new CanvasTexture(face);
  print.colorSpace = SRGBColorSpace;
  print.anisotropy = 8;
  const label = new Mesh(new PlaneGeometry(184, 202), new MeshStandardMaterial({ map: print, transparent: true, roughness: 0.6 }));
  label.position.set(-70, 0, 94);
  station.add(label);
  const logo = new Image();
  logo.onload = () => {
    const font = "600 54px 'Instrument Sans Variable'";
    void document.fonts.load(font).then(() => {
      const pen = face.getContext('2d');
      if (!pen) return;
      pen.drawImage(logo, 104, 78, 160, 160);
      pen.fillStyle = '#14191c';
      pen.font = font;
      pen.textAlign = 'center';
      pen.fillText('Quietpipe', 184, 322);
      print.needsUpdate = true;
    });
  };
  logo.src = mark;
  return station;
}

/** A machined block with a sight glass, for the entry gateway and the exit. */
function createGateway(materials: Materials): Group {
  const gateway = new Group();
  add(gateway, box(200, 210, 170, 14), materials.aluminium, [0, 0, -10]);
  for (const side of [-1, 1]) {
    add(gateway, new CylinderGeometry(RADIUS + 16, RADIUS + 16, 30, 64), materials.steel, [side * 108, 0, 0], { along: true });
    for (const y of [-86, 86]) add(gateway, new CylinderGeometry(7, 7, 8, 6), materials.dark, [side * 82, y, 76]).rotation.x = Math.PI / 2;
  }
  add(gateway, new TorusGeometry(54, 9, 20, 64), materials.steel, [0, 0, 78]);
  add(gateway, new CircleGeometry(52, 48), materials.dark, [0, 0, 77]);
  return gateway;
}

/** The BNB Chain server: two drive sleds around its logo plate. */
function createServer(materials: Materials, logo: string): Group {
  const server = new Group();
  add(server, box(300, 340, 210, 10), materials.dark);
  add(server, new CylinderGeometry(RADIUS + 16, RADIUS + 16, 26, 64), materials.steel, [-160, 0, 0], { along: true });
  for (const y of [-120, 120]) {
    add(server, box(272, 82, 14, 5), materials.aluminium, [0, y, 104]);
    for (let i = 0; i < 13; i++) add(server, box(7, 46, 6, 2), materials.dark, [i * 12 - 108, y, 111]);
    add(server, box(60, 20, 8, 3), materials.rubber, [92, y, 110]);
  }
  add(server, box(272, 146, 14, 6), materials.dark, [0, 0, 104]);
  new TextureLoader().load(logo, (texture) => {
    texture.colorSpace = SRGBColorSpace;
    texture.anisotropy = 8;
    const plate = new Mesh(new PlaneGeometry(100, 100), new MeshBasicMaterial({ map: texture, transparent: true, toneMapped: false }));
    plate.position.z = 113;
    server.add(plate);
  });
  return server;
}

export type RouteScene = ReturnType<typeof createRouteScene>;

/** One long tube. `progress` runs from 0 to 4: Quietpipe, entry gateway, mix nodes, exit, server. */
export function createRouteScene(canvas: HTMLCanvasElement, images: { mark: string; server: string }) {
  const stage = createStage(canvas);
  const materials = createMaterials();
  const { scene, camera } = stage;
  const place = (group: Group, x: number) => {
    group.position.x = x;
    scene.add(group);
    return group;
  };
  scene.add(shadowWall(7000, 1800, -135));
  const joints = [-70, GATEWAYS[0], ...MIXERS, GATEWAYS[1], 3750];
  joints.slice(1).forEach((to, i) => { scene.add(createTube(joints[i] ?? to, to, RADIUS, materials)); });
  for (const x of [260, 520, 800, 1300, 2540, 3100, 3420]) place(createClamp(RADIUS, materials), x);
  scene.add(createStation(materials, images.mark));
  for (const x of GATEWAYS) place(createGateway(materials), x);
  place(createServer(materials, images.server), 3860);
  const mixers = MIXERS.map((x, i) => {
    const mixer = createMixer(108, 150, RADIUS * 0.8, materials);
    place(mixer.group, x);
    return { ...mixer, x, way: i % 2 ? 1 : -1, first: i * 9 + 1 };
  });
  const own = createCapsule(RADIUS * 0.86, materials, 'nym').group;
  scene.add(own);
  const others = Array.from({ length: 7 }, () => place(createCapsule(RADIUS * 0.86, materials, 'other').group, 0));
  const windows = GATEWAYS.map((at) => {
    const capsule = place(createCapsule(26, materials, 'nym').group, at);
    capsule.position.z = 86;
    return { at, capsule };
  });
  camera.fov = 26;
  let height = 1;
  let reach = 1;

  function moveOwn(x: number, progress: number, time: number) {
    const turn = progress * 5 + Math.sin(time * 0.6) * 0.3;
    let angle = 0;
    let depth = 0;
    for (const mixer of mixers) {
      const rotation = turn * mixer.way;
      mixer.carousel.rotation.x = rotation;
      // The capsule takes a real slot: the one that faces the visitor as it passes.
      const facing = (progress > 1.5 && progress < 2.5 ? 10 : mixer.first) * mixer.way;
      const slot = Math.round((Math.PI - 0.5 - facing) / SLOT);
      const away = Math.abs(x - mixer.x);
      if (away < 110) angle = rotation + slot * SLOT;
      depth = Math.max(depth, smooth((104 - away) / 50));
      mixer.slots.forEach((capsule, i) => { capsule.visible = away >= 150 || i !== ((slot % SLOTS) + SLOTS) % SLOTS; });
    }
    const orbit = (mixers[0]?.orbit ?? 0) * depth;
    own.position.set(x, Math.sin(angle) * orbit, -Math.cos(angle) * orbit);
    own.scale.setScalar(1 - 0.4 * depth);
    own.rotation.x = progress * 14;
  }

  return {
    resize(width: number, nextHeight: number) {
      stage.resize(width, nextHeight);
      height = nextHeight;
      // Narrow screens step back so that a whole station fits.
      reach = width / nextHeight > 1.6 ? 1 : Math.min(1, Math.max(0.62, width / 1100));
    },
    /** Screen position of a point on the wall plane. */
    project(x: number, y: number, width: number): { x: number; y: number } {
      const point = new Vector3(x, y, 60).project(camera);
      return { x: ((point.x + 1) / 2) * width, y: ((1 - point.y) / 2) * height };
    },
    draw(progress: number, time: number) {
      const step = Math.min(Math.floor(progress), STOPS.length - 2);
      const from = STOPS[step] ?? STOPS[0];
      const to = STOPS[step + 1] ?? from;
      const between = smooth(progress - step);
      const x = from.x + (to.x - from.x) * between;
      const look = x + 170 * smooth(progress - 3);
      camera.position.set(look + 260 - progress * 130, 230, (from.zoom + (to.zoom - from.zoom) * between) / reach);
      camera.lookAt(look, 26, 0);
      camera.updateProjectionMatrix();
      stage.light(look, 1500, [-260, 420, 820]);

      moveOwn(x, progress, time);
      own.visible = GATEWAYS.every((at) => Math.abs(x - at) >= 96);
      for (const { at, capsule } of windows) {
        capsule.visible = Math.abs(x - at) < 96;
        capsule.position.x = at + (x - at) * 0.3;
      }
      others.forEach((capsule, i) => {
        const at = 1200 + ((time * 60 + i * 230) % 1500);
        capsule.position.x = at;
        capsule.visible = MIXERS.every((mixer) => Math.abs(at - mixer) >= 118) && Math.abs(at - x) > 170;
      });
      stage.render();
    },
    dispose: () => { stage.dispose(); },
  };
}
