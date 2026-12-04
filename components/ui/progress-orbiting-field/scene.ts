import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface FieldInput {
  state: string;
  circular: boolean;
  ratio: number;
}

export interface OrbitingFieldView {
  apply(input: FieldInput): void;
  /** Size of the track in CSS pixels. */
  shape(width: number, height: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const TRAIL = 150;
const SATELLITES = 4;
const COUNT = TRAIL + SATELLITES + 1;
const TAU = Math.PI * 2;

const VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_PointSize = aSize * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    float core = 1.0 - smoothstep(0.35, 0.6, d);
    float glow = (1.0 - smoothstep(0.3, 1.0, d)) * 0.45;
    gl_FragColor = vec4(uColor, max(core, glow) * vAlpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.001 ? to : next;
};

/** Point at u (0..1) on a capsule of half straight length `a` and radius `r`, clockwise from the top left. */
function capsule(u: number, a: number, r: number): [number, number] {
  const flat = 2 * a;
  const cap = Math.PI * r;
  let d = u * (2 * flat + 2 * cap);
  if (d < flat) return [d - a, r];
  d -= flat;
  if (d < cap) return [a + Math.sin(d / r) * r, Math.cos(d / r) * r];
  d -= cap;
  if (d < flat) return [a - d, -r];
  d -= flat;
  return [-a - Math.sin(d / r) * r, -Math.cos(d / r) * r];
}

/**
 * One field on the shared stage. It keeps rendering only while the task runs or something is still
 * settling; complete, error and canceled rest on their last frame.
 */
export function createOrbitingFieldView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): OrbitingFieldView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const positions = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const alphas = new Float32Array(COUNT);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
  const uniforms = { uColor: { value: new THREE.Vector3() }, uScale: { value: 1 } };
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);

  let input: FieldInput = { state: "indeterminate", circular: false, ratio: 0 };
  let trackW = 1;
  let trackH = 1;
  let head = 0;
  let lock = 0;
  let spin = 0;
  let loop = 0.3;
  let burst = 1;
  let started = false;

  const put = (i: number, x: number, y: number, size: number, alpha: number): void => {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    sizes[i] = size;
    alphas[i] = alpha;
  };

  /** Point at u along the track, pushed `off` pixels away from the track's centre line. */
  const along = (u: number, off: number): [number, number] => {
    if (!input.circular) return [(u - 0.5) * trackW, off];
    // The ring's centre line sits at 90% of the half size.
    const r = (Math.min(trackW, trackH) / 2) * 0.9 + off;
    return [Math.sin(u * TAU) * r, Math.cos(u * TAU) * r];
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const unknown = input.state === "indeterminate";
    const running = unknown || input.state === "loading";
    const done = input.state === "complete";
    const stopped = !running && !done;

    if (running) spin += dt / (reveal * 1.8);
    if (unknown) loop = (loop + dt / (reveal * 4)) % 1;
    // A stopped task jumps to its value; nothing keeps travelling.
    head = stopped ? input.ratio : unknown ? 0 : approach(head, input.ratio, dt, reveal * 0.4);
    const arrived = done && head > 0.98;
    lock = done ? approach(lock, arrived ? 1 : 0, dt, reveal * 0.4) : 0;
    if (arrived) burst = Math.min(1, burst + dt / (reveal * 1.6));

    // Distance of the orbit from the centre line; the winding tightens as the task nears completion.
    const near = unknown ? 0 : head * head;
    const amp = (input.circular ? 16 : trackH / 2 + 12) * (1 - 0.4 * near);
    const turns = input.circular ? 7 : Math.max(3, trackW / 80);
    const tip = unknown ? loop : head;
    const length = unknown ? 0.34 : head;

    for (let i = 0; i < TRAIL; i++) {
      const f = i / (TRAIL - 1); // 0 at the tail, 1 at the head
      let u = tip - (1 - f) * length;
      // An unknown task loops: the circle wraps, the line fades through its ends.
      if (unknown) u = ((u % 1) + 1) % 1;
      const phase = u * turns * TAU - spin * TAU * 0.5 + (i % 2 === 0 ? 0 : Math.PI);
      const depth = Math.cos(phase);
      const off = input.circular ? amp * 0.8 + Math.sin(phase) * amp * 0.4 : Math.sin(phase) * amp;
      let [x, y] = along(u, off);
      let size = 4.5 + depth * 1.6 + f * 2;
      let alpha = (0.25 + 0.7 * f) * (0.8 + 0.2 * depth);
      if (unknown && !input.circular) alpha *= Math.min(1, Math.min(u, 1 - u) * 10);
      if (!unknown && head < 0.005) alpha = 0;
      if (stopped) {
        // Broken, still segments mark a path that ended early.
        alpha = i % 14 < 8 ? 0.7 : 0;
        size = 5;
      }
      if (lock > 0) {
        const v = i / TRAIL;
        const [lx, ly] = input.circular ? along(v, 13) : capsule(v, trackW / 2 - trackH / 2, trackH / 2 + 9);
        x += (lx - x) * lock;
        y += (ly - y) * lock;
        // A wide line needs bigger dots to stay a closed path.
        size += (Math.max(4.5, trackW / 55) - size) * lock;
        alpha += (0.9 - alpha) * lock;
      }
      put(i, x, y, size, alpha);
    }

    // The energy object: a core just outside the tip with satellites on a tilted orbit.
    const gap = input.circular ? 13 : trackH / 2 + 8;
    const [hx, hy] = along(tip, input.circular ? gap : 0);
    const edge = unknown && !input.circular ? Math.min(1, Math.min(tip, 1 - tip) * 10) : 1;
    const live = running ? edge : 0;
    put(TRAIL, hx, hy, input.circular ? 20 : 30, live * 0.85);
    for (let s = 0; s < SATELLITES; s++) {
      const a = spin * TAU + (s / SATELLITES) * TAU;
      const reach = (input.circular ? 12 : trackH / 2 + 13) * (1 - 0.35 * near);
      put(TRAIL + 1 + s, hx + Math.cos(a) * reach * 0.6, hy + Math.sin(a) * reach, 6 + Math.cos(a) * 2, live * 0.9);
    }

    // Confirmation: the locked outline swells once.
    const swell = burst < 1 ? Math.sin(Math.PI * burst) : 0;
    points.scale.set(1 + swell * (input.circular ? 0.1 : 0.012), 1 + swell * (input.circular ? 0.1 : 0.45), 1);

    for (const name of ["position", "aSize", "aAlpha"]) geometry.getAttribute(name).needsUpdate = true;

    return running || (done && (head !== input.ratio || lock !== 1 || burst < 1));
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
      // Points are sized in device pixels, so they follow CSS zoom like the stage canvas does.
      const zoom = (canvas as HTMLCanvasElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
      uniforms.uScale.value = Math.min(2, window.devicePixelRatio || 1) * zoom;
    },
    onStatus,
  });

  return {
    apply(next) {
      if (!started) {
        // Mounting already complete shows the locked form without travel or pulse.
        head = next.ratio;
        if (next.state === "complete") lock = 1;
        started = true;
      } else if (next.state !== input.state) {
        burst = next.state === "complete" ? 0 : 1;
        // A restarted task begins from zero instead of unwinding.
        if (input.state === "complete") head = 0;
      }
      input = next;
      view.invalidate();
    },
    shape(w, h) {
      trackW = Math.max(1, w);
      trackH = Math.max(1, h);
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
