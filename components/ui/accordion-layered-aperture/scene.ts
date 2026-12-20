import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface ApertureView {
  /** Current host state. The source of truth for the resting look. */
  apply(open: boolean, active: boolean): void;
  /** Pointer position relative to the item, -1..1 (y up). Shifts the 3D depth folds. */
  point(x: number, y: number): void;
  /** CSS pixels: calibrated outer bleed and corner radius. */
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
  uniform vec2 uHalf, uPointer;
  uniform float uRadius, uBleed, uOpen, uStrength, uTone;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-0.8, 0.6, d);
    float outside = smoothstep(-0.5, 0.8, d);
    vec2 uv = vPx / max(uHalf, vec2(1.0));

    // Normalized top-to-bottom depth (0 at trigger edge, 1 at bottom).
    float yNorm = clamp((1.0 - uv.y) * 0.5, 0.0, 1.0);
    float unfold = smoothstep(0.0, 1.0, uOpen);

    // 3D iris aperture parallax folds unfurling smoothly from top as the panel opens.
    vec2 pShift = uPointer * vec2(0.28, 0.16);
    float arch = 0.09 * (uv.x * uv.x);
    float f1 = exp(-pow((yNorm - (0.20 * unfold + arch - pShift.y * 0.25)) / 0.15, 2.0));
    float f2 = exp(-pow((yNorm - (0.48 * unfold + arch * 1.35 - pShift.y * 0.45)) / 0.20, 2.0));
    float f3 = exp(-pow((yNorm - (0.78 * unfold + arch * 1.65 - pShift.y * 0.65)) / 0.24, 2.0));
    float foldMask = 1.0 - smoothstep(unfold * 0.82, unfold * 1.12 + 0.14, yNorm);
    float lateral = exp(-pow((uv.x - pShift.x * 0.85) * 0.78, 2.0));
    float depthFolds = (f1 * 0.11 + f2 * 0.075 + f3 * 0.045) * (0.48 + 0.52 * lateral) * foldMask;

    // Volumetric light curtain pouring down from the aperture hinge, tracking pointer subtly.
    float beamX = uv.x - pShift.x * (0.55 + yNorm * 0.55);
    float curtain = exp(-beamX * beamX * 1.15 - yNorm * 1.85) * foldMask * 0.15;

    // Pointer-tracked optical refraction lens across the open interior.
    vec2 toPtr = (uv - uPointer * 0.62) * vec2(0.85, 1.15);
    float caustic = exp(-dot(toPtr, toPtr) * 2.4) * 0.075 * unfold;

    // Crisp 1px internal optical catchlight along the top & pointer-weighted perimeter.
    float innerDist = max(-d, 0.0);
    float topBias = mix(0.22, 1.0, smoothstep(-0.45, 1.0, uv.y));
    float ptrBias = 0.72 + 0.28 * exp(-length(uv - uPointer * 0.75) * 1.4);
    float rim = exp(-innerDist / 1.35) * topBias * ptrBias * 0.24 * unfold;

    float interior = (depthFolds + curtain + caustic + rim) * inside;

    // Calibrated outer aperture corona fading smoothly to 0.0 strictly inside the 10px bleed.
    float outDist = max(d, 0.0);
    float bleedMax = max(uBleed, 1.0);
    float outerFade = 1.0 - smoothstep(bleedMax * 0.55, bleedMax - 0.9, outDist);
    float outerGlow = exp(-outDist / 3.1) * outerFade * (0.14 + 0.09 * ptrBias) * unfold * outside;

    float alpha = clamp((interior + outerGlow) * uStrength * uTone, 0.0, 0.36);
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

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
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uBleed: { value: 10 },
    uOpen: { value: 0 },
    uStrength: { value: 0 },
    uTone: { value: 1 },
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
  let strength = 0.42;
  let bleed = 10;
  let radius = 0;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hy = Math.max(1, height / 2 - bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uRadius.value = Math.max(0, Math.min(radius, hx, hy));
    uniforms.uBleed.value = bleed;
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
      ? Math.min(1, progress + dt / (timing.reveal * 1.1))
      : Math.max(0, progress - dt / (timing.panel * 1.35));
    const wanted = isActive ? 1 : 0.42;
    if (isOpen) {
      strength += (wanted - strength) * (1 - Math.exp(-dt / timing.panel));
      if (Math.abs(wanted - strength) < 0.004) strength = wanted;
    }
    const pointer = uniforms.uPointer.value;
    pointer.set(
      approach(pointer.x, target.x, dt, timing.panel),
      approach(pointer.y, target.y, dt, timing.panel),
    );
    uniforms.uOpen.value = 1 - (1 - progress) ** 3;
    uniforms.uStrength.value = strength;
    return progress !== goal || (isOpen && strength !== wanted) || pointer.x !== target.x || pointer.y !== target.y;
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
    point(x, y) {
      target.set(x, y);
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = Math.max(0, nextBleed);
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(ink) {
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      uniforms.uInk.value.set(r, g, b);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.58 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
