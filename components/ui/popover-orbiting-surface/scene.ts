import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface SurfaceShape {
  /** Calibrated outer bleed in CSS pixels. */
  bleed: number;
  radius: number;
  side: string;
  /** Trigger centre along the facing edge, from the panel's left or top. */
  arrow: number;
  /** Distance between panel and trigger. */
  gap: number;
}

export interface OrbitView {
  open(next: boolean): void;
  /** Pointer position relative to the popover, -1..1 (y up). Tilts the gyroscopic lens caustic. */
  point(x: number, y: number): void;
  shape(next: SurfaceShape): void;
  colors(tint: readonly number[]): void;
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
  uniform vec2 uHalf, uFoot, uOutward, uPointer;
  uniform float uRadius, uBleed, uForm, uSweep, uTone;
  uniform vec3 uTint;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-0.8, 0.6, d);
    float outside = smoothstep(-0.5, 0.8, d);
    vec2 uv = vPx / max(uHalf, vec2(1.0));
    float innerDist = max(-d, 0.0);
    float outDist = max(d, 0.0);

    // Silky gyroscopic glass lens caustic gliding across the surface on open + cursor orbit tilt.
    float sweepEnv = sin(3.14159265 * clamp(uSweep, 0.0, 1.0));
    vec2 lensCenter = mix(vec2(-0.55, 0.55), vec2(0.45, -0.35), uSweep) * sweepEnv + uPointer * 0.52;
    vec2 lensDelta = (uv - lensCenter) * vec2(0.85, 1.15);
    float lensR = length(lensDelta);
    float gyroRing = exp(-pow((lensR - 0.52) / 0.14, 2.0)) * (0.065 + 0.11 * sweepEnv);
    float gyroCore = exp(-lensR * lensR * 2.6) * (0.065 + 0.095 * sweepEnv);

    // Subtle interior focal refraction anchored near the trigger-facing edge.
    vec2 normFoot = (vPx - uFoot) / max(uHalf, vec2(24.0));
    float anchorBloom = exp(-dot(normFoot, normFoot) * 2.8) * 0.12;

    // Crisp 1px internal optical rim weighted toward anchor, top catchlight, and gyroscopic lens.
    float topLight = smoothstep(-0.4, 1.0, uv.y) * 0.35;
    float rimWeight = 0.32 + topLight + 0.45 * anchorBloom * 6.0 + 0.4 * gyroCore * 5.0;
    float rim = exp(-innerDist / 1.35) * rimWeight * 0.2;

    float interior = (gyroRing + gyroCore + anchorBloom + rim) * inside;

    // Delicate 3D luminous gravity tether glow in the calibrated 14px outer bleed toward the trigger.
    float bleedMax = max(uBleed, 1.0);
    float outerFade = 1.0 - smoothstep(bleedMax * 0.52, bleedMax - 1.0, outDist);
    vec2 rel = vPx - uFoot;
    float along = dot(rel, uOutward);
    float perp = length(rel - uOutward * along);
    float tetherMask = smoothstep(-1.0, 1.2, along) * (1.0 - smoothstep(bleedMax * 0.55, bleedMax - 1.1, along));
    float tetherBeam = exp(-pow(perp / 3.2, 2.0)) * exp(-max(along, 0.0) / 5.8) * tetherMask * 0.28;
    float tetherNode = exp(-length(rel - uOutward * min(5.2, bleedMax * 0.42)) / 3.4) * tetherMask * 0.24;
    float edgeAura = exp(-outDist / 3.8) * outerFade * (0.08 + 0.1 * exp(-perp / 28.0));

    float exterior = (tetherBeam + tetherNode + edgeAura) * outside;

    float alpha = clamp((interior + exterior) * uForm * uTone, 0.0, 0.36);
    gl_FragColor = vec4(uTint, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One surface on the shared stage. Frames run only while it forms, folds, sweeps, or tracks pointer. */
export function createOrbitView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): OrbitView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;
  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uFoot: { value: new THREE.Vector2(0, 1) },
    uOutward: { value: new THREE.Vector2(0, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uBleed: { value: 14 },
    uForm: { value: 0 },
    uSweep: { value: 0 },
    uTone: { value: 1 },
    uTint: { value: new THREE.Vector3() },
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

  let shape: SurfaceShape = { bleed: 14, radius: 16, side: "bottom", arrow: 0, gap: 32 };
  let width = 0;
  let height = 0;
  let isOpen = false;
  let form = 0;
  let sweep = 0;
  const target = new THREE.Vector2(0, 0);

  const layout = (): void => {
    const b = Math.max(0, shape.bleed);
    const hx = Math.max(1, width / 2 - b);
    const hy = Math.max(1, height / 2 - b);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    uniforms.uBleed.value = b;
    const x = Math.max(-hx, Math.min(hx, shape.arrow - hx));
    const y = Math.max(-hy, Math.min(hy, hy - shape.arrow));
    if (shape.side === "top") {
      uniforms.uFoot.value.set(x, -hy);
      uniforms.uOutward.value.set(0, -1);
    } else if (shape.side === "left") {
      uniforms.uFoot.value.set(hx, y);
      uniforms.uOutward.value.set(1, 0);
    } else if (shape.side === "right") {
      uniforms.uFoot.value.set(-hx, y);
      uniforms.uOutward.value.set(-1, 0);
    } else {
      uniforms.uFoot.value.set(x, hy);
      uniforms.uOutward.value.set(0, 1);
    }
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
    form += (goal - form) * (1 - Math.exp(-dt / (timing.panel * (isOpen ? 0.85 : 0.4))));
    if (Math.abs(goal - form) < 0.004) form = goal;
    if (isOpen) sweep = Math.min(1, sweep + dt / (timing.reveal * 1.8));
    const pointer = uniforms.uPointer.value;
    pointer.set(
      approach(pointer.x, target.x, dt, timing.panel),
      approach(pointer.y, target.y, dt, timing.panel),
    );
    uniforms.uForm.value = form;
    uniforms.uSweep.value = sweep;
    return form !== goal || (isOpen && sweep < 1) || pointer.x !== target.x || pointer.y !== target.y;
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
    open(next) {
      if (next && !isOpen) sweep = 0;
      isOpen = next;
      view.invalidate();
    },
    point(x, y) {
      target.set(x, y);
      view.invalidate();
    },
    shape(next) {
      shape = next;
      layout();
      view.invalidate();
    },
    colors(tint) {
      const r = tint[0] ?? 0;
      const g = tint[1] ?? 0;
      const b = tint[2] ?? 0;
      uniforms.uTint.value.set(r, g, b);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.58 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
