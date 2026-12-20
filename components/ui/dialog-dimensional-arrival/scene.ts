import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface ArrivalView {
  /** The host's data-state. Always the source of truth for the resting look. */
  apply(state: string): void;
  /** Pointer position relative to the dialog, -1..1 (y up). Shifts the 3D depth refraction. */
  point(x: number, y: number): void;
  /** CSS pixels: calibrated outer bleed and corner radius. */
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
  uniform vec2 uHalf, uPointer;
  uniform float uRadius, uBleed, uArrive, uWave, uTone;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float body = roundBox(vPx, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-0.8, 0.6, body);
    float outside = smoothstep(-0.5, 0.8, body);
    vec2 uv = vPx / max(uHalf, vec2(1.0));
    float innerDist = max(-body, 0.0);
    float outDist = max(body, 0.0);

    float open = 1.0 - pow(1.0 - clamp(uArrive, 0.0, 1.0), 3.0);

    // Dimensional arrival portal horizon sweeping top-to-bottom across the dialog shell on open.
    float arcCurve = 0.08 * (uv.x * uv.x);
    float sweepPos = mix(1.22, -1.22, open);
    float distHorizon = (uv.y + arcCurve) - sweepPos;
    float arriveEnvelope = sin(3.14159265 * clamp(uArrive, 0.0, 1.0));
    float horizonCore = exp(-pow(distHorizon / 0.085, 2.0)) * arriveEnvelope * 0.28;
    float horizonWake = exp(-pow((distHorizon - 0.14) / 0.28, 2.0)) * arriveEnvelope * 0.12;

    // Confirm portal horizon pulse sweeping cleanly across the shell.
    float confirmEnvelope = sin(3.14159265 * clamp(uWave, 0.0, 1.0)) * step(0.001, uWave);
    float cPos = mix(-1.15, 1.25, uWave);
    float cDist = (uv.y - arcCurve) - cPos;
    float confirmHorizon = exp(-pow(cDist / 0.11, 2.0)) * confirmEnvelope * 0.28;

    // Subtle cursor-reactive 3D depth refraction caustic, calm and legible over dialog copy.
    vec2 lightPos = vec2(uPointer.x * 0.65, mix(0.68, uPointer.y * 0.65, 0.55));
    vec2 dLight = (uv - lightPos) * vec2(0.85, 1.15);
    float spot = exp(-dot(dLight, dLight) * 2.2);
    float ambient = (spot * 0.075 + smoothstep(-0.25, 1.0, uv.y) * 0.04) * open;

    // Crisp 1px optical rim kiss weighted toward the portal horizon, top edge, and cursor.
    float rimWeight = 0.34 + 0.42 * smoothstep(-0.35, 1.0, uv.y) + 0.34 * spot + 0.55 * (horizonCore + confirmHorizon);
    float rim = exp(-innerDist / 1.35) * rimWeight * 0.22 * open;

    float interior = (horizonCore + horizonWake + confirmHorizon + ambient + rim) * inside;

    // Soft outer corona fading smoothly to 0.0 strictly before 16px (zero receding ghost boxes).
    float maxCorona = min(max(uBleed - 2.0, 4.0), 16.0);
    float coronaFade = 1.0 - smoothstep(maxCorona * 0.52, maxCorona - 0.4, outDist);
    float horizonBoost = 1.0 + 1.35 * (exp(-pow(distHorizon / 0.35, 2.0)) * arriveEnvelope + exp(-pow(cDist / 0.38, 2.0)) * confirmEnvelope);
    float ptrOuter = 0.72 + 0.28 * exp(-length(uv - uPointer * 0.85) * 1.15);
    float corona = exp(-outDist / 4.6) * coronaFade * 0.15 * horizonBoost * ptrOuter * open * outside;

    float alpha = clamp((interior + corona) * uTone, 0.0, 0.38);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One instance on the shared stage. Frames are requested only while something is moving. */
export function createArrivalView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): ArrivalView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uBleed: { value: 18 },
    uArrive: { value: 0 },
    uWave: { value: 0 },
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

  let state = "closed";
  let bleed = 18;
  let radius = 0;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);
  let arrive = 0;
  let wave = 1;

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
    const leaving = state === "closing" || state === "closed";
    const goal = leaving ? 0 : 1;
    const step = dt / (leaving ? timing.panel * 1.4 : timing.reveal * 1.45);
    arrive = leaving ? Math.max(0, arrive - step) : Math.min(1, arrive + step);
    wave = Math.min(1, wave + dt / (timing.reveal * 1.15));
    const pointer = uniforms.uPointer.value;
    pointer.set(
      approach(pointer.x, target.x, dt, timing.panel),
      approach(pointer.y, target.y, dt, timing.panel),
    );
    uniforms.uArrive.value = arrive;
    uniforms.uWave.value = wave < 1 ? wave : 0;
    return arrive !== goal || wave < 1 || pointer.x !== target.x || pointer.y !== target.y;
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
      if (next !== state) {
        if (next === "opening" || next === "closed") {
          arrive = 0;
          wave = 1;
        }
        if (next === "confirmed") wave = 0;
        state = next;
      }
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
    color(rgb) {
      const r = rgb[0] ?? 0;
      const g = rgb[1] ?? 0;
      const b = rgb[2] ?? 0;
      uniforms.uColor.value.set(r, g, b);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.56 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
