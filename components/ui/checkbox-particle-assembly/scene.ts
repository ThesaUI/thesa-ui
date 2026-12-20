import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface AssemblyInput {
  state: string;
  hover: boolean;
  disabled: boolean;
}

export interface AssemblyView {
  apply(input: AssemblyInput): void;
  /** Half the host box width, in CSS pixels. */
  shape(half: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const COUNT = 24;
const BLEED_SAFE = 14.5; // Strictly inside 18px bleed (fades out before 16px) so zero shards clip.

const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
const noise = (i: number, salt: number): number => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** Perimeter point on a rounded-feeling square frame of half-size h, u in 0..1. */
function perimeter(u: number, h: number): [number, number, number] {
  const side = Math.floor(u * 4) % 4;
  const k = ((u * 4) % 1) * 2 - 1;
  if (side === 0) return [k * h, h, 0];
  if (side === 1) return [h, -k * h, -Math.PI / 2];
  if (side === 2) return [-k * h, -h, Math.PI];
  return [-h, k * h, Math.PI / 2];
}

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

const PRISM_GLINT = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform float uHalf, uChecked, uMixed, uBurst, uDim, uTone;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float r = max(2.0, uHalf * 0.54);
    float d = roundBox(vPx, vec2(uHalf), r);

    // Subtle luminous prism glint hugging the outer rim when assembled (checked/mixed).
    float rimGlow = exp(-abs(d - 1.2) / 2.6) * (uChecked * 0.24 + uMixed * 0.16);

    // Quick magnetic shockwave ring during transition, strictly fading before 14px bleed.
    float waveDist = mix(12.5, 0.5, uBurst);
    float waveRing = exp(-pow((d - waveDist) / 1.8, 2.0)) * sin(uBurst * 3.14159) * 0.32;

    // Fade strictly to 0 before 15px outside the box so zero clipping occurs.
    float bleedFade = 1.0 - smoothstep(10.0, 15.0, max(d, 0.0));

    // Crisp diagonal prism sheen strictly inside the checked box.
    float inside = 1.0 - smoothstep(-0.6, 0.4, d);
    vec2 uv = vPx / max(uHalf, 1.0);
    float diag = exp(-pow((uv.x + uv.y - 0.35) * 1.5, 2.0)) * 0.12 * uChecked * inside;

    float alpha = clamp((rimGlow + waveRing) * bleedFade + diag, 0.0, 0.42) * uDim * uTone;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

/**
 * 3D Kinetic Shard Burst & Magnetic Assembly on the shared stage.
 * Real Three.js InstancedMesh faceted crystal shards swirl inward on check and burst cleanly on uncheck.
 */
export function createAssemblyView(
  canvas: HTMLCanvasElement,
  timing: { reveal: number },
  onStatus: (status: StageStatus) => void,
): AssemblyView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -200, 200);
  camera.position.z = 80;

