import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface FoldedShape {
  /** How far the canvas extends past the panel, CSS pixels. */
  bleed: number;
  radius: number;
  /** The panel sits above its trigger, so it unfolds upwards. */
  up: boolean;
}

export interface FoldedInput {
  open: boolean;
  selecting: boolean;
  /** Highlighted row inside the panel: top offset and height, CSS pixels. */
  row: { y: number; height: number } | null;
}

export interface FoldedSpaceView {
  apply(next: FoldedInput): void;
  shape(next: FoldedShape): void;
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
  uniform float uRadius, uBleed, uUnfold, uDir, uRow, uTrail, uRowHalf, uWake, uFlash;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float band(float d, float width) {
    return 1.0 - smoothstep(width - 0.6, width + 0.6, abs(d));
  }

  // One depth plane behind the panel: pushed away from the trigger, narrowing towards its far edge.
  vec2 plane(vec2 p, float depth) {
    vec2 q = p + vec2(0.0, uDir * depth * 9.0 * uUnfold);
    float far = clamp(0.5 - uDir * q.y / (2.0 * uHalf.y), 0.0, 1.0);
    float width = uHalf.x - depth * 7.0 + (1.0 - uUnfold) * 10.0 + far * depth * 5.0 * uUnfold;
    float d = roundBox(q, vec2(width, uHalf.y), uRadius);
    return vec2(band(d, 0.7), 1.0 - smoothstep(-0.6, 0.6, d));
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float outside = smoothstep(-0.5, 0.8, d);

    vec2 first = plane(vPx, 1.0);
    vec2 second = plane(vPx, 2.0);
    float layers = max(first.x * 0.6, first.y * 0.16)
                 + max(second.x * 0.38, second.y * 0.09) * (1.0 - first.y);

    // Surface refraction: a split rim, brighter on two opposite corners.
    float diagonal = pow(abs(dot(normalize(vPx / uHalf + 0.0001), vec2(-0.707, 0.707))), 4.0);
    float rim = band(d - 3.0, 0.5) * (0.12 + 0.55 * diagonal) + band(d - 6.0, 0.4) * diagonal * 0.3;

    // The fold: a crease along the trigger edge, running past both corners.
    float crease = band(vPx.y - uDir * (uHalf.y + 1.0), 0.6)
                 * (1.0 - smoothstep(uHalf.x, uHalf.x + uBleed * 0.8, abs(vPx.x))) * (0.25 + 0.6 * (1.0 - uUnfold));

    // Light wake: a bar beside the active row on both sides, smeared back towards the row it left.
    float aside = abs(vPx.x) - uHalf.x;
    float lo = min(uRow, uTrail);
    float hi = max(uRow, uTrail);
    float beyond = max(max(lo - vPx.y, vPx.y - hi), 0.0);
    float head = 1.0 - smoothstep(uRowHalf * 0.45, uRowHalf * 0.85, abs(vPx.y - uRow));
    float fall = clamp(abs(vPx.y - uRow) / (abs(uRow - uTrail) + 1.0), 0.0, 1.0);
    float tail = (1.0 - smoothstep(0.0, uRowHalf, beyond)) * (1.0 - 0.8 * fall);
    float wake = max(head, tail * 0.75) * step(0.0, aside)
               * (band(aside - 4.0, 1.3) + exp(-max(aside - 4.0, 0.0) / 9.0) * 0.55) * uWake;

    // Choosing flashes the whole edge once.
    float flash = (band(d - 5.0 - 10.0 * (1.0 - uFlash), 1.0) + exp(-max(d, 0.0) / 8.0) * 0.4) * uFlash;

    float fade = 1.0 - smoothstep(uBleed - 8.0, uBleed - 1.0, d);
    float alpha = clamp(layers + rim + crease + wake + flash * 0.7, 0.0, 1.0) * outside * fade
                * clamp(uUnfold * 1.5, 0.0, 1.0);
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number, snap = 0.003): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < snap ? to : next;
};

/** One shader plane on the shared stage. Frames run only while something is moving. */
export function createFoldedSpaceView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): FoldedSpaceView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;
  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: 1 },
    uBleed: { value: 36 },
    uUnfold: { value: 0 },
    uDir: { value: 1 },
    uRow: { value: 0 },
    uTrail: { value: 0 },
    uRowHalf: { value: 18 },
    uWake: { value: 0 },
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

  let input: FoldedInput = { open: false, selecting: false, row: null };
  let shape: FoldedShape = { bleed: 36, radius: 12, up: false };
  let width = 0;
  let height = 0;
  /** Last highlighted row, kept so the wake can fade out in place. */
  let rowTop = 0;
  let rowHeight = 36;
  let head = 0;
  let trail = 0;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - shape.bleed);
    const hy = Math.max(1, height / 2 - shape.bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(1, shape.bleed);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    uniforms.uDir.value = shape.up ? -1 : 1;
    surface.scale.set(width, height, 1);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const unfoldTo = input.open ? 1 : 0;
    const wakeTo = input.open && input.row ? 1 : 0;
    const target = height / 2 - shape.bleed - rowTop - rowHeight / 2;
    // A wake that is still dark starts on its row instead of travelling there.
    if (uniforms.uWake.value === 0) head = trail = target;
    head = approach(head, target, dt, timing.panel * 0.35, 0.3);
    trail = approach(trail, head, dt, timing.reveal * 0.35, 0.3);

    uniforms.uUnfold.value = approach(uniforms.uUnfold.value, unfoldTo, dt, timing.panel * (input.open ? 0.9 : 0.5));
    uniforms.uWake.value = approach(uniforms.uWake.value, wakeTo, dt, timing.panel * 0.6);
    uniforms.uFlash.value = Math.max(0, uniforms.uFlash.value - dt / (timing.reveal * 0.9));
    uniforms.uRow.value = head;
    uniforms.uTrail.value = trail;
    uniforms.uRowHalf.value = rowHeight / 2;

    return (
      uniforms.uUnfold.value !== unfoldTo ||
      uniforms.uWake.value !== wakeTo ||
      uniforms.uFlash.value > 0 ||
      head !== target ||
      trail !== head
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
