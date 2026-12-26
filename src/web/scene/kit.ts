import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

/* The parts of the tube system. One unit is one CSS pixel, and tubes run along x. */

/** Means one thing on this site: a request routed through Nym. */
const GREEN = '#07d982';
const GRAPHITE = '#4a5358';
const PALE = '#c3cacd';

type At = [x: number, y: number, z: number];
interface Placement { along?: boolean; shadow?: boolean }

export function add(parent: THREE.Object3D, geometry: THREE.BufferGeometry, material: THREE.Material, at: At = [0, 0, 0], { along = false, shadow = true }: Placement = {}): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(...at);
  if (along) mesh.rotation.z = Math.PI / 2;
  mesh.castShadow = shadow;
  mesh.receiveShadow = shadow;
  parent.add(mesh);
  return mesh;
}

export const box = (width: number, height: number, depth: number, radius: number) =>
  new RoundedBoxGeometry(width, height, depth, 4, Math.min(radius, width / 2, height / 2, depth / 2));
const rod = (radius: number, length: number, sides = 48) => new THREE.CylinderGeometry(radius, radius, length, sides);

/** Softboxes and dark flags, so the metal has something to reflect. */
function studio(renderer: THREE.WebGLRenderer): THREE.Texture {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#8f979c');
  const panel = (at: At, width: number, height: number, color: string, power = 1) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    mesh.position.set(...at);
    mesh.lookAt(0, 0, 0);
    scene.add(mesh);
  };
  panel([0, 9, 3], 18, 3, '#ffffff', 7);
  panel([0, 5, 9], 16, 1.2, '#ffffff', 5);
  panel([-10, 2, 4], 3, 8, '#ffffff', 3);
  panel([10, 1, 5], 2, 9, '#ffffff', 3);
  panel([0, 1.2, 10], 22, 2.4, '#23292d');
  panel([0, -7, 5], 20, 5, '#2b3236');
  panel([0, -2.5, 10], 20, 1, '#dfe6ea', 2);
  const generator = new THREE.PMREMGenerator(renderer);
  const texture = generator.fromScene(scene, 0.015).texture;
  generator.dispose();
  return texture;
}

/** Fine machining lines. The seed keeps every visit identical. */
function brushed(): THREE.Texture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const pen = canvas.getContext('2d');
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  if (pen) {
    pen.fillStyle = '#808080';
    pen.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 900; i++) {
      const shade = Math.floor(90 + random() * 90);
      pen.fillStyle = `rgba(${shade},${shade},${shade},.35)`;
      pen.fillRect(0, random() * 256, 256, 1);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  return texture;
}

/** Clear acrylic: nearly invisible face on, dense at the rim, with the long reflections of two softboxes. */
function acrylic(back: boolean): THREE.ShaderMaterial {
  const highlight = `
    float h = band(.62, .045, .03) * .95 + band(.44, .008, .02) * .55 + band(-.72, .02, .05) * .5;
    h *= .86 + .14 * sin(x * .006);
    color = mix(color, vec3(1.), clamp(h, 0., 1.));
    alpha = max(alpha, h * .92);`;
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: back ? THREE.BackSide : THREE.FrontSide,
    vertexShader: `
      varying vec3 n; varying vec3 v; varying float x;
      void main() {
        n = normalize(normalMatrix * normal);
        vec4 p = modelViewMatrix * vec4(position, 1.);
        v = normalize(-p.xyz); x = position.y;
        gl_Position = projectionMatrix * p;
      }`,
    fragmentShader: `
      varying vec3 n; varying vec3 v; varying float x;
      float band(float center, float width, float soft) { return smoothstep(width + soft, width, abs(normalize(n).y - center)); }
      void main() {
        float facing = 1. - abs(dot(normalize(n), v));
        float rim = pow(facing, 2.6);
        vec3 color = mix(vec3(.80, .86, .88), vec3(.30, .38, .41), smoothstep(.55, 1., facing));
        float alpha = ${back ? '.16 + rim * .5' : '.05 + rim * .62'};
        ${back ? '' : highlight}
        gl_FragColor = vec4(color, alpha);
      }`,
  });
}

