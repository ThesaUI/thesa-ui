import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface MaterialStampView {
  /** The perforated frame closes in and flecks fly, timed to the badge landing. */
  stamp(): void;
  /** Foil bands cross the face once. */
  glint(): void;
  /** Sizes in CSS pixels: how far the canvas extends past the badge, and the badge's corner radius. */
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
  uniform float uRadius, uBleed, uStrength, uRing, uLap;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    // The frame and flecks sit outside the badge; the foil crosses its face.
    float outside = smoothstep(-0.5, 0.5, d);
    float fade = 1.0 - smoothstep(uBleed * 0.65, uBleed - 0.5, d);

    // Bevel: the outline's own thickness showing below, as on a struck token.
    float under = roundBox(vPx - vec2(0.0, -2.5), uHalf, uRadius);
    float bevel = (1.0 - smoothstep(-0.5, 0.5, under)) * 0.4;
    float inside = 1.0 - smoothstep(-0.5, 0.5, d);
    float live = step(0.001, uRing) * step(uRing, 0.999);
    float left = 1.0 - uRing;

    // The stamp's perforated frame: dotted, just off the edge. On impact it closes in from outside.
    float gapOut = 3.5 + live * left * left * 5.0;
    float dots = smoothstep(-0.25, 0.35, sin(vPx.x * 1.25) + sin(vPx.y * 1.25));
    float frame = exp(-abs(d - gapOut) * 1.7) * dots * (0.5 + live * left * 0.5);

    // Impact: short ink flecks thrown out from the struck edge.
    float angle = atan(vPx.y / uHalf.y, vPx.x / uHalf.x);
    float spoke = pow(0.5 + 0.5 * cos(angle * 16.0 + sin(angle * 5.0) * 2.0), 24.0);
    float travel = 2.0 + uRing * uBleed * 0.7;
    float fleck = spoke * (1.0 - smoothstep(1.0, 3.5, abs(d - travel))) * left * live;

    // Material: two foil bands cross the face diagonally.
    float lit = step(0.001, uLap) * step(uLap, 0.999);
    float slope = vPx.x + vPx.y * 0.9;
    float head = mix(-uHalf.x - 22.0, uHalf.x + 22.0, uLap);
    float wide = exp(-pow((slope - head) / 7.0, 2.0));
    float thin = exp(-pow((slope - head + 13.0) / 1.8, 2.0));
    float foil = (wide * 0.3 + thin * 0.4) * inside * lit;

    float alpha = clamp((bevel * outside + (frame + fleck) * outside * fade + foil) * uStrength, 0.0, 1.0);
    gl_FragColor = vec4(uInk, alpha);
  }
`;

/**
 * One effect instance on the shared stage. Frames are requested only while a ring or glint is running;
 * the last frame (the resting bevel) then stays on the canvas.
 */
export function createMaterialStampView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): MaterialStampView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: 1 },
    uBleed: { value: 1 },
    uStrength: { value: 1 },
    uRing: { value: 0 },
    uLap: { value: 0 },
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

  let bleed = 0;
  let radius = 0;
  let width = 0;
  let height = 0;
  const ringTime = timing.reveal * 1.1;
  const lapTime = timing.reveal * 1.5;
  // Elapsed milliseconds; negative is the wait before the start, the full duration is idle.
  let ringAt = ringTime;
  let lapAt = lapTime;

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

  const progress = (elapsed: number, total: number): number =>
    elapsed >= total ? 0 : Math.max(0, elapsed / total);

  const update = (_time: number, rawDt: number): boolean => {
    // dt is 0 on the first frame after idle.
    const dt = Math.min(48, rawDt || 16);
    ringAt = Math.min(ringTime, ringAt + dt);
    lapAt = Math.min(lapTime, lapAt + dt);
    uniforms.uRing.value = progress(ringAt, ringTime);
    uniforms.uLap.value = progress(lapAt, lapTime);
    return ringAt < ringTime || lapAt < lapTime;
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
    stamp() {
      ringAt = -timing.panel * 0.5;
      view.invalidate();
    },
    glint() {
      if (lapAt < lapTime) return;
      lapAt = 0;
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = nextBleed;
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(ink) {
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      uniforms.uInk.value.set(r, g, b);
      // Dark ink on a light page reads heavier than light on dark (readTokenColor is 0..1).
      uniforms.uStrength.value = (r + g + b) / 3 < 0.5 ? 0.8 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
