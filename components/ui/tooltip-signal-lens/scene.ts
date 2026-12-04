import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface LensShape {
  /** How far the canvas extends past the bubble, CSS pixels. */
  bleed: number;
  radius: number;
  side: string;
  /** Trigger centre along the facing edge, from the bubble's left or top. */
  arrow: number;
  /** Distance between bubble and trigger. */
  gap: number;
}

export interface SignalLensView {
  open(next: boolean): void;
  shape(next: LensShape): void;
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
  uniform vec2 uHalf, uFoot, uOut;
  uniform float uRadius, uGap, uForm, uSweep, uBleed;
  uniform vec3 uTint;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float band(float d, float width) {
    return 1.0 - smoothstep(width - 0.6, width + 0.6, abs(d));
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float outside = smoothstep(-0.5, 0.8, d);
    float angle = atan(vPx.y / uHalf.y, vPx.x / uHalf.x);
    float towards = atan(uOut.y, uOut.x);

    // Refractive edge: two split rims around the bubble, lit by a glint that crosses once.
    float turn = 0.5 + 0.5 * cos(angle - towards - 6.2831853 * uSweep);
    float glint = pow(turn, 6.0) * sin(3.14159265 * clamp(uSweep, 0.0, 1.0));
    float off = 3.5 + 5.0 * (1.0 - uForm);
    float rim = band(d - off, 0.6) * (0.28 + 0.72 * glint)
              + band(d - off - 2.5 - 1.5 * glint, 0.4) * (0.1 + 0.55 * glint)
              + exp(-max(d, 0.0) / 5.0) * glint * 0.45;

    // The lens sits in the gap, between the bubble edge and the trigger.
    float r = min(8.0, uGap * 0.34) * uForm;
    vec2 centre = uFoot + uOut * (uGap - 11.0);
    vec2 p = vPx - centre;
    float l = length(p);
    vec2 n = p / max(l, 0.001);
    float disc = 1.0 - smoothstep(r - 0.6, r + 0.6, l);
    float glass = disc * (0.08 + 0.3 * smoothstep(r * 0.35, r, l));
    float edge = band(l - r, 0.9);
    float crescent = band(l - r * 0.62, 0.8) * smoothstep(0.5, 0.95, dot(n, normalize(vec2(-0.6, 0.8))));
    float dispersion = band(l - r - 2.4, 0.4) * (0.2 + 0.5 * smoothstep(0.2, 1.0, dot(n, vec2(0.7, -0.7))));
    float core = 1.0 - smoothstep(1.0, 2.2, l);
    float halo = exp(-max(l - r, 0.0) / 4.0) * (1.0 - disc) * 0.22;
    float lens = max(max(edge, glass), max(crescent, core)) + dispersion + halo;

    // Precise pointer connection: a hairline from the bubble edge to the lens.
    vec2 q = vPx - uFoot;
    float t = dot(q, uOut);
    float across = abs(q.x * uOut.y - q.y * uOut.x);
    float reach = max(0.0, uGap - 11.0 - r) * uForm;
    float line = band(across, 0.6) * step(0.0, t) * step(t, reach);
    float node = 1.0 - smoothstep(1.4, 2.6, length(q));

    float fade = 1.0 - smoothstep(uBleed - 6.0, uBleed - 1.0, d);
    float alpha = clamp(rim * outside + (lens + line + node) * step(0.01, uForm), 0.0, 1.0)
                * fade * clamp(uForm * 1.4, 0.0, 1.0);
    gl_FragColor = vec4(uTint, alpha);
  }
`;

/** One lens on the shared stage. Frames run only while it forms, contracts or the glint crosses. */
export function createSignalLensView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): SignalLensView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;
  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uFoot: { value: new THREE.Vector2(0, -1) },
    uOut: { value: new THREE.Vector2(0, -1) },
    uRadius: { value: 1 },
    uGap: { value: 24 },
    uForm: { value: 0 },
    uSweep: { value: 0 },
    uBleed: { value: 32 },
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

  let shape: LensShape = { bleed: 32, radius: 12, side: "top", arrow: 0, gap: 24 };
  let width = 0;
  let height = 0;
  let isOpen = false;
  let form = 0;
  let sweep = 0;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - shape.bleed);
    const hy = Math.max(1, height / 2 - shape.bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(1, shape.bleed);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    uniforms.uGap.value = shape.gap;
    // Y points up in the scene, down in CSS.
    const x = shape.arrow - hx;
    const y = hy - shape.arrow;
    if (shape.side === "bottom") {
      uniforms.uFoot.value.set(x, hy);
      uniforms.uOut.value.set(0, 1);
    } else if (shape.side === "left") {
      uniforms.uFoot.value.set(hx, y);
      uniforms.uOut.value.set(1, 0);
    } else if (shape.side === "right") {
      uniforms.uFoot.value.set(-hx, y);
      uniforms.uOut.value.set(-1, 0);
    } else {
      uniforms.uFoot.value.set(x, -hy);
      uniforms.uOut.value.set(0, -1);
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
    form += (goal - form) * (1 - Math.exp(-dt / (timing.panel * (isOpen ? 0.7 : 0.4))));
    if (Math.abs(goal - form) < 0.004) form = goal;
    if (isOpen) sweep = Math.min(1, sweep + dt / (timing.reveal * 1.8));
    uniforms.uForm.value = form;
    uniforms.uSweep.value = sweep;
    return form !== goal || (isOpen && sweep < 1);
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
    open(next) {
      if (next && !isOpen) sweep = 0;
      isOpen = next;
      view.invalidate();
    },
    shape(next) {
      shape = next;
      layout();
      view.invalidate();
    },
    colors(tint) {
      uniforms.uTint.value.set(tint[0] ?? 0, tint[1] ?? 0, tint[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
