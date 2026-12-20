import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface CanvasInput {
  focused: boolean;
  disabled: boolean;
  readOnly: boolean;
}

export interface ExpandingCanvasView {
  apply(input: CanvasInput): void;
  /** Typing impulse that ripples the elastic membrane and interior topographic wave. */
  pulse(): void;
  /** CSS pixels: the field height, bleed around the host field, and its corner radius. */
  shape(height: number, bleed: number, radius: number): void;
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
  uniform vec2 uHalf, uCenter;
  uniform float uRadius, uBleed, uDepth, uWave, uTravel, uPhase, uPulse, uDisabled, uTone;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = vPx - uCenter;
    float d = roundBox(p, uHalf, uRadius);

    // Elastic liquid-wiggle perimeter contour around the textarea SDF.
    vec2 norm = p / max(uHalf, vec2(1.0));
    float angle = atan(norm.y, norm.x);
    float harmonic =
      0.50 * sin(angle * 4.0 + uPhase) +
      0.32 * sin(angle * 8.0 - uPhase * 1.25) +
      0.18 * sin(p.x * 0.055 + p.y * 0.045 + uPhase * 0.8);

    // Growth & typing wave lifts the lower membrane edge gently as the canvas expands.
    float bottomBias = smoothstep(0.3, -1.0, norm.y);
    float growthLift = (uWave * 2.6 + uPulse * 2.2) * (0.45 + 0.55 * bottomBias);

    float activeAmp = (1.0 - uDisabled) * (0.25 + 0.75 * uDepth);
    float edge = 0.65 + uDepth * 2.1 + harmonic * (0.65 + uWave * 2.1 + uPulse * 1.35) * activeAmp + growthLift;
    edge = clamp(edge, 0.2, max(1.0, uBleed - 5.5));

    // Single razor-crisp anti-aliased elastic contour + soft exponential aura.
    float distToEdge = abs(d - edge);
    float stroke = smoothstep(1.35, 0.25, distToEdge);
    float strokeStrength = mix(0.24, 0.76, uDepth) + 0.16 * uWave + 0.14 * uPulse;
    float contour = stroke * strokeStrength * mix(1.0, 0.42, uDisabled);
    float aura = exp(-distToEdge / 3.2) * (0.04 + 0.14 * uDepth + 0.11 * uWave + 0.08 * uPulse) * (1.0 - uDisabled);

    // Smooth exponential bleed mask reaching 0.0 well before uBleed so zero hard clipping occurs.
    float bleedFade = 1.0 - smoothstep(uBleed - 6.0, uBleed - 1.5, max(d, 0.0));
    float outerLayer = (contour + aura) * bleedFade;

    // Flowing interior topographic contour waves strictly inside the textarea silhouette.
    float inside = 1.0 - smoothstep(-0.7, 0.4, d);
    vec2 uv = norm * 0.5 + 0.5;
    float field =
      sin(uv.x * 4.2 + uPhase * 0.65 + sin(uv.y * 3.4 - uPhase * 0.45) * 1.2) +
      0.55 * cos(uv.y * 5.2 - uPhase * 0.8 + uv.x * 2.6);
    // Fine anti-aliased topographic iso-lines flowing softly across the interior.
    float topo = smoothstep(0.82, 0.98, abs(sin(field * 3.2 - uTravel * 3.14159)));
    float diag = uv.x * 0.45 + (1.0 - uv.y) * 0.75;
    float front = mix(-0.25, 1.35, uTravel);
    float sweep = (uWave + uPulse * 0.7) * exp(-pow((diag - front) / 0.30, 2.0)) * 0.11;
    float interior = inside * (1.0 - uDisabled) * clamp(
      topo * (0.02 + 0.055 * uDepth + 0.05 * uWave + 0.04 * uPulse) + sweep,
      0.0,
      0.15
    );

    float alpha = clamp(outerLayer + interior, 0.0, 0.92) * uTone;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One effect instance on the shared stage. Gently flows on focus/resize/typing and settles when idle. */
export function createExpandingCanvasView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): ExpandingCanvasView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uCenter: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 10 },
    uBleed: { value: 14 },
    uDepth: { value: 0.25 },
    uWave: { value: 0 },
    uTravel: { value: 0 },
    uPhase: { value: 0.5 },
    uPulse: { value: 0 },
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

  let input: CanvasInput = { focused: false, disabled: false, readOnly: false };
  let bleed = 14;
  let radius = 10;
  let width = 0;
  let height = 0;
  let target = 0;
  let shown = 0;
  let wave = 1;
  let pulse = 0;
  let phase = 0.5;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hostHeight = shown || Math.max(2, height - bleed * 2);
    const hy = Math.max(1, hostHeight / 2);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uCenter.value.set(0, height / 2 - bleed - hy);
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
    const active = input.focused && !input.disabled && !input.readOnly;
    const size = Math.max(0, Math.min(1, (target - 80) / 160));
    const depthTo = input.disabled ? 0 : active ? 0.78 + size * 0.22 : 0.22 + size * 0.24;

    uniforms.uDepth.value = approach(uniforms.uDepth.value, depthTo, dt, timing.panel);
    uniforms.uDisabled.value = input.disabled ? 1 : 0;
    shown = Math.abs(target - shown) < 0.5 ? target : approach(shown, target, dt, timing.panel * 0.6);
    wave = Math.min(1, wave + dt / (timing.reveal * 2.2));
    pulse = approach(pulse, 0, dt, timing.panel * 1.2);

    const waveAmp = wave < 1 ? Math.sin(Math.PI * wave) : 0;
    if (active || wave < 1 || pulse > 0.01) {
      phase += dt * (0.0018 + waveAmp * 0.0045 + pulse * 0.004);
    }
    uniforms.uWave.value = waveAmp;
    uniforms.uTravel.value = wave;
    uniforms.uPhase.value = phase;
    uniforms.uPulse.value = pulse;
    layout();

    return active || uniforms.uDepth.value !== depthTo || shown !== target || wave < 1 || pulse !== 0;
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
      if (next.focused && !input.focused && !next.disabled && !next.readOnly) wave = 0;
      input = next;
      view.invalidate();
    },
    pulse() {
      if (input.disabled || input.readOnly) return;
      pulse = Math.min(1, pulse + 0.65);
      if (wave >= 1) wave = 0.35;
      view.invalidate();
    },
    shape(nextHeight, nextBleed, nextRadius) {
      if (input.focused && nextHeight !== target && wave >= 1) wave = 0.2;
      if (!shown) shown = nextHeight;
      target = nextHeight;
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
