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
  uniform float uRadius, uBleed, uUnfold, uRow, uRowHalf, uVel, uFocus, uLock, uFlash, uTone;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-0.7, 0.4, d);
    float outside = smoothstep(-0.4, 0.7, d);

    // 1. Silky 3D perspective volumetric depth field (two parallax planes behind the panel).
    vec2 shift1 = (vec2(3.2, -2.6) - uTilt * 3.4) * uUnfold;
    vec2 shift2 = (vec2(6.0, -4.8) - uTilt * 6.0) * uUnfold;
    float d1 = roundBox(vPx - shift1, uHalf - 1.5, max(2.0, uRadius - 1.0));
    float d2 = roundBox(vPx - shift2, uHalf - 3.0, max(2.0, uRadius - 2.0));
    float plane1 = smoothstep(1.1, 0.15, abs(d1)) * 0.28 + (1.0 - smoothstep(-0.5, 0.8, d1)) * 0.06;
    float plane2 = smoothstep(1.1, 0.15, abs(d2)) * 0.14 + (1.0 - smoothstep(-0.5, 0.8, d2)) * 0.03;

    // Smooth exponential bleed mask reaching 0.0 well before uBleed (12px) so zero hard clipping occurs.
    float bleedFade = 1.0 - smoothstep(uBleed - 5.0, uBleed - 1.2, max(d, 0.0));
    float depthField = (plane1 + plane2) * outside * bleedFade;

    // 2. Glowing magnetic focus ribbon gliding with spring inertia behind the active option.
    float stretch = 1.0 + min(0.32, abs(uVel) * 0.00055);
    vec2 ribbonHalf = vec2(max(8.0, uHalf.x - 6.0), max(8.0, uRowHalf * stretch));
    vec2 ribbonPos = vec2(vPx.x - uTilt.x * 2.5, vPx.y - uRow);
    float dr = roundBox(ribbonPos, ribbonHalf, min(8.0, ribbonHalf.y * 0.45));

    float ribbonFill = (1.0 - smoothstep(-0.6, 0.6, dr)) * (0.11 + 0.06 * uLock);
    float ribbonRim = smoothstep(1.15, 0.2, abs(dr)) * (0.28 + 0.22 * uLock);
    // Magnetic specular hotspot tracking pointer X along the active ribbon.
    float pointerX = uTilt.x * uHalf.x * 0.48;
    float spot = exp(-pow((vPx.x - pointerX) / max(uHalf.x * 0.65, 28.0), 2.0))
               * exp(-pow((vPx.y - uRow) / max(uRowHalf * 1.15, 10.0), 2.0)) * 0.12;
    // Soft edge-bleed magnetic aura flanking the active row outside the panel, fading cleanly inside uBleed.
    float rowAura = exp(-pow((vPx.y - uRow) / max(uRowHalf * 1.25, 12.0), 2.0))
                  * exp(-max(d, 0.0) / 3.4) * outside * bleedFade * (0.18 + 0.16 * uFlash);
    // Selection confirmation bloom strictly across the active row.
    float confirm = (1.0 - smoothstep(-0.6, 1.2, dr)) * uFlash * 0.20;

    float ribbon = ((ribbonFill + ribbonRim + spot + confirm) * inside + rowAura) * uFocus;

    // 3. Whisper-soft 3D top volumetric dome illumination inside the panel.
    vec2 uv = (vPx / max(uHalf, vec2(1.0))) * 0.5 + 0.5;
    vec2 dome = vec2(0.5 + uTilt.x * 0.22, 0.94 + uTilt.y * 0.08);
    float ambient = exp(-dot(uv - dome, uv - dome) * 2.4) * 0.06 * inside;

    float alpha = clamp(depthField + ribbon + ambient, 0.0, 0.72) * uUnfold * uTone;
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number, snap = 0.003): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < snap ? to : next;
};

/** One shader plane on the shared stage with 3D parallax depth and spring-driven magnetic ribbon. */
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
    uRadius: { value: 12 },
    uBleed: { value: 12 },
    uUnfold: { value: 0 },
    uRow: { value: 0 },
    uRowHalf: { value: 18 },
    uVel: { value: 0 },
    uFocus: { value: 0 },
    uLock: { value: 0 },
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

  let input: IndexInput = { open: false, selecting: false, row: null };
  let shape: IndexShape = { bleed: 12, radius: 12 };
  let width = 0;
  let height = 0;
  let rowTop = 0;
  let rowHeight = 36;
  let head = 0;
  let headVel = 0;
  const tilt = { x: 0, y: 0 };

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - shape.bleed);
    const hy = Math.max(1, height / 2 - shape.bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(4, shape.bleed);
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

    if (uniforms.uFocus.value === 0) {
      head = target;
      headVel = 0;
    } else {
      // Damped spring physics for magnetic ribbon inertia.
      const dtSec = dt / 1000;
      const accel = (target - head) * 380 - headVel * 28;
      headVel += accel * dtSec;
      head += headVel * dtSec;
      if (Math.abs(target - head) < 0.25 && Math.abs(headVel) < 1.5) {
        head = target;
        headVel = 0;
      }
    }

    uniforms.uUnfold.value = approach(uniforms.uUnfold.value, unfoldTo, dt, timing.panel * (input.open ? 0.9 : 0.5));
    uniforms.uFocus.value = approach(uniforms.uFocus.value, focusTo, dt, timing.panel * 0.45);
    uniforms.uLock.value = approach(uniforms.uLock.value, lockTo, dt, timing.panel * 0.35);
    uniforms.uFlash.value = Math.max(0, uniforms.uFlash.value - dt / timing.reveal);
    uniforms.uTilt.value.x = approach(uniforms.uTilt.value.x, tilt.x, dt, timing.panel, 0.01);
    uniforms.uTilt.value.y = approach(uniforms.uTilt.value.y, tilt.y, dt, timing.panel, 0.01);
    uniforms.uRow.value = head;
    uniforms.uRowHalf.value = rowHeight / 2;
    uniforms.uVel.value = headVel;

    return (
      uniforms.uUnfold.value !== unfoldTo ||
      uniforms.uFocus.value !== focusTo ||
      uniforms.uLock.value !== lockTo ||
      uniforms.uFlash.value > 0 ||
      uniforms.uTilt.value.x !== tilt.x ||
      uniforms.uTilt.value.y !== tilt.y ||
      head !== target ||
      headVel !== 0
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
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      uniforms.uInk.value.set(r, g, b);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      uniforms.uTone.value = luma < 0.45 ? 0.72 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
