import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface SurfaceShape {
  /** How far the canvas extends past the panel, CSS pixels. */
  bleed: number;
  radius: number;
  side: string;
  /** Trigger centre along the facing edge, from the panel's left or top. */
  arrow: number;
  /** Distance between panel and trigger. */
  gap: number;
}

export interface OrbitView {
  open(next: boolean): void;
  shape(next: SurfaceShape): void;
  colors(tint: readonly number[]): void;
  dispose(): void;
}

/** Distance of the orbit track from the panel edge. */
const ORBIT = 14;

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
  uniform vec2 uHalf, uFoot, uOut, uMarker, uDepth;
  uniform vec2 uTrail[6];
  uniform float uRadius, uGap, uForm, uBleed, uOrbit;
  uniform vec3 uTint;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }
  float band(float d, float width) {
    return 1.0 - smoothstep(width - 0.6, width + 0.6, abs(d));
  }
  float disc(vec2 p, float r) {
    return 1.0 - smoothstep(r - 0.7, r + 0.7, length(p));
  }
  float segment(vec2 p, vec2 a, vec2 b) {
    vec2 ab = b - a;
    return length(p - a - ab * clamp(dot(p - a, ab) / max(dot(ab, ab), 0.001), 0.0, 1.0));
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float outside = smoothstep(-0.4, 0.8, d);

    // Shallow 3D panel: a back plate offset behind the host, with its side faces and edge.
    vec2 depth = uDepth * uForm;
    float back = roundBox(vPx - depth, uHalf, uRadius);
    float slab = min(min(back, roundBox(vPx - depth * 0.66, uHalf, uRadius)), roundBox(vPx - depth * 0.33, uHalf, uRadius));
    float plate = (1.0 - smoothstep(-0.6, 0.6, slab)) * 0.18 + band(back, 0.8) * 0.65;

    // Faint orbit track, the marker and its trail.
    float track = band(roundBox(vPx, uHalf + uOrbit, uRadius + uOrbit), 0.5) * 0.3;
    float trail = 0.0;
    for (int i = 0; i < 6; i++) {
      float k = 1.0 - float(i) / 6.0;
      trail = max(trail, disc(vPx - uTrail[i], 3.2 * k) * 0.7 * k);
    }
    float l = length(vPx - uMarker);
    float marker = max(disc(vPx - uMarker, 4.0), band(l - 7.5, 0.7) * 0.75);
    marker = max(marker, exp(-max(l - 4.0, 0.0) / 5.0) * 0.3);

    // Anchor tether: from the panel edge, through the marker's home, to a node at the trigger.
    vec2 end = uFoot + uOut * (uGap - 5.0) * uForm;
    float tether = band(segment(vPx, uFoot, end), 0.7) * 0.8;
    float node = disc(vPx - end, 2.6);

    float fade = 1.0 - smoothstep(uBleed - 5.0, uBleed - 1.0, d);
    float alpha = max(max(plate, track), max(max(trail, marker), max(tether, node)));
    gl_FragColor = vec4(uTint, clamp(alpha, 0.0, 1.0) * outside * fade * clamp(uForm * 1.4, 0.0, 1.0));
  }
