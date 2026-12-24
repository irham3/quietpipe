import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

/** Shared pieces for the tube scenes. One world unit is one CSS pixel on the wall plane. */
export const COLORS = { wall: '#efb19f', oxblood: '#47101a', teal: '#0f7a6a', tealLight: '#38c4ac', cream: '#fff3df', brass: '#d9a13c', wood: '#5a2118', leak: '#e2452c' } as const;

const DISTANCE = 1500;

export interface Stage {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  resize: (width: number, height: number) => void;
  render: () => void;
  dispose: () => void;
}

export function createStage(canvas: HTMLCanvasElement): Stage | null {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    return null;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.03).texture;
  scene.environment = env;
  scene.environmentIntensity = 0.42;
  const camera = new THREE.PerspectiveCamera(30, 1, 50, 4000);
  camera.position.z = DISTANCE;
  return {
    scene,
    camera,
    resize(width, height) {
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(height / 2 / DISTANCE));
      camera.updateProjectionMatrix();
    },
    render: () => { renderer.render(scene, camera); },
    dispose() {
      scene.traverse((node) => {
        if (node instanceof THREE.Mesh) (node as THREE.Mesh).geometry.dispose();
      });
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      // A resize builds the next renderer on this same context, which must start with clean upload flags.
      const gl = renderer.getContext();
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    },
  };
}

export function addLight(scene: THREE.Scene, width: number, height: number): void {
  const sun = new THREE.DirectionalLight('#fff4e4', 1.55);
  sun.position.set(-width * 0.35, height * 0.75, 900);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.radius = 7;
  sun.shadow.bias = -0.0006;
  const reach = Math.max(width, height) * 0.75;
  Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 100, far: 2600 });
  scene.add(sun, new THREE.HemisphereLight('#fff6ee', '#d98f7c', 0.95));
}

export const brass = new THREE.MeshStandardMaterial({ color: COLORS.brass, metalness: 0.92, roughness: 0.24, envMapIntensity: 1.7 });
export const copper = new THREE.MeshStandardMaterial({ color: '#c4573a', metalness: 0.85, roughness: 0.28, envMapIntensity: 1.9 });
export const enamel = new THREE.MeshPhysicalMaterial({ color: COLORS.teal, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.35 });
export const cream = new THREE.MeshPhysicalMaterial({ color: COLORS.cream, roughness: 0.4, clearcoat: 0.7, clearcoatRoughness: 0.2 });
export const teal = new THREE.MeshPhysicalMaterial({ color: '#14a08a', roughness: 0.35, clearcoat: 0.8 });
export const leak = new THREE.MeshPhysicalMaterial({ color: COLORS.leak, roughness: 0.35, clearcoat: 0.8 });
export const felt = new THREE.MeshStandardMaterial({ color: COLORS.oxblood, roughness: 0.95 });
export const wood = new THREE.MeshPhysicalMaterial({ color: COLORS.wood, roughness: 0.7, clearcoat: 0.12, clearcoatRoughness: 0.6 });

/** Thin glass: clear face-on, bright at the rim, with one long reflection. */
export const glass = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  vertexShader: `varying vec3 vN; varying vec3 vV;
    void main(){ vec4 mv = modelViewMatrix * vec4(position,1.); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying vec3 vV;
    void main(){ vec3 n = normalize(vN); float rim = pow(1.-abs(dot(n,normalize(vV))),1.4);
      float shine = smoothstep(.93,.985,dot(n,normalize(vec3(-.5,.62,.62))));
      vec3 col = mix(vec3(1.,.97,.93), vec3(.40,.17,.16), rim*.8);
      gl_FragColor = vec4(mix(col, vec3(1.), shine), .2 + rim*.62 + shine*.8); }`,
});

export function mesh(geometry: THREE.BufferGeometry, material: THREE.Material, shadow = true): THREE.Mesh {
  const made = new THREE.Mesh(geometry, material);
  made.castShadow = shadow;
  made.receiveShadow = shadow;
  return made;
}

/** A coupling ring around a tube that runs along +x before rotation. */
export function collar(radius: number, length = radius * 0.7): THREE.Mesh {
  const ring = mesh(new THREE.CylinderGeometry(radius * 1.28, radius * 1.28, length, 28), brass);
  ring.rotation.z = Math.PI / 2;
  return ring;
}

