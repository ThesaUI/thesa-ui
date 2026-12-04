import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface FieldInput {
  state: string;
  focused: boolean;
  filled: boolean;
  disabled: boolean;
}

export interface FluidFieldView {
  apply(input: FieldInput): void;
  /** A keystroke; x is 0..1 across the field. */
  pulse(x: number): void;
  /** Where the focus light rests, 0..1 across the field. */
  aim(x: number): void;
  /** Sizes in CSS pixels: how far the canvas extends past the field, and its corner radius. */
  shape(bleed: number, radius: number): void;
  color(rgb: readonly number[]): void;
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
  uniform float uRadius, uBleed, uBody, uWave, uPhase, uPulse, uPulseX, uLight, uLightX, uTension, uTensionT, uTrace;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float sq(float v) { return v * v; }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    // Whole numbers of waves around the field, so the loop has no seam.
    vec2 n = vPx / uHalf;
    float a = atan(n.y, n.x);
    float swell = 0.55 * sin(a * 5.0 + uPhase) + 0.3 * sin(a * 9.0 - uPhase * 1.3) + 0.15 * sin(vPx.x * 0.07 + uPhase * 0.7);

    // A keystroke lifts the lower edge near the caret and spreads out.
    float px = (uPulseX * 2.0 - 1.0) * uHalf.x;
    float spread = 14.0 + (1.0 - uPulse) * 60.0;
    float bump = uPulse * exp(-sq((vPx.x - px) / spread)) * (1.0 - smoothstep(-uHalf.y, 0.0, vPx.y));

    // Error: a fast horizontal ripple.
    float taut = uTension * sin(vPx.x * 0.16 - uTensionT * 26.0) * 3.5;

    float edge = 2.0 + uBody * 4.5 + swell * (1.0 + uWave * 4.0) * (0.35 + uBody) + bump * 4.0 + taut;
    edge = clamp(edge, 1.0, uBleed - 5.0);

    float outside = smoothstep(-0.5, 0.8, d);
    float inside = 1.0 - smoothstep(edge - 0.8, edge + 0.8, d);
    float fill = inside * (0.07 + 0.2 * uBody) * (0.5 + 0.5 * clamp(d / edge, 0.0, 1.0));
    float rim = exp(-sq(d - edge)) * (0.2 + 0.65 * uBody + 0.3 * bump);
    float echo = exp(-sq((d - edge - 3.0 - 2.0 * uWave) / 0.9)) * (0.32 * uBody * uBody + 0.4 * uWave);

    float lx = (uLightX * 2.0 - 1.0) * uHalf.x;
    float light = uLight * exp(-sq((vPx.x - lx) / 55.0)) * exp(-max(d, 0.0) / 7.0) * 0.55;

    // Success: one trace running clockwise from the top.
    float turn = fract(0.25 - a / 6.2831853);
    float drawn = step(turn, uTrace) * step(0.001, uTrace) * (1.0 - smoothstep(0.75, 1.0, uTrace));
    float confirm = drawn * exp(-sq((d - edge - 3.0) / 1.2));

    float fade = 1.0 - smoothstep(uBleed - 6.0, uBleed - 0.5, d);
    float alpha = clamp(fill + rim + echo + light + confirm, 0.0, 1.0) * outside * fade;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One effect instance on the shared stage. Frames are requested only while the membrane is moving. */
export function createFluidFieldView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): FluidFieldView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: 1 },
    uBleed: { value: 24 },
    uBody: { value: 0.15 },
    uWave: { value: 0 },
    uPhase: { value: 0.6 },
    uPulse: { value: 0 },
    uPulseX: { value: 0.1 },
    uLight: { value: 0 },
    uLightX: { value: 0.2 },
    uTension: { value: 0 },
    uTensionT: { value: 0 },
    uTrace: { value: 0 },
    uColor: { value: new THREE.Vector3() },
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

  let input: FieldInput = { state: "idle", focused: false, filled: false, disabled: false };
  let bleed = 24;
  let radius = 12;
  let width = 0;
  let height = 0;
  // One-shot progress values, 0..1; 1 means finished.
  let wave = 1;
  let tension = 1;
  let trace = 1;
  let pulse = 0;
  let lightX = uniforms.uLightX.value;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hy = Math.max(1, height / 2 - bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(8, bleed);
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
    const active = input.focused && !input.disabled;
    const bodyTo = input.disabled ? 0 : active ? 1 : input.state !== "idle" ? 0.6 : input.filled ? 0.28 : 0.15;
    const lightTo = active ? 1 : 0;

    uniforms.uBody.value = approach(uniforms.uBody.value, bodyTo, dt, timing.panel);
    uniforms.uLight.value = approach(uniforms.uLight.value, lightTo, dt, timing.panel);
    uniforms.uLightX.value = approach(uniforms.uLightX.value, lightX, dt, timing.panel);
    pulse = approach(pulse, 0, dt, timing.panel);
    wave = Math.min(1, wave + dt / (timing.reveal * 2.2));
    tension = Math.min(1, tension + dt / (timing.reveal * 1.4));
    trace = Math.min(1, trace + dt / (timing.reveal * 2));

    const strength = (1 - wave) ** 2;
    uniforms.uWave.value = strength;
    // The membrane flows while the wave is alive and comes to rest with it.
    uniforms.uPhase.value = 0.6 + (1 - strength) * 8;
    uniforms.uPulse.value = pulse;
    uniforms.uTension.value = (1 - tension) ** 2;
    uniforms.uTensionT.value = tension;
    uniforms.uTrace.value = trace < 1 ? trace : 0;

    return (
      uniforms.uBody.value !== bodyTo ||
      uniforms.uLight.value !== lightTo ||
      uniforms.uLightX.value !== lightX ||
      pulse !== 0 ||
      wave < 1 ||
      tension < 1 ||
      trace < 1
    );
  };

  // createStageView reports the first status before it returns, so nothing here depends on `view`.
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
    apply(next) {
      const previous = input;
      input = next;
      if (next.focused && !previous.focused && !next.disabled) wave = 0;
      if (next.state !== previous.state) {
        tension = next.state === "error" && !next.disabled ? 0 : 1;
        trace = next.state === "success" && !next.disabled ? 0 : 1;
      }
      view.invalidate();
    },
    pulse(x) {
      if (input.disabled) return;
      pulse = Math.min(1, pulse + 0.7);
      uniforms.uPulseX.value = x;
      lightX = x;
      view.invalidate();
    },
    aim(x) {
      lightX = Math.max(0, Math.min(1, x));
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = nextBleed;
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    color(rgb) {
      uniforms.uColor.value.set(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
