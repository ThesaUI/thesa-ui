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
  /** Sizes in CSS pixels: bleed around the host field and its corner radius. */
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
  uniform float uRadius, uBleed, uBody, uWave, uPhase, uPulse, uPulseX, uLight, uLightX, uTension, uTensionT, uTrace, uDisabled, uTone;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float sq(float v) { return v * v; }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);

    // Seamless multi-harmonic organic liquid contour around the rounded-box SDF.
    vec2 norm = vPx / max(uHalf, vec2(1.0));
    float angle = atan(norm.y, norm.x);
    float swell =
      0.52 * sin(angle * 5.0 + uPhase) +
      0.30 * sin(angle * 9.0 - uPhase * 1.35) +
      0.18 * sin(vPx.x * 0.065 + uPhase * 0.85);

    // Keystroke ripple travels organically around the contour from the caret x-position.
    float px = (uPulseX * 2.0 - 1.0) * uHalf.x;
    float spread = 18.0 + (1.0 - uPulse) * 68.0;
    float keyWave = uPulse * exp(-sq((vPx.x - px) / spread)) * (0.65 + 0.35 * sin(angle * 7.0 - uPhase * 2.0));

    // Soft cursor lean toward the pointer position.
    float lx = (uLightX * 2.0 - 1.0) * uHalf.x;
    float lean = uLight * exp(-sq((vPx.x - lx) / 68.0)) * 2.1;

    // Error state: taut horizontal harmonic ripple.
    float taut = uTension * sin(vPx.x * 0.17 - uTensionT * 24.0) * 2.4;

    float activeAmp = (1.0 - uDisabled) * (0.25 + 0.75 * uBody);
    float edge = 0.6 + uBody * 2.6 + swell * (0.55 + uWave * 2.2) * activeAmp + keyWave * 3.1 + lean + taut;
    edge = clamp(edge, 0.2, max(1.0, uBleed - 5.5));

    // Single razor-crisp anti-aliased liquid contour hugging the field + soft exponential aura.
    float distToEdge = abs(d - edge);
    float stroke = smoothstep(1.35, 0.25, distToEdge);
    float strokeStrength = mix(0.24, 0.78, uBody) + 0.18 * uWave + 0.16 * keyWave;
    float contour = stroke * strokeStrength * mix(1.0, 0.42, uDisabled);

    // Soft exponential falloff around the contour, fading cleanly to 0 well before uBleed.
    float aura = exp(-distToEdge / 3.0) * (0.05 + 0.16 * uBody + 0.12 * uWave + 0.1 * keyWave) * (1.0 - uDisabled);

    // Success confirmation: single luminous trace sweeping clockwise along the contour.
    float turn = fract(0.25 - angle / 6.2831853);
    float drawn = step(turn, uTrace) * step(0.001, uTrace) * (1.0 - smoothstep(0.72, 1.0, uTrace));
    float confirm = drawn * exp(-sq(distToEdge / 1.45)) * 0.65;

    // Smooth exponential bleed mask reaching 0.0 well before uBleed so zero hard clipping occurs.
    float bleedFade = 1.0 - smoothstep(uBleed - 6.0, uBleed - 1.5, max(d, 0.0));
    float outerLayer = (contour + aura + confirm) * bleedFade;

    // Subtle interior fluid caustic glow strictly inside the field silhouette.
    float inside = 1.0 - smoothstep(-0.7, 0.4, d);
    vec2 uv = norm * 0.5 + 0.5;
    float c1 = sin(uv.x * 4.8 + uPhase * 0.75 + sin(uv.y * 3.2 - uPhase * 0.5) * 1.1);
    float c2 = cos(uv.x * 7.8 - uPhase * 0.95 + uv.y * 3.8);
    float caustic = pow(clamp(0.5 + 0.3 * c1 + 0.2 * c2, 0.0, 1.0), 2.3);
    float spot = uLight * exp(-sq((vPx.x - lx) / max(52.0, uHalf.x * 0.55))) * exp(-sq((vPx.y - uHalf.y * 0.15) / max(uHalf.y * 1.1, 12.0)));
    float keyBloom = uPulse * exp(-sq((vPx.x - px) / (26.0 + (1.0 - uPulse) * 60.0)));
    float interior = inside * (1.0 - uDisabled) * clamp(
      caustic * (0.025 + 0.065 * uBody + 0.06 * uWave) + spot * 0.075 + keyBloom * 0.09,
      0.0,
      0.16
    );

    float alpha = clamp(outerLayer + interior, 0.0, 0.92) * uTone;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One effect instance on the shared stage. Gently breathes on focus and settles on blur. */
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
    uBleed: { value: 14 },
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
    uDisabled: { value: 0 },
    uTone: { value: 1 },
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
  let bleed = 14;
  let radius = 10;
  let width = 0;
  let height = 0;
  let wave = 1;
  let tension = 1;
  let trace = 1;
  let pulse = 0;
  let lightX = uniforms.uLightX.value;
  let phase = 0.6;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hy = Math.max(1, height / 2 - bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(6, bleed);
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
    const bodyTo = input.disabled ? 0 : active ? 1 : input.state !== "idle" ? 0.68 : input.filled ? 0.34 : 0.2;
    const lightTo = active ? 1 : 0;

    uniforms.uBody.value = approach(uniforms.uBody.value, bodyTo, dt, timing.panel);
    uniforms.uLight.value = approach(uniforms.uLight.value, lightTo, dt, timing.panel);
    uniforms.uLightX.value = approach(uniforms.uLightX.value, lightX, dt, timing.panel);
    uniforms.uDisabled.value = input.disabled ? 1 : 0;
    pulse = approach(pulse, 0, dt, timing.panel * 1.15);
    wave = Math.min(1, wave + dt / (timing.reveal * 2.2));
    tension = Math.min(1, tension + dt / (timing.reveal * 1.4));
    trace = Math.min(1, trace + dt / (timing.reveal * 2));

    const strength = (1 - wave) ** 2;
    if (active || wave < 1 || pulse > 0.01) {
      phase += dt * (0.002 + strength * 0.006 + pulse * 0.004);
    }
    uniforms.uWave.value = strength;
    uniforms.uPhase.value = phase;
    uniforms.uPulse.value = pulse;
    uniforms.uTension.value = (1 - tension) ** 2;
    uniforms.uTensionT.value = tension;
    uniforms.uTrace.value = trace < 1 ? trace : 0;

    return (
      active ||
      uniforms.uBody.value !== bodyTo ||
      uniforms.uLight.value !== lightTo ||
      uniforms.uLightX.value !== lightX ||
      pulse !== 0 ||
      wave < 1 ||
      tension < 1 ||
      trace < 1
    );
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
      pulse = Math.min(1, pulse + 0.72);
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
      const r = rgb[0] ?? 0;
      const g = rgb[1] ?? 0;
      const b = rgb[2] ?? 0;
      uniforms.uColor.value.set(r, g, b);
      // Dark ink on light porcelain gets refined alpha so there are zero muddy blobs.
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      uniforms.uTone.value = luma < 0.45 ? 0.74 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
