import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface IndexShape {
  /** How far the canvas extends past the panel, CSS pixels. */
  bleed: number;
  radius: number;
}

export interface IndexInput {
  open: boolean;
  selecting: boolean;
  /** Highlighted row inside the panel: top offset and height, CSS pixels. */
  row: { y: number; height: number } | null;
}

export interface SpatialIndexView {
  apply(next: IndexInput): void;
  shape(next: IndexShape): void;
  /** Pointer position over the panel, -1..1 on both axes. */
  tilt(x: number, y: number): void;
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
  uniform vec2 uHalf, uTilt;
  uniform float uRadius, uBleed, uUnfold, uRow, uRowHalf, uFocus, uLock, uFlash;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float band(float d, float width) {
    return 1.0 - smoothstep(width - 0.6, width + 0.6, abs(d));
  }

  // One index card behind the panel, stepped up and to the right; deeper cards react more to the pointer.
  vec2 card(vec2 p, float depth) {
    vec2 offset = (vec2(8.0, 7.0) * depth - uTilt * 3.0 * depth) * uUnfold;
    vec2 q = p - offset;
    float d = roundBox(q, uHalf - depth * 2.0, uRadius);
    // The index tab on the right edge, one step lower per card.
    float tab = roundBox(q - vec2(uHalf.x - depth * 2.0 + 2.0, uHalf.y - 14.0 - depth * 20.0), vec2(5.0, 7.0), 2.0);
    float shape = min(d, tab);
    return vec2(band(shape, 0.8), 1.0 - smoothstep(-0.6, 0.6, shape));
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float outside = smoothstep(-0.5, 0.8, d);

    vec2 first = card(vPx, 1.0);
    vec2 second = card(vPx, 2.0);
    vec2 third = card(vPx, 3.0);
    float layers = max(first.x * 0.65, first.y * 0.13);
    layers = max(layers, max(second.x * 0.42, second.y * 0.08) * (1.0 - first.y));
    layers = max(layers, max(third.x * 0.24, third.y * 0.05) * (1.0 - first.y) * (1.0 - second.y));

    float aside = abs(vPx.x) - uHalf.x;
    float fromRow = abs(vPx.y - uRow);

    // Precision ruler down the left edge; ticks near the focused row grow.
    float left = -vPx.x - uHalf.x;
    float step6 = abs(mod(vPx.y, 6.0) - 3.0);
    float major = step(abs(mod(vPx.y + 12.0, 24.0) - 12.0), 3.0);
    float near = (1.0 - smoothstep(uRowHalf, uRowHalf * 2.4, fromRow)) * uFocus;
    float reach = 4.0 + major * 3.0 + near * 5.0;
    float ticks = (1.0 - smoothstep(0.4, 1.1, step6))
                * step(4.0, left) * (1.0 - smoothstep(4.0 + reach - 0.6, 4.0 + reach + 0.6, left))
                * step(abs(vPx.y), uHalf.y - uRadius * 0.5) * (0.3 + 0.55 * near);

    // Focus plane: a sheet through the row that flares outward in perspective on both sides.
    float flare = uRowHalf * (0.72 + clamp(aside / uBleed, 0.0, 1.0) * 0.6);
    float sheet = (1.0 - smoothstep(flare - 0.8, flare + 0.8, fromRow)) * step(0.0, aside);
    float edge = band(fromRow - flare, 0.5) * step(0.0, aside);
    float fadeSide = 1.0 - smoothstep(6.0, uBleed - 6.0, aside);
    float plane = (sheet * 0.2 + edge * 0.6) * fadeSide * uFocus;

    // Corner brackets that close on the row when it is chosen.
    float spread = 9.0 - 6.0 * uLock;
    vec2 corner = vec2(abs(vPx.x) - (uHalf.x + spread), fromRow - (uRowHalf + spread * 0.5));
    float arm = max(
      band(corner.x, 1.1) * step(-9.0, corner.y) * step(corner.y, 1.1),
      band(corner.y, 1.1) * step(-9.0, corner.x) * step(corner.x, 1.1)
    );
    float brackets = arm * uFocus;

    float flash = exp(-max(aside, 0.0) / 14.0) * (1.0 - smoothstep(uRowHalf, uRowHalf + 10.0, fromRow))
                * step(0.0, aside) * uFlash;

    float fade = 1.0 - smoothstep(uBleed - 7.0, uBleed - 1.0, max(abs(vPx.x) - uHalf.x, abs(vPx.y) - uHalf.y));
    float alpha = clamp(layers + ticks + plane + brackets * 0.95 + flash * 0.55, 0.0, 1.0)
                * outside * fade * clamp(uUnfold * 1.5, 0.0, 1.0);
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number, snap = 0.003): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < snap ? to : next;
};

