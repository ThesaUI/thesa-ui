import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface HaloInput {
  presence: string;
  selected: boolean;
  /** Hover or keyboard focus. */
  active: boolean;
}

export interface OrbitHaloView {
  apply(input: HaloInput): void;
  /** Face radius in CSS pixels. */
  shape(radius: number): void;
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
  uniform float uFace, uEdge, uEnergy, uSelect, uSpin, uPulse, uBead, uDash, uDouble;
  uniform vec3 uInk;

  const float TAU = 6.2831853;

  float hash(float n) { return fract(sin(n * 91.7) * 4375.5); }

  void main() {
    float r = length(vPx);
    float outside = smoothstep(uFace + 0.5, uFace + 1.5, r);
    float fade = 1.0 - smoothstep(uEdge - 3.0, uEdge, r);
    float gap = uEdge - uFace;

    // Tilted ellipse that flattens into a concentric ring as selection closes. Its short axis stays
    // outside the face, so the portrait is never crossed.
    float c = cos(0.5), s = sin(0.5);
    vec2 p = mix(mat2(c, -s, s, c) * vPx, vPx, uSelect);
    vec2 axes = uFace + mix(vec2(gap * 0.7, gap * 0.22), vec2(max(5.0, gap * 0.2)), uSelect);
    float k = length(p / axes);
    float d = abs(k - 1.0) * r / max(k, 1e-3);
    float angle = fract(atan(p.y / axes.y, p.x / axes.x) / TAU);

    // The near side of the orbit is thicker and brighter than the far side.
    float depth = 0.5 - 0.5 * sin(angle * TAU);
    float width = mix(0.45 + 0.7 * depth, 1.2, uSelect);
    float line = 1.0 - smoothstep(width - 0.4, width + 0.7, d);
    float dashes = mix(1.0, smoothstep(-0.2, 0.2, sin(angle * TAU * 16.0)), uDash * (1.0 - uSelect));
    float orbit = line * dashes * (0.3 + 0.55 * depth) * (0.6 + 0.4 * uEnergy) * (1.0 - uSelect);
    float twin = (1.0 - smoothstep(0.3, 1.2, abs(d - 3.5))) * 0.55 * uDouble * (1.0 - uSelect);

    // Selection draws one solid stroke clockwise from the top, over a faint track.
    float turn = fract(0.25 - atan(vPx.y, vPx.x) / TAU);
    float drawn = line * uSelect * mix(0.2, 1.0, step(turn, uSelect * 1.001));

    // Travelling bead with a short tail.
    float behind = fract(uSpin - angle);
    float tail = exp(-behind * 14.0) * line * 0.9;
    float a = uSpin * TAU;
    vec2 q = axes * vec2(cos(a), sin(a));
    float bead = (1.0 - smoothstep(1.8, 3.0, distance(p, q))) + exp(-distance(p, q) * 0.45) * 0.4;
    float travel = (bead + tail) * uBead;

    // Sparse particle halo, brighter while active.
    float cell = floor(turn * 44.0);
    float pr = uFace + gap * (0.3 + 0.55 * hash(cell));
    float pa = (0.25 - (cell + 0.5) / 44.0) * TAU;
    vec2 pp = pr * vec2(cos(pa), sin(pa));
    float dust = (1.0 - smoothstep(0.5, 1.4, distance(vPx, pp))) * (0.25 + 0.75 * hash(cell + 7.0)) * uEnergy;

    // Depth rim just under the face, and one outward pulse on activation.
    float rim = exp(-abs(length(vPx + vec2(0.0, 2.5)) - uFace) * 0.9) * 0.3;
    float wave = r - mix(uFace, uEdge, uPulse);
    float pulse = exp(-wave * wave / 4.0) * (1.0 - uPulse) * step(0.001, uPulse) * 0.7;

    float alpha = clamp(max(max(orbit, drawn), twin) + travel + dust + rim + pulse, 0.0, 1.0) * outside * fade;
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One avatar on the shared stage. Frames are requested only while something is moving. */
export function createOrbitHaloView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): OrbitHaloView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uFace: { value: 24 },
    uEdge: { value: 40 },
    uEnergy: { value: 0.25 },
    uSelect: { value: 0 },
    uSpin: { value: 0.88 },
    uPulse: { value: 0 },
    uBead: { value: 0 },
    uDash: { value: 0 },
    uDouble: { value: 0 },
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

  let input: HaloInput = { presence: "none", selected: false, active: false };
  let started = false;
  // Progress 0..1 of the activation lap and pulse; 1 means finished.
  let lap = 1;
  let pulse = 1;

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const { presence } = input;
    const energyTo = input.active ? 1 : input.selected || presence === "online" ? 0.7 : presence === "offline" ? 0.05 : 0.35;
    const selectTo = input.selected ? 1 : 0;
    const beadTo = presence === "online" || input.active ? 1 : 0;
    uniforms.uEnergy.value = approach(uniforms.uEnergy.value, energyTo, dt, timing.panel);
    uniforms.uSelect.value = approach(uniforms.uSelect.value, selectTo, dt, timing.panel);
    uniforms.uBead.value = approach(uniforms.uBead.value, beadTo, dt, timing.panel);
    lap = Math.min(1, lap + dt / (timing.reveal * 2.4));
    pulse = Math.min(1, pulse + dt / (timing.reveal * 1.4));
    uniforms.uSpin.value = (0.88 + 1 - (1 - lap) ** 3) % 1;
    uniforms.uPulse.value = pulse < 1 ? pulse : 0;
    uniforms.uDash.value = presence === "away" || presence === "offline" ? 1 : 0;
    uniforms.uDouble.value = presence === "busy" ? 1 : 0;
    return (
      lap < 1 ||
      pulse < 1 ||
      uniforms.uEnergy.value !== energyTo ||
      uniforms.uSelect.value !== selectTo ||
      uniforms.uBead.value !== beadTo
    );
  };

  // createStageView reports the first status before it returns, so nothing here depends on `view`.
  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      uniforms.uEdge.value = Math.min(w, h) / 2;
      surface.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
    },
    onStatus,
  });

  return {
    apply(next) {
      const previous = input;
      input = next;
      const joined = next.presence !== previous.presence && next.presence !== "offline" && next.presence !== "none";
      if (joined || (next.active && !previous.active) || (next.selected && !previous.selected)) lap = 0;
      if (joined) pulse = 0;
      // A selection present at mount is already closed.
      if (!started && next.selected) uniforms.uSelect.value = 1;
      started = true;
      view.invalidate();
    },
    shape(radius) {
      uniforms.uFace.value = radius;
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
