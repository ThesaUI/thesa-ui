import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface ArrivalView {
  /** The host's data-state. Always the source of truth for the resting look. */
  apply(state: string): void;
  /** Pointer position relative to the dialog, -1..1 (y up). Shifts the depth frames. */
  point(x: number, y: number): void;
  /** CSS pixels: how far the canvas extends past the dialog, and its corner radius. */
  shape(bleed: number, radius: number): void;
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
  uniform vec2 uHalf, uPointer;
  uniform float uRadius, uArrive, uWave, uBleed;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float body = roundBox(vPx, uHalf, uRadius);
    // Nothing is painted over the panel, and everything dies out before the canvas edge.
    float outside = smoothstep(-0.5, 1.0, body);
    vec2 edge = uHalf + uBleed - abs(vPx);
    float fade = smoothstep(0.0, uBleed * 0.3, min(edge.x, edge.y));

    // Three planes behind the panel. Each opens from the centre point a little after the one before,
    // sits lower and wider the deeper it is, and leans against the pointer.
    float frames = 0.0;
    for (int i = 1; i <= 3; i++) {
      float k = float(i);
      float t = clamp(uArrive * 1.6 - (k - 1.0) * 0.3, 0.0, 1.0);
      float open = 1.0 - pow(1.0 - t, 3.0);
      float grow = k * uBleed * 0.2;
      vec2 size = (uHalf + vec2(grow, grow * 0.55)) * max(open, 0.02);
      vec2 offset = (vec2(0.0, -k * 2.5) - uPointer * k * 3.5) * open;
      vec2 p = vPx - offset;
      // A slight keystone makes the deeper edges recede.
      p.x *= 1.0 + 0.025 * k * (p.y / max(uHalf.y, 1.0));
      float d = roundBox(p, size, min(uRadius + grow * 0.5, min(size.x, size.y)));
      // Light catches the corners; the middle of each side stays quieter.
      vec2 n = abs(p) / max(size, vec2(1.0));
      float corner = 0.45 + 0.55 * smoothstep(0.9, 1.9, n.x + n.y);
      float line = exp(-abs(d) * 1.3) + 0.22 * exp(-abs(d) / 5.0);
      frames += line * corner * (0.95 - 0.22 * k) * min(1.0, t * 4.0);
    }

    // Soft atmosphere hugging the panel.
    float halo = exp(-max(body, 0.0) / 14.0) * 0.2 * uArrive;

    // The point of light, brightest as the frames leave it.
    float flare = sin(3.14159265 * clamp(uArrive, 0.0, 1.0));
    float spark = flare * (exp(-length(vPx) / 22.0) + 0.7 * exp(-abs(vPx.y) / 2.0 - abs(vPx.x) / (uHalf.x * 0.7)));

    // Confirm: one wave outwards in the panel's shape.
    float w = body - uWave * uBleed * 0.9;
    float wave = exp(-w * w / 14.0) * (1.0 - uWave) * step(0.001, uWave);

    float around = clamp(frames + halo + wave, 0.0, 1.0) * outside;
    float alpha = clamp(around + spark * (1.0 - uArrive * uArrive), 0.0, 1.0) * fade;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One instance on the shared stage. Frames are requested only while something is moving. */
export function createArrivalView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): ArrivalView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uArrive: { value: 0 },
    uWave: { value: 0 },
    uBleed: { value: 1 },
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

  let state = "closed";
  let bleed = 0;
  let radius = 0;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);
  let arrive = 0;
  let wave = 1;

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
    const leaving = state === "closing" || state === "closed";
    const goal = leaving ? 0 : 1;
    // Linear travel; the shader eases each plane. Leaving is quicker than arriving.
    const step = dt / (leaving ? timing.panel * 1.4 : timing.reveal * 1.6);
    arrive = leaving ? Math.max(0, arrive - step) : Math.min(1, arrive + step);
    wave = Math.min(1, wave + dt / (timing.reveal * 1.1));
    const pointer = uniforms.uPointer.value;
    pointer.set(
      approach(pointer.x, target.x, dt, timing.panel),
      approach(pointer.y, target.y, dt, timing.panel),
    );
    uniforms.uArrive.value = arrive;
    uniforms.uWave.value = wave < 1 ? wave : 0;
    return arrive !== goal || wave < 1 || pointer.x !== target.x || pointer.y !== target.y;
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
      if (next !== state) {
        // A new arrival, and anything after a closed dialog, starts from the point.
        if (next === "opening" || next === "closed") {
          arrive = 0;
          wave = 1;
        }
        if (next === "confirmed") wave = 0;
        state = next;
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
