import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface EnergyInput {
  state: string;
  hover: boolean;
  pressed: boolean;
  disabled: boolean;
}

export interface EnergyCoreView {
  /** Current host attributes plus hover/focus. Always the source of truth for the resting look. */
  apply(input: EnergyInput): void;
  /** Pointer position inside the button, -1..1 on both axes (y up). Moves the highlight only. */
  point(x: number, y: number): void;
  /** Sizes in CSS pixels: how far the canvas extends past the button, and the button's corner radius. */
  shape(bleed: number, radius: number): void;
  colors(halo: readonly number[]): void;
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
  uniform float uRadius, uEnergy, uCompress, uHead, uTrace, uRing, uRipple, uTwin, uBleed;
  uniform vec3 uHalo;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Position along the outline, 0..1 clockwise, so the travelling light keeps a constant speed.
  float along(vec2 p, vec2 s, float r) {
    vec2 c = clamp(p, -s, s);
    vec2 n = p - c;
    if (dot(n, n) < 1e-4) {
      vec2 e = s - abs(p);
      n = e.x < e.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    }
    float arc = r * 1.5707963;
    float total = 4.0 * (s.x + s.y) + 4.0 * arc;
    bool flatX = abs(n.x) < 1e-3;
    bool flatY = abs(n.y) < 1e-3;
    float d;
    if (flatX && n.y > 0.0) d = c.x + s.x;
    else if (n.x > 0.0 && n.y > 0.0 && !flatY) d = 2.0 * s.x + atan(n.x, n.y) * r;
    else if (flatY && n.x > 0.0) d = 2.0 * s.x + arc + (s.y - c.y);
    else if (n.x > 0.0 && n.y < 0.0) d = 2.0 * s.x + arc + 2.0 * s.y + atan(-n.y, n.x) * r;
    else if (flatX) d = 2.0 * s.x + 2.0 * arc + 2.0 * s.y + (s.x - c.x);
    else if (n.x < 0.0 && n.y < 0.0 && !flatY) d = 4.0 * s.x + 2.0 * arc + 2.0 * s.y + atan(-n.x, -n.y) * r;
    else if (flatY) d = 4.0 * s.x + 3.0 * arc + 2.0 * s.y + (c.y + s.y);
    else d = 4.0 * s.x + 3.0 * arc + 4.0 * s.y + atan(n.y, -n.x) * r;
    return d / total;
  }

  // Comet profile: soft head, long tail, no hard edge anywhere on the loop.
  float comet(float behind, float decay) {
    return exp(-behind * decay) * smoothstep(0.0, 0.06, behind) + exp(-(1.0 - behind) * 60.0) * (1.0 - smoothstep(0.0, 0.06, behind));
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    // Everything lives outside the shell and dies out before the canvas edge.
    float outside = smoothstep(-0.5, 1.0, d);
    float fade = 1.0 - smoothstep(uBleed * 0.55, uBleed - 1.0, d);
    float u = along(vPx, uHalf - uRadius, uRadius);
    float away = max(d, 0.0);

    // Corona hugging the outline, leaning towards the pointer.
    float lean = 0.7 + 0.5 * smoothstep(1.4, 0.0, distance(vPx / uHalf, uPointer));
    float corona = exp(-away / (3.0 + 7.0 * uEnergy)) * (0.1 + 0.6 * uEnergy * uEnergy) * lean;

    // Travelling light with a tail; loading carries a second, fainter one opposite.
    float behind = fract(uHead - u);
    float tail = comet(behind, 6.0) + uTwin * 0.6 * comet(fract(uHead + 0.5 - u), 8.0);
    float trace = (exp(-abs(d - 4.0) * 0.8) + exp(-abs(d - 4.0) / 6.0) * 0.5) * tail * uTrace;

    // Two energy shells around the button, drawn in when pressed, broken into slow arcs.
    float pull = 1.0 - 0.55 * uCompress;
    float lit = smoothstep(0.45, 1.0, uEnergy);
    float arcsA = 0.25 + 0.75 * pow(0.5 + 0.5 * cos((u * 2.0 - uHead) * 6.2831853), 3.0);
    float arcsB = 0.25 + 0.75 * pow(0.5 + 0.5 * cos((u * 3.0 + uHead) * 6.2831853), 3.0);
    float shells = lit * (exp(-abs(d - 6.0 * pull) * 1.3) * 0.55 * arcsA + exp(-abs(d - 12.0 * pull) * 1.3) * 0.3 * arcsB);

    // Success closes one full ring.
    float ring = (exp(-abs(d - 5.0) * 1.1) + exp(-abs(d - 5.0) / 4.0) * 0.3) * uRing;

    // Press and success send a wave outwards in the shape of the button.
    float wave = d - uRipple * uBleed * 0.85;
    float ripple = exp(-wave * wave / 8.0) * (1.0 - uRipple) * step(0.001, uRipple);

    float alpha = clamp(corona + trace + shells + ring + ripple * 0.8, 0.0, 1.0) * outside * fade;
    gl_FragColor = vec4(uHalo, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/**
 * One effect instance on the shared stage. Frames are requested only while something is moving; at rest
 * (idle, hover held, success, disabled) the last frame stays on the canvas.
 */
export function createEnergyCoreView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): EnergyCoreView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uEnergy: { value: 0.45 },
    uCompress: { value: 0 },
    uHead: { value: 0 },
    uTrace: { value: 0 },
    uRing: { value: 0 },
    uRipple: { value: 0 },
    uTwin: { value: 0 },
    uBleed: { value: 1 },
    uHalo: { value: new THREE.Vector3() },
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

  let input: EnergyInput = { state: "idle", hover: false, pressed: false, disabled: false };
  let bleed = 0;
  let radius = 999;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);
  // One-shot progress values, 0..1; 1 means finished.
  let sweep = 1;
  let ripple = 1;
  let burst = 1;
  // Spring for the press: compress quickly, return with a small overshoot.
  let compress = 0;
  let velocity = 0;
  let spin = 0;
  let spinTarget = 0;
  let loading = 0;
  let settled = 0;
  let energy = uniforms.uEnergy.value;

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

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const busy = input.state === "loading" && !input.disabled;
    const done = input.state === "success" && !input.disabled;
    const hot = input.hover && !input.disabled && input.state === "idle";
    const energyTo = input.disabled ? 0.14 : busy || input.pressed ? 1 : hot ? 0.9 : done ? 0.7 : 0.45;

