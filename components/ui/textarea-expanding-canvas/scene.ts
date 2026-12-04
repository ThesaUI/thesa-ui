import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface CanvasInput {
  focused: boolean;
  disabled: boolean;
  readOnly: boolean;
}

export interface ExpandingCanvasView {
  apply(input: CanvasInput): void;
  /** CSS pixels: the field height, how far the canvas extends past it, and its corner radius. */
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
  uniform float uRadius, uBleed, uDepth, uWave, uTravel;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float line(float d, float w) { return 1.0 - smoothstep(w - 0.6, w + 0.6, abs(d)); }

  void main() {
    vec2 p = vPx - uCenter;
    float host = roundBox(p, uHalf, uRadius);
    float outside = smoothstep(-0.5, 0.8, host);

    // A wave travels along the lower edge from left to right; the text is never touched.
    float x = p.x / uHalf.x;
    float front = mix(-1.3, 1.3, uTravel);
    float spread = (x - front) * 3.0;
    float crest = uWave * exp(-spread * spread);
    float lower = 1.0 - smoothstep(-uHalf.y, -uHalf.y + 14.0, p.y);

    // Three sheets under the field, each one narrower and further down.
    float alpha = 0.0;
    for (int i = 3; i >= 1; i--) {
      float k = float(i);
      float drop = k * (2.0 + uDepth * 3.6) + crest * k * 1.4 * lower;
      float d = roundBox(p + vec2(0.0, drop), uHalf - vec2(k * 3.0, 0.0), uRadius);
      float body = 1.0 - smoothstep(-0.6, 0.6, d);
      float fill = body * (0.2 - k * 0.045) * (0.5 + uDepth * 0.5);
      float rim = line(d, 0.6) * (0.62 - k * 0.12) * (0.45 + uDepth * 0.55);
      alpha = max(alpha, max(fill, rim));
    }

    // Contour lines hugging the lower edge and the lower corners.
    float side = 1.0 - smoothstep(-uHalf.y * 0.2, uHalf.y * 0.6, p.y);
    for (int j = 1; j <= 2; j++) {
      float k = float(j);
      float offset = k * 4.0 + uDepth * k * 1.5 + crest * (3.0 + k * 2.5) + uWave * sin(x * 9.0 - uTravel * 12.0 + k);
      float contour = line(host - offset, 0.5) * side * uDepth * (0.5 / k + crest * 0.5);
      alpha = max(alpha, contour);
    }

    float fade = 1.0 - smoothstep(uBleed - 5.0, uBleed - 0.5, host);
    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 1.0) * outside * fade);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One effect instance on the shared stage. Frames are requested only while the sheets are moving. */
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
    uRadius: { value: 1 },
    uBleed: { value: 24 },
    uDepth: { value: 0.35 },
    uWave: { value: 0 },
    uTravel: { value: 0 },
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
  let bleed = 24;
  let radius = 12;
  let width = 0;
  let height = 0;
  let target = 0;
  // The drawn height trails the field, so the sheets ease into a new size.
  let shown = 0;
  let wave = 1;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hy = Math.max(1, (shown || height - bleed * 2) / 2);
    uniforms.uHalf.value.set(hx, hy);
    // The field's top edge is fixed; it grows downward.
    uniforms.uCenter.value.set(0, height / 2 - bleed - hy);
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
    // Taller fields sit on a deeper stack.
    const size = Math.max(0, Math.min(1, (target - 80) / 160));
    const depthTo = input.disabled ? 0 : input.focused && !input.readOnly ? 0.75 + size * 0.25 : 0.3 + size * 0.3;
    uniforms.uDepth.value = approach(uniforms.uDepth.value, depthTo, dt, timing.panel);
    shown = Math.abs(target - shown) < 0.5 ? target : approach(shown, target, dt, timing.panel * 0.6);
    wave = Math.min(1, wave + dt / (timing.reveal * 2.4));
    uniforms.uWave.value = wave < 1 ? Math.sin(Math.PI * wave) : 0;
    uniforms.uTravel.value = wave;
    layout();
    return uniforms.uDepth.value !== depthTo || shown !== target || wave < 1;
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
      if (next.focused && !input.focused && !next.disabled && !next.readOnly) wave = 0;
      input = next;
      view.invalidate();
    },
    shape(nextHeight, nextBleed, nextRadius) {
      // A size change while focused sends a shorter wave along the new edge.
      if (input.focused && nextHeight !== target && wave >= 1) wave = 0.25;
      if (!shown) shown = nextHeight;
      target = nextHeight;
      bleed = nextBleed;
      radius = nextRadius;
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
