import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface ApertureView {
  /** Current host state. The source of truth for the resting look. */
  apply(open: boolean, active: boolean): void;
  /** CSS pixels: how far the canvas extends past the section, and its corner radius. */
  shape(bleed: number, radius: number): void;
  colors(ink: readonly number[]): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

const SURFACE = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uHalf;
  uniform float uRadius, uOpen, uStrength, uBleed;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float line(float d, float at, float w) {
    return 1.0 - smoothstep(w * 0.5, w * 0.5 + 0.9, abs(d - at));
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float outside = smoothstep(-0.5, 0.8, d);

    // Distance along the perimeter in px (approximate at corners), so blades keep one width.
    vec2 over = abs(vPx) - uHalf;
    float along = over.y > over.x ? vPx.x * sign(vPx.y) : uHalf.x + uHalf.y - vPx.y * sign(vPx.x);

    // The aperture parts from the top and bottom centre outward as it opens.
    float reach = abs(vPx.x) / (uHalf.x + uBleed);
    float turn = (1.0 - uOpen) * 40.0;

    // Slanted shutter blades in a band around the edge; each shades like an overlapping leaf.
    float cell = fract((along + d * 2.2 + turn) / 30.0);
    float blade = smoothstep(0.0, 0.04, cell) * (1.0 - smoothstep(0.62, 0.68, cell)) * (1.0 - cell * 1.15);
    float band = smoothstep(2.0, 3.0, d) * (1.0 - smoothstep(2.0 + 5.0 * uOpen, 3.0 + 5.0 * uOpen, d));
    float leaves = max(blade, 0.0) * band * 0.38;

    // Stepped boundary layers give the depth.
    float inner = line(d, 1.0 + 2.0 * uOpen, 1.2) * 0.8;
    float gapA = smoothstep(0.0, 0.08, fract((along - turn * 3.0) / 190.0) - 0.12);
    float mid = line(d, 1.0 + 8.0 * uOpen, 1.0) * 0.6 * gapA;
    float gapB = smoothstep(0.0, 0.08, fract((along + turn * 4.0) / 130.0) - 0.4);
    float outer = line(d, 1.0 + 12.0 * uOpen, 0.8) * 0.4 * gapB;

    float shade = exp(-max(d, 0.0) / 7.0) * 0.14;

    float part = 1.0 - smoothstep(uOpen * 1.2 - 0.05, uOpen * 1.2 + 0.1, reach);
    float alpha = clamp((inner + mid + outer + leaves + shade) * min(uOpen * 3.0, 1.0) * uStrength * part, 0.0, 1.0);
    alpha *= outside * (1.0 - smoothstep(uBleed - 3.0, uBleed - 0.5, d));
    gl_FragColor = vec4(uInk, alpha);
  }
`;

/** One effect instance on the shared stage. Frames are requested only while a value is moving. */
export function createApertureView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): ApertureView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: 1 },
    uOpen: { value: 0 },
    uStrength: { value: 0 },
    uBleed: { value: 1 },
    uInk: { value: new THREE.Vector3() },
  };
  const surface = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: SURFACE,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  scene.add(surface);

  let isOpen = false;
  let isActive = false;
  let progress = 0;
  let strength = 0.35;
  let bleed = 0;
  let radius = 0;
  let width = 0;
  let height = 0;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hy = Math.max(1, height / 2 - bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(1, bleed);
    uniforms.uRadius.value = Math.max(0, Math.min(radius, hx, hy));
    surface.scale.set(width, height, 1);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const goal = isOpen ? 1 : 0;
    progress = isOpen
      ? Math.min(1, progress + dt / (timing.reveal * 1.2))
      : Math.max(0, progress - dt / (timing.panel * 1.5));
    // A closing section keeps its strength; only open ones hand over.
    const wanted = isActive ? 1 : 0.35;
    if (isOpen) {
      strength += (wanted - strength) * (1 - Math.exp(-dt / timing.panel));
      if (Math.abs(wanted - strength) < 0.004) strength = wanted;
    }
    uniforms.uOpen.value = 1 - (1 - progress) ** 3;
    uniforms.uStrength.value = strength;
    return progress !== goal || (isOpen && strength !== wanted);
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      width = w;
      height = h;
      layout();
    },
    onStatus,
  });

  return {
    apply(open, active) {
      isOpen = open;
      if (open) isActive = active;
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = nextBleed;
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(ink) {
      uniforms.uInk.value.set(ink[0] ?? 0, ink[1] ?? 0, ink[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