/** The capsule: identical for everyone, only the material differs. */
export function capsule(radius: number, body: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  const shell = mesh(new THREE.CapsuleGeometry(radius * 0.72, radius * 2, 6, 20), body);
  shell.rotation.z = Math.PI / 2;
  group.add(shell);
  for (const x of [-0.95, 0.95]) {
    const ring = mesh(new THREE.CylinderGeometry(radius * 0.86, radius * 0.86, radius * 0.42, 24), felt);
    ring.rotation.z = Math.PI / 2;
    ring.position.x = x * radius;
    group.add(ring);
  }
  return group;
}

export function paint(group: THREE.Group, body: THREE.Material): void {
  const shell = group.children[0];
  if (shell instanceof THREE.Mesh) shell.material = body;
}

/** A sorting drum lying along x, ribbed so that its turning is visible. */
export function drum(radius: number, length: number, ribs = 14): THREE.Group {
  const group = new THREE.Group();
  const body = mesh(new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, length, 48), enamel);
  body.rotation.z = Math.PI / 2;
  group.add(body);
  for (let i = 0; i < ribs; i++) {
    const angle = (i / ribs) * Math.PI * 2;
    const rib = mesh(new THREE.BoxGeometry(length * 0.78, radius * 0.1, radius * 0.1), brass);
    rib.position.set(0, Math.cos(angle) * radius * 0.95, Math.sin(angle) * radius * 0.95);
    rib.rotation.x = -angle;
    group.add(rib);
  }
  for (const side of [-1, 1]) {
    const cap = mesh(new THREE.CylinderGeometry(radius * 1.08, radius * 1.08, length * 0.12, 48), brass);
    cap.rotation.z = Math.PI / 2;
    cap.position.x = (side * length) / 2;
    group.add(cap);
  }
  return group;
}

/** A logo on a flat face. Unlit, so its colours stay exact; drawn large first, because the files have small natural sizes. */
export function emblem(src: string, size: number, onReady: () => void): THREE.Mesh {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 8;
  const image = new Image();
  image.onload = () => {
    canvas.getContext('2d')?.drawImage(image, 0, 0, 512, 512);
    map.needsUpdate = true;
    onReady();
  };
  image.src = src;
  return mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true, toneMapped: false }), false);
}

/** Glazed square tiles, each a slightly different firing of the same colour. */
export function tileTexture(base: string, size: number): THREE.CanvasTexture {
  const cells = 8;
  const cell = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = cells * cell;
  const context = canvas.getContext('2d');
  if (context) {
    const color = new THREE.Color();
    let seed = 7;
    const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        color.set(base).offsetHSL(random() * 0.012 - 0.006, 0, random() * 0.034 - 0.017);
        context.fillStyle = `#${color.getHexString()}`;
        context.fillRect(x * cell, y * cell, cell, cell);
        const sheen = context.createLinearGradient(x * cell, y * cell, (x + 1) * cell, (y + 1) * cell);
        sheen.addColorStop(0, 'rgba(255,255,255,.16)');
        sheen.addColorStop(0.4, 'rgba(255,255,255,0)');
        sheen.addColorStop(1, 'rgba(120,30,20,.06)');
        context.fillStyle = sheen;
        context.fillRect(x * cell, y * cell, cell, cell);
      }
    }
    context.strokeStyle = 'rgba(140,58,44,.13)';
    context.lineWidth = 4;
    for (let i = 0; i <= cells; i++) {
      context.strokeRect(-9, i * cell, cells * cell + 18, 0.01);
      context.strokeRect(i * cell, -9, 0.01, cells * cell + 18);
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.anisotropy = 8;
  texture.userData = { span: size * cells };
  return texture;
}

export function wall(width: number, height: number, base: string, tile: number): THREE.Mesh {
  const map = tileTexture(base, tile);
  const span = tile * 8;
  const w = width * 1.4;
  const h = height * 1.4;
  map.repeat.set(w / span, h / span);
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, roughness: 0.5, envMapIntensity: 0.2 }));
  plane.receiveShadow = true;
  return plane;
}