  // Crisp studio lighting so every 3D crystal shard facet catches specular highlights.
  scene.add(new THREE.AmbientLight(undefined, 1.75));
  const key = new THREE.DirectionalLight(undefined, 2.4);
  key.position.set(-1.2, 1.6, 1.5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(undefined, 1.1);
  rim.position.set(1.4, -1.0, 0.8);
  scene.add(rim);

  // Subtle prism glint plane behind the 3D shards.
  const glintUniforms = {
    uHalf: { value: 11 },
    uChecked: { value: 0 },
    uMixed: { value: 0 },
    uBurst: { value: 1 },
    uDim: { value: 1 },
    uTone: { value: 1 },
    uColor: { value: new THREE.Vector3() },
  };
  const glintPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: PRISM_GLINT,
      uniforms: glintUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  glintPlane.position.z = -10;
  scene.add(glintPlane);

  // Real 3D faceted crystal shard geometry (elongated diamond octahedron).
  const crystal = new THREE.OctahedronGeometry(1, 0);
  crystal.scale(0.68, 1.25, 0.58);
  const material = new THREE.MeshStandardMaterial({
    roughness: 0.24,
    metalness: 0.32,
    flatShading: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  const mesh = new THREE.InstancedMesh(crystal, material, COUNT);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let input: AssemblyInput = { state: "unchecked", hover: false, disabled: false };
  let started = false;
  let half = 11;
  let progress = 1;
  let tone = 1;

  // Per-shard state: x, y, z, rx, ry, rz, scale
  const STRIDE = 7;
  const from = new Float32Array(COUNT * STRIDE);
  const now = new Float32Array(COUNT * STRIDE);
  const dummy = new THREE.Object3D();

  const target = (i: number): [number, number, number, number, number, number, number] => {
    const a = noise(i, 1);
    const b = noise(i, 2);
    const baseSize = 1.45 + b * 1.15;

    if (input.state === "checked") {
      // Crisp settled prism halo hugging just outside the checkbox box (3.2px..6.2px).
      const accent = i % 3 === 0;
      const dist = half + (accent ? 5.6 + a * 1.4 : 3.2 + a * 1.2);
      const [x, y, ang] = perimeter((i + 0.5) / COUNT, dist);
      return [x, y, 4 + a * 8, 0.35 + a * 0.6, 0.25 + b * 0.7, ang + (noise(i, 3) - 0.5) * 0.45, accent ? baseSize * 0.8 : baseSize];
    }

    if (input.state === "indeterminate") {
      // Balanced horizontal crystalline bars on left and right sides.
      const side = i % 2 ? 1 : -1;
      const slot = Math.floor(i / 2);
      const shown = slot < (side > 0 ? 2 : 3);
      const x = side * (half + 4.2 + Math.min(slot, 2) * 3.8);
      return [x, (slot % 2 === 0 ? 0.6 : -0.6), 4, 0.3, 0.4, (side * -Math.PI) / 2, shown ? 2.2 - slot * 0.38 : 0];
    }

    // Unchecked: burst outward cleanly and fade to 0 strictly inside BLEED_SAFE (14.5px).
    const angle = (i / COUNT) * Math.PI * 2 + a * 0.85;
    const radius = half + (input.hover && !input.disabled ? 4.8 + a * 4.5 : 10.0 + a * (BLEED_SAFE - 10.5));
    const visible = input.hover && !input.disabled && i % 3 === 0;
    return [
      Math.cos(angle) * radius,
      Math.sin(angle) * radius,
      -2 + a * 6,
      angle * 1.4,
      angle * 1.1,
      angle * 2.0,
      visible ? baseSize * 0.68 : 0,
    ];
  };

  const place = (): void => {
    for (let i = 0; i < COUNT; i++) {
      const goal = target(i);
      const delay = noise(i, 4) * 0.24;
      const t = easeOutCubic(Math.min(1, Math.max(0, (progress - delay) / (1 - delay))));
      const base = i * STRIDE;
      for (let k = 0; k < STRIDE; k++) {
        now[base + k] = from[base + k]! + (goal[k]! - from[base + k]!) * t;
      }

      // Magnetic orbital swirl arc in flight (zero at both endpoints).
      const arc = Math.sin(Math.PI * t);
      const swirl = arc * 3.6;
      const angle = (i / COUNT) * Math.PI * 2;
      let px = now[base]! - Math.sin(angle) * swirl;
      let py = now[base + 1]! + Math.cos(angle) * swirl;

      // Hard safety clamp strictly inside 15.5px from box edge so zero shards ever clip the 18px canvas.
      const maxExtent = half + BLEED_SAFE;
      const dist = Math.hypot(px, py);
      let clipFade = 1;
      if (dist > maxExtent) {
        const s = maxExtent / dist;
        px *= s;
        py *= s;
        clipFade = 0;
      } else if (dist > maxExtent - 2.5) {
        clipFade = Math.max(0, (maxExtent - dist) / 2.5);
      }

      dummy.position.set(px, py, now[base + 2]! + arc * 6);
      dummy.rotation.set(now[base + 3]! + arc * 2.2, now[base + 4]! + arc * 2.8, now[base + 5]! + arc * 1.6);

      const inFlight = goal[6]! === 0 && from[base + 6]! === 0 ? 0 : arc * 1.05;
      const scale = Math.max(0.0001, (now[base + 6]! + inFlight) * clipFade);
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = (input.disabled ? 0.3 : 0.92) * tone;

    glintUniforms.uHalf.value = half;
    glintUniforms.uChecked.value = input.state === "checked" ? progress : input.state === "unchecked" ? 1 - progress : 0;
    glintUniforms.uMixed.value = input.state === "indeterminate" ? progress : 0;
    glintUniforms.uBurst.value = progress;
    glintUniforms.uDim.value = input.disabled ? 0.32 : 1;
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    progress = Math.min(1, progress + dt / (timing.reveal * 1.25));
    place();
    return progress < 1;
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      glintPlane.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
    },
    onStatus,
  });

  return {
    apply(next) {
      const moved = next.state !== input.state || next.hover !== input.hover;
      input = next;
      if (!started) {
        started = true;
        for (let i = 0; i < COUNT; i++) {
          const g = target(i);
          from.set(g, i * STRIDE);
          now.set(g, i * STRIDE);
        }
        progress = 1;
      } else if (moved) {
        from.set(now);
        progress = 0;
      }
      view.invalidate();
    },
    shape(nextHalf) {
      if (nextHalf > 0) half = nextHalf;
      view.invalidate();
    },
    color(rgb) {
      const r = rgb[0] ?? 0;
      const g = rgb[1] ?? 0;
      const b = rgb[2] ?? 0;
      material.color.setRGB(r, g, b, THREE.SRGBColorSpace);
      glintUniforms.uColor.value.set(r, g, b);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      tone = luma < 0.45 ? 0.8 : 1;
      glintUniforms.uTone.value = luma < 0.45 ? 0.7 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      mesh.dispose();
      disposeObject3D(scene);
    },
  };
}