`;

/** One surface on the shared stage. Frames run only while it forms, folds or the marker laps. */
export function createOrbitView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): OrbitView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;
  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uFoot: { value: new THREE.Vector2(0, 1) },
    uOut: { value: new THREE.Vector2(0, 1) },
    uMarker: { value: new THREE.Vector2() },
    uTrail: { value: Array.from({ length: 6 }, () => new THREE.Vector2()) },
    uDepth: { value: new THREE.Vector2(9, -9) },
    uRadius: { value: 1 },
    uGap: { value: 32 },
    uForm: { value: 0 },
    uBleed: { value: 40 },
    uOrbit: { value: ORBIT },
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

  let shape: SurfaceShape = { bleed: 40, radius: 16, side: "bottom", arrow: 0, gap: 32 };
  let width = 0;
  let height = 0;
  let isOpen = false;
  let form = 0;
  let lap = 0;

  // The orbit is a rounded rectangle: straight runs and quarter arcs, clockwise from the top left.
  const track = () => {
    const half = uniforms.uHalf.value;
    const r = uniforms.uRadius.value + ORBIT;
    const x = Math.max(0, half.x + ORBIT - r);
    const y = Math.max(0, half.y + ORBIT - r);
    const arc = (Math.PI / 2) * r;
    return { r, x, y, arc, total: 4 * x + 4 * y + 4 * arc };
  };
  const point = (distance: number, out: THREE.Vector2): void => {
    const { r, x, y, arc, total } = track();
    let s = ((distance % total) + total) % total;
    const runs = [2 * x, arc, 2 * y, arc, 2 * x, arc, 2 * y, arc];
    let i = 0;
    while (i < 7 && s > (runs[i] ?? 0)) s -= runs[i++] ?? 0;
    const a = s / r;
    if (i === 0) out.set(-x + s, y + r);
    else if (i === 1) out.set(x + r * Math.sin(a), y + r * Math.cos(a));
    else if (i === 2) out.set(x + r, y - s);
    else if (i === 3) out.set(x + r * Math.cos(a), -y - r * Math.sin(a));
    else if (i === 4) out.set(x - s, -y - r);
    else if (i === 5) out.set(-x - r * Math.sin(a), -y - r * Math.cos(a));
    else if (i === 6) out.set(-x - r, -y + s);
    else out.set(-x - r * Math.cos(a), y + r * Math.sin(a));
  };
  /** Orbit distance of the point facing the trigger. The side names where the panel sits. */
  const home = (): number => {
    const { x, y, arc } = track();
    const foot = uniforms.uFoot.value;
    const fx = Math.max(-x, Math.min(foot.x, x));
    const fy = Math.max(-y, Math.min(foot.y, y));
    if (shape.side === "top") return 2 * x + arc + 2 * y + arc + (x - fx);
    if (shape.side === "left") return 2 * x + arc + (y - fy);
    if (shape.side === "right") return 4 * x + 2 * y + 3 * arc + (fy + y);
    return fx + x;
  };
  const move = (): void => {
    const { total } = track();
    const at = home() - total * Math.pow(1 - lap, 3);
    point(at, uniforms.uMarker.value);
    // The trail shortens as the marker settles.
    const spread = 42 * (1 - lap);
    uniforms.uTrail.value.forEach((v, i) => point(at - ((i + 1) / 6) * spread, v));
  };

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - shape.bleed);
    const hy = Math.max(1, height / 2 - shape.bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uBleed.value = Math.max(1, shape.bleed);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    uniforms.uGap.value = shape.gap;
    // Y points up in the scene, down in CSS. The trigger is opposite the placement side.
    const x = shape.arrow - hx;
    const y = hy - shape.arrow;
    const foot = uniforms.uFoot.value;
    const out = uniforms.uOut.value;
    if (shape.side === "top") {
      foot.set(x, -hy);
      out.set(0, -1);
    } else if (shape.side === "left") {
      foot.set(hx, y);
      out.set(1, 0);
    } else if (shape.side === "right") {
      foot.set(-hx, y);
      out.set(-1, 0);
    } else {
      foot.set(x, hy);
      out.set(0, 1);
    }
    // The depth leans away from the trigger.
    uniforms.uDepth.value.set(shape.side === "left" ? -9 : 9, shape.side === "top" ? 9 : -9);
    surface.scale.set(width, height, 1);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
    move();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const goal = isOpen ? 1 : 0;
    form += (goal - form) * (1 - Math.exp(-dt / (timing.panel * (isOpen ? 0.9 : 0.4))));
    if (Math.abs(goal - form) < 0.004) form = goal;
    if (isOpen) lap = Math.min(1, lap + dt / (timing.reveal * 2.4));
    uniforms.uForm.value = form;
    move();
    return form !== goal || (isOpen && lap < 1);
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
      if (next && !isOpen) lap = 0;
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