/** One shader plane on the shared stage. Frames run only while something is moving. */
export function createSpatialIndexView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): SpatialIndexView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;
  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uTilt: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uBleed: { value: 36 },
    uUnfold: { value: 0 },
    uRow: { value: 0 },
    uRowHalf: { value: 18 },
    uFocus: { value: 0 },
    uLock: { value: 0 },
    uFlash: { value: 0 },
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

  let input: IndexInput = { open: false, selecting: false, row: null };
  let shape: IndexShape = { bleed: 36, radius: 12 };
  let width = 0;
  let height = 0;
  /** Last highlighted row, kept so the focus plane can fade out in place. */
  let rowTop = 0;
  let rowHeight = 36;
  let head = 0;
  const tilt = { x: 0, y: 0 };

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - shape.bleed);
    const hy = Math.max(1, height / 2 - shape.bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(1, shape.bleed);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    surface.scale.set(width, height, 1);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const unfoldTo = input.open || input.selecting ? 1 : 0;
    const focusTo = input.row && (input.open || input.selecting) ? 1 : 0;
    const lockTo = input.selecting ? 1 : 0;
    const target = height / 2 - shape.bleed - rowTop - rowHeight / 2;
    // A focus plane that is still dark starts on its row instead of travelling there.
    if (uniforms.uFocus.value === 0) head = target;
    head = approach(head, target, dt, timing.panel * 0.35, 0.3);

    uniforms.uUnfold.value = approach(uniforms.uUnfold.value, unfoldTo, dt, timing.panel * (input.open ? 0.9 : 0.5));
    uniforms.uFocus.value = approach(uniforms.uFocus.value, focusTo, dt, timing.panel * 0.5);
    uniforms.uLock.value = approach(uniforms.uLock.value, lockTo, dt, timing.panel * 0.35);
    uniforms.uFlash.value = Math.max(0, uniforms.uFlash.value - dt / timing.reveal);
    uniforms.uTilt.value.x = approach(uniforms.uTilt.value.x, tilt.x, dt, timing.panel, 0.01);
    uniforms.uTilt.value.y = approach(uniforms.uTilt.value.y, tilt.y, dt, timing.panel, 0.01);
    uniforms.uRow.value = head;
    uniforms.uRowHalf.value = rowHeight / 2;

    return (
      uniforms.uUnfold.value !== unfoldTo ||
      uniforms.uFocus.value !== focusTo ||
      uniforms.uLock.value !== lockTo ||
      uniforms.uFlash.value > 0 ||
      uniforms.uTilt.value.x !== tilt.x ||
      uniforms.uTilt.value.y !== tilt.y ||
      head !== target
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
      if (next.selecting && !input.selecting) uniforms.uFlash.value = 1;
      if (next.row) {
        rowTop = next.row.y;
        rowHeight = next.row.height;
      }
      input = next;
      view.invalidate();
    },
    shape(next) {
      shape = next;
      layout();
      view.invalidate();
    },
    tilt(x, y) {
      tilt.x = Math.max(-1, Math.min(1, x));
      tilt.y = Math.max(-1, Math.min(1, y));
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
