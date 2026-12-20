import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface FoldedShape {
  /** Calibrated outer bleed in CSS pixels. */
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
  uniform float uRadius, uBleed, uUnfold, uCascade, uDir, uRow, uTrail, uRowHalf, uWake, uFlash, uTone;
  uniform vec3 uInk;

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

    // 0 at trigger edge (top when uDir = 1, bottom when -1), 1 at far edge.
    float fromTrigger = clamp((1.0 - uDir * uv.y) * 0.5, 0.0, 1.0);

    // 3D origami spatial unfold shimmer cascading cleanly down from the trigger edge on open.
    float cascadeEnv = sin(3.14159265 * clamp(uCascade, 0.0, 1.0));
    float front = mix(-0.18, 1.24, uCascade);
    float tilt = uv.x * 0.12;
    float fold1 = exp(-pow((fromTrigger + tilt - front) / 0.11, 2.0));
    float fold2 = exp(-pow((fromTrigger - tilt * 0.8 - (front - 0.16)) / 0.16, 2.0));
    float origamiShimmer = (fold1 * 0.18 + fold2 * 0.09) * cascadeEnv;
    float triggerCrown = exp(-fromTrigger * 3.0) * 0.065;

    // Fluid luminous liquid wake gliding smoothly behind the active hovered/focused menu item.
    float lo = min(uRow, uTrail);
    float hi = max(uRow, uTrail);
    float beyond = max(max(lo - vPx.y, vPx.y - hi), 0.0);
    float head = exp(-pow((vPx.y - uRow) / max(uRowHalf * 0.88, 6.0), 2.0));
    float fall = clamp(abs(vPx.y - uRow) / (abs(uRow - uTrail) + 1.0), 0.0, 1.0);
    float tail = exp(-beyond / max(uRowHalf * 0.68, 5.0)) * (1.0 - 0.72 * fall);
    float liquidCore = max(head, tail * 0.68);
    float sideFade = 0.52 + 0.48 * (1.0 - smoothstep(0.0, 1.0, abs(uv.x)));
    float wake = liquidCore * sideFade * 0.13 * uWake;

    // Crisp specular pulse radiating from the chosen row on selection.
    float flash = (0.08 + 0.14 * head + 0.09 * exp(-innerDist / 5.0)) * uFlash;

    // Crisp 1px internal optical rim weighted toward trigger edge, unfold front, and active row.
    float rimBias = 0.32 + 0.42 * exp(-fromTrigger * 2.2) + 0.48 * head * uWake + 0.45 * origamiShimmer;
    float rim = exp(-innerDist / 1.35) * rimBias * 0.21;

    float interior = (origamiShimmer + triggerCrown + wake + flash + rim) * inside;

    // Calibrated 10px outer bleed: soft trigger-edge halo + liquid row flare fading to 0.0 before bleed edge.
    float bleedMax = max(uBleed, 1.0);
    float outerFade = 1.0 - smoothstep(bleedMax * 0.5, bleedMax - 0.9, outDist);
    float rowOuter = liquidCore * uWake * 0.16;
    float triggerOuter = exp(-fromTrigger * 2.8) * 0.09 + origamiShimmer * 0.65;
    float outerGlow = exp(-outDist / 3.0) * outerFade * (triggerOuter + rowOuter + flash * 0.35) * outside;

    float alpha = clamp((interior + outerGlow) * clamp(uUnfold * 1.35, 0.0, 1.0) * uTone, 0.0, 0.36);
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
    uBleed: { value: 10 },
    uUnfold: { value: 0 },
    uCascade: { value: 1 },
    uDir: { value: 1 },
    uRow: { value: 0 },
    uTrail: { value: 0 },
    uRowHalf: { value: 18 },
    uWake: { value: 0 },
    uFlash: { value: 0 },
    uTone: { value: 1 },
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
  let shape: FoldedShape = { bleed: 10, radius: 12, up: false };
  let width = 0;
  let height = 0;
  let rowTop = 0;
  let rowHeight = 36;
  let head = 0;
  let trail = 0;
  let cascade = 1;

  const layout = (): void => {
    const b = Math.max(0, shape.bleed);
    const hx = Math.max(1, width / 2 - b);
    const hy = Math.max(1, height / 2 - b);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    uniforms.uBleed.value = b;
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
    const b = Math.max(0, shape.bleed);
    const target = height / 2 - b - rowTop - rowHeight / 2;
    if (uniforms.uWake.value === 0) head = trail = target;
    head = approach(head, target, dt, timing.panel * 0.34, 0.3);
    trail = approach(trail, head, dt, timing.reveal * 0.34, 0.3);
    if (input.open) cascade = Math.min(1, cascade + dt / (timing.reveal * 1.15));

    uniforms.uUnfold.value = approach(uniforms.uUnfold.value, unfoldTo, dt, timing.panel * (input.open ? 0.85 : 0.5));
    uniforms.uCascade.value = cascade;
    uniforms.uWake.value = approach(uniforms.uWake.value, wakeTo, dt, timing.panel * 0.55);
    uniforms.uFlash.value = Math.max(0, uniforms.uFlash.value - dt / (timing.reveal * 0.9));
    uniforms.uRow.value = head;
    uniforms.uTrail.value = trail;
    uniforms.uRowHalf.value = rowHeight / 2;

    return (
      uniforms.uUnfold.value !== unfoldTo ||
      (input.open && cascade < 1) ||
      uniforms.uWake.value !== wakeTo ||
      uniforms.uFlash.value > 0 ||
      head !== target ||
      trail !== head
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
      if (next.open && !input.open) cascade = 0;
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
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      uniforms.uInk.value.set(r, g, b);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.58 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