    energy = approach(energy, energyTo, dt, timing.panel);
    loading = approach(loading, busy ? 1 : 0, dt, timing.panel);
    settled = approach(settled, done ? 1 : 0, dt, timing.panel);
    uniforms.uPointer.value.set(
      approach(uniforms.uPointer.value.x, target.x, dt, timing.panel),
      approach(uniforms.uPointer.value.y, target.y, dt, timing.panel),
    );

    const goal = input.pressed && !input.disabled ? 1 : 0;
    const seconds = dt / 1000;
    velocity += ((goal - compress) * 420 - velocity * (input.pressed ? 40 : 15)) * seconds;
    compress += velocity * seconds;
    if (Math.abs(goal - compress) < 0.004 && Math.abs(velocity) < 0.05) {
      compress = goal;
      velocity = 0;
    }

    sweep = Math.min(1, sweep + dt / (timing.reveal * 1.6));
    ripple = Math.min(1, ripple + dt / (timing.reveal * 1.1));
    burst = Math.min(1, burst + dt / (timing.reveal * 1.4));

    if (busy) {
      spin += dt / (timing.reveal * 2.4);
      spinTarget = spin;
    } else {
      spin = approach(spin, spinTarget, dt, timing.reveal * 0.6);
    }

    const eased = 1 - (1 - sweep) ** 3;
    uniforms.uHead.value = busy ? (spin * 0.8) % 1 : eased * 1.15;
    uniforms.uTrace.value = busy ? loading : sweep < 1 && !input.disabled ? Math.sin(Math.PI * sweep) ** 0.5 : 0;
    uniforms.uTwin.value = loading;
    uniforms.uRing.value = settled * 0.55 + (burst < 1 ? (1 - burst) * 0.6 : 0);
    uniforms.uRipple.value = ripple < 1 ? ripple : burst < 1 ? burst : 0;
    uniforms.uEnergy.value = energy;
    uniforms.uCompress.value = compress;

    return (
      busy ||
      energy !== energyTo ||
      loading !== (busy ? 1 : 0) ||
      settled !== (done ? 1 : 0) ||
      uniforms.uPointer.value.x !== target.x ||
      uniforms.uPointer.value.y !== target.y ||
      compress !== goal ||
      sweep < 1 ||
      ripple < 1 ||
      burst < 1 ||
      Math.abs(spin - spinTarget) > 0.002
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
      const previous = input;
      input = next;
      if (!next.disabled && next.state === "idle" && next.hover && !previous.hover) {
        sweep = 0;
        spinTarget += 0.5;
      }
      if (next.pressed && !previous.pressed && !next.disabled) {
        ripple = 0;
      }
      if (next.state !== previous.state) {
        sweep = 1;
        burst = 1;
        if (next.state === "success") {
          burst = 0;
          ripple = 1;
        }
      }
      view.invalidate();
    },
    point(x, y) {
      target.set(x, y);
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = nextBleed;
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(halo) {
      uniforms.uHalo.value.set(halo[0] ?? 0, halo[1] ?? 0, halo[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