export function createMaterials() {
  const lines = brushed();
  return {
    aluminium: new THREE.MeshStandardMaterial({ color: '#d9dee1', metalness: 1, roughness: 0.42, roughnessMap: lines, bumpMap: lines, bumpScale: 0.25 }),
    steel: new THREE.MeshStandardMaterial({ color: '#aeb6bb', metalness: 1, roughness: 0.24 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2a3034', metalness: 0.7, roughness: 0.42 }),
    rubber: new THREE.MeshStandardMaterial({ color: '#1d2225', roughness: 0.85 }),
    glass: acrylic(false),
    glassBack: acrylic(true),
  };
}
export type Materials = ReturnType<typeof createMaterials>;

export type Load = 'nym' | 'direct' | 'other';

/** Pneumatic carrier: metal shell, rubber rings and a tinted window. */
export function createCapsule(radius: number, materials: Materials, load: Load) {
  const group = new THREE.Group();
  const length = radius * 3;
  const tint = new THREE.MeshStandardMaterial({ roughness: 0.32 });
  add(group, rod(radius * 0.78, length * 0.62, 40), tint, [0, 0, 0], { along: true });
  for (const side of [-1, 1]) {
    add(group, rod(radius * 0.97, radius * 0.42, 40), materials.rubber, [side * length * 0.33, 0, 0], { along: true });
    add(group, rod(radius * 0.84, radius * 0.2, 40), materials.steel, [side * length * 0.43, 0, 0], { along: true });
    const cap = add(group, new THREE.SphereGeometry(radius * 0.8, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), materials.steel, [side * length * 0.46, 0, 0]);
    cap.rotation.z = (-side * Math.PI) / 2;
    cap.scale.y = 0.5;
    add(group, new THREE.TorusGeometry(radius * 0.785, radius * 0.035, 8, 40), materials.dark, [side * 0.13 * length, 0, 0]).rotation.y = Math.PI / 2;
  }
  const paint = (next: Load) => {
    const routed = next === 'nym';
    tint.color.set({ nym: GREEN, direct: GRAPHITE, other: PALE }[next]);
    tint.emissive.set(routed ? GREEN : '#000000');
    tint.emissiveIntensity = routed ? 0.4 : 0;
    tint.metalness = routed ? 0.15 : 0.5;
    // Tone mapping would wash the accent out.
    tint.toneMapped = false;
  };
  paint(load);
  return { group, paint };
}

export function createTube(from: number, to: number, radius: number, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const geometry = new THREE.CylinderGeometry(radius, radius, to - from, 56, 1, true);
  const center: At = [(from + to) / 2, 0, 0];
  add(group, geometry, materials.glassBack, center, { along: true, shadow: false }).renderOrder = 1;
  add(group, geometry, materials.glass, center, { along: true, shadow: false }).renderOrder = 5;
  return group;
}

/** Clamp ring with its two bolts. */
export function createClamp(radius: number, materials: Materials): THREE.Group {
  const group = new THREE.Group();
  const half = 15;
  const profile: [number, number][] = [[1, -half], [8, -half], [10, 2 - half], [10, half - 2], [8, half], [1, half], [1, -half]];
  add(group, new THREE.LatheGeometry(profile.map(([out, y]) => new THREE.Vector2(radius + out, y)), 64), materials.aluminium, [0, 0, 0], { along: true });
  for (const side of [-1, 1]) {
    add(group, box(half * 1.84, 20, 24, 4), materials.aluminium, [0, side * (radius + 14), 0]);
    add(group, rod(5, 6, 6), materials.steel, [0, side * (radius + 14), 14]).rotation.x = Math.PI / 2;
  }
  return group;
}

export const SLOTS = 6;

/** The mixer: a clear barrel around a six-slot carousel. */
export function createMixer(radius: number, length: number, bore: number, materials: Materials) {
  const group = new THREE.Group();
  const carousel = new THREE.Group();
  group.add(carousel);
  for (const side of [-1, 1]) {
    add(group, rod(radius, 20, 72), materials.aluminium, [side * (length / 2 + 10), 0, 0], { along: true });
    add(group, rod(radius * 0.9, 8, 72), materials.steel, [side * (length / 2 + 23), 0, 0], { along: true });
    add(group, rod(bore + 14, 34, 56), materials.aluminium, [side * (length / 2 + 36), 0, 0], { along: true });
    for (let i = 0; i < 10; i++) {
      const angle = (i / 10) * Math.PI * 2;
      add(group, rod(4.5, 5, 6), materials.dark, [side * (length / 2 + 28), Math.cos(angle) * radius * 0.78, Math.sin(angle) * radius * 0.78], { along: true });
    }
  }
  for (const angle of [0.785, 2.356, 3.927, 5.498]) add(group, rod(4, length, 12), materials.steel, [0, Math.cos(angle) * radius * 0.96, Math.sin(angle) * radius * 0.96], { along: true });

  const orbit = radius * 0.6;
  const hole = Math.min(bore * 0.95, radius * 0.27);
  const angles = Array.from({ length: SLOTS }, (_, i) => (i / SLOTS) * Math.PI * 2);
  const disc = new THREE.Shape();
  disc.absarc(0, 0, radius * 0.92, 0, Math.PI * 2);
  for (const angle of angles) {
    const cut = new THREE.Path();
    cut.absarc(Math.cos(angle) * orbit, Math.sin(angle) * orbit, hole, 0, Math.PI * 2, true);
    disc.holes.push(cut);
  }
  const plate = new THREE.ExtrudeGeometry(disc, { depth: 9, bevelEnabled: true, bevelSize: 1, bevelThickness: 1, curveSegments: 32 });
  for (const x of [-0.33, 0.33]) add(carousel, plate, materials.aluminium, [x * length - 4, 0, 0]).rotation.y = Math.PI / 2;
  add(carousel, rod(9, length, 24), materials.steel, [0, 0, 0], { along: true });

  const barrel = new THREE.CylinderGeometry(radius * 0.97, radius * 0.97, length, 72, 1, true);
  add(group, barrel, materials.glassBack, [0, 0, 0], { along: true, shadow: false }).renderOrder = 1;
  add(group, barrel, materials.glass, [0, 0, 0], { along: true, shadow: false }).renderOrder = 6;

  const slots = angles.map((angle, i) => {
    const { group: capsule } = createCapsule(hole * 0.9, materials, 'other');
    capsule.position.set((i % 2 ? 1 : -1) * length * 0.05, Math.sin(angle) * orbit, -Math.cos(angle) * orbit);
    carousel.add(capsule);
    return capsule;
  });
  return { group, carousel, orbit, slots };
}

/** Invisible wall that only catches shadows, so the page itself is the wall. */
export function shadowWall(width: number, height: number, z: number): THREE.Mesh {
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(width, height), new THREE.ShadowMaterial({ opacity: 0.3, color: '#1d282e' }));
  wall.position.z = z;
  wall.receiveShadow = true;
  return wall;
}

/** Renderer, camera and light. Throws when WebGL is not available. */
export function createStage(canvas: HTMLCanvasElement) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.02;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;
  const scene = new THREE.Scene();
  scene.environment = studio(renderer);
  scene.environmentIntensity = 0.85;
  const camera = new THREE.PerspectiveCamera(30, 1, 10, 9000);
  const sun = new THREE.DirectionalLight('#ffffff', 2.1);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 9;
  sun.shadow.blurSamples = 20;
  sun.shadow.bias = -0.0025;
  Object.assign(sun.shadow.camera, { top: 520, bottom: -520, near: 300, far: 1700 });
  scene.add(sun, sun.target);
  return {
    scene,
    camera,
    /** Lights `span` units either side of `x`. */
    light(x: number, span: number, from: At) {
      sun.position.set(x + from[0], from[1], from[2]);
      sun.target.position.set(x, 0, 0);
      sun.shadow.camera.left = -span;
      sun.shadow.camera.right = span;
      sun.shadow.camera.updateProjectionMatrix();
    },
    resize(width: number, height: number) {
      renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
    },
    render() { renderer.render(scene, camera); },
    dispose() {
      disposeTree(scene);
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}

export function disposeTree(root: THREE.Object3D): void {
  root.traverse((node) => { if (node instanceof THREE.Mesh) (node.geometry as THREE.BufferGeometry).dispose(); });
}

export const smooth = (value: number) => {
  const v = Math.min(Math.max(value, 0), 1);
  return v * v * (3 - 2 * v);
};
