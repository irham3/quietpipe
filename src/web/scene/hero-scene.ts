import { Group } from 'three';
import { createCapsule, createClamp, createMaterials, createMixer, createStage, createTube, disposeTree, shadowWall, smooth } from './kit';

/** Fittings are modelled for this tube radius and scaled as one piece. */
const BASE_RADIUS = 40;
/** The slot of the carousel that the visitor's capsule takes. */
const OWN_SLOT = 3;

/** Where everything stands, in CSS pixels from the canvas's top left corner. */
export interface HeroLayout {
  width: number;
  height: number;
  axis: number;
  tubeRadius: number;
  mixerRadius: number;
  mixerLength: number;
  mixerAt: number;
  from: number;
  to: number;
  clamps: number[];
}

export interface HeroFrame {
  /** Progress of the visitor's request, 0 to 1. */
  progress: number;
  routed: boolean;
  /** 1 while Nym is in use, 0 when it is skipped. */
  mixing: number;
  turn: number;
  visible: boolean;
  /** Seconds, for other people's requests. */
  time: number;
}

export type HeroScene = ReturnType<typeof createHeroScene>;

export function createHeroScene(canvas: HTMLCanvasElement) {
  const stage = createStage(canvas);
  const materials = createMaterials();

  function build(layout: HeroLayout) {
    const { width, height, axis, tubeRadius, mixerRadius, mixerLength, mixerAt } = layout;
    const scale = tubeRadius / BASE_RADIUS;
    const world = new Group();
    const x = (value: number) => value - width / 2;
    world.add(shadowWall(width * 1.3, height * 2, -mixerRadius));
    world.add(createTube(x(-60), x(mixerAt - mixerLength / 2 - 20), tubeRadius, materials));
    world.add(createTube(x(mixerAt + mixerLength / 2 + 20), x(width + 60), tubeRadius, materials));
    for (const at of layout.clamps) {
      const clamp = createClamp(BASE_RADIUS, materials);
      clamp.position.x = x(at);
      clamp.scale.setScalar(scale);
      world.add(clamp);
    }
    const mixer = createMixer(mixerRadius / scale, mixerLength / scale, BASE_RADIUS, materials);
    mixer.group.position.x = x(mixerAt);
    const own = createCapsule(tubeRadius * 0.86, materials, 'nym');
    const others = [0, 0.35, 0.7].map((start) => ({ start, capsule: createCapsule(tubeRadius * 0.86, materials, 'other').group }));
    world.add(mixer.group, own.group, ...others.map(({ capsule }) => capsule));
    stage.scene.add(world);

    // One unit is one pixel at the wall's distance.
    const distance = 2600;
    stage.resize(width, height);
    stage.camera.fov = (2 * Math.atan(height / 2 / distance) * 180) / Math.PI;
    stage.camera.position.set(0, axis - height / 2, distance);
    stage.camera.updateProjectionMatrix();
    stage.light(0, width / 2 + 160, [-170, 330, 900]);
    return { layout, world, mixer, own, others, scale, routed: true };
  }

  let built: ReturnType<typeof build> | undefined;
  return {
    layout(next: HeroLayout) {
      if (built) {
        stage.scene.remove(built.world);
        disposeTree(built.world);
      }
      built = build(next);
    },
    /** Draws a frame and says where the visitor's capsule is. */
    draw({ progress, routed, mixing, turn, visible, time }: HeroFrame): { x: number; inside: boolean } {
      if (!built) return { x: 0, inside: false };
      const { layout, mixer, own, others, scale } = built;
      const { width, mixerAt, mixerLength, tubeRadius } = layout;
      if (built.routed !== routed) {
        own.paint(routed ? 'nym' : 'direct');
        built.routed = routed;
      }
      const start = layout.from - 150;
      const x = start + (layout.to + 70 - start) * progress;
      const depth = mixing * smooth((mixerLength / 2 + 30 - Math.abs(x - mixerAt)) / 60);
      const orbit = mixer.orbit * scale * depth;
      own.group.position.set(x - width / 2, Math.sin(turn) * orbit, Math.cos(turn) * orbit);
      own.group.scale.setScalar(visible ? 1 - 0.28 * depth : 0.001);
      own.group.rotation.x = progress * 9;
      const slot = mixer.slots[OWN_SLOT];
      if (slot) slot.visible = !(routed && visible && Math.abs(x - mixerAt) < mixerLength / 2 + 90);

      // When Nym is skipped the barrel closes down to a plain sleeve.
      const girth = scale * (0.44 + 0.56 * mixing);
      mixer.group.scale.set(scale, girth, girth);
      mixer.carousel.rotation.x = -turn;
      others.forEach(({ start: offset, capsule }, i) => {
        const at = -80 + (width + 160) * ((time * 0.085 + offset) % 1);
        capsule.visible = mixing > 0.5 && Math.abs(at - mixerAt) > mixerLength / 2 + 26 && Math.abs(at - x) > tubeRadius * 3.3;
        capsule.position.x = at - width / 2;
        capsule.rotation.x = time + i;
      });
      stage.render();
      return { x, inside: depth > 0.25 };
    },
    dispose: () => { stage.dispose(); },
  };
}
