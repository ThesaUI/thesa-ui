import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface SlideInput {
  open: boolean;
  side: string;
  dragging: boolean;
}

export interface SpatialSlideView {
  apply(input: SlideInput): void;
  /** Pointer position along the edge, 0..1 from the top or left; null returns to rest. */
  point(along: number | null): void;
  colors(tint: readonly number[]): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// x runs outward from the panel edge (0) to the canvas limit (1); y runs along the edge.
const SEAM = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uTint;
  uniform float uHead, uEnergy, uReach;
  void main() {
    float away = vUv.x * uReach;
    float ends = smoothstep(0.02, 0.12, vUv.y) * (1.0 - smoothstep(0.88, 0.98, vUv.y));
    float near = exp(-pow((vUv.y - uHead) * 4.5, 2.0));
    float line = exp(-max(away - 2.0, 0.0) * 1.1) * (0.4 + 0.6 * near);
    float glow = exp(-away / (7.0 + 16.0 * near)) * (0.06 + 0.42 * near) * uEnergy;
    float fade = 1.0 - smoothstep(0.7, 1.0, vUv.x);
    gl_FragColor = vec4(uTint, clamp(line + glow, 0.0, 1.0) * ends * fade);
  }
`;

// A side face: it narrows as it recedes, with a lit far edge.
const PLANE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uTint;
  uniform float uHead, uAlpha, uDepth, uReach;
  void main() {
    float x = vUv.x * uReach / max(uDepth, 0.001);
    if (x > 1.0) discard;
    float inset = 0.03 + x * 0.08;
    float inside = smoothstep(inset, inset + 0.006, vUv.y) * smoothstep(inset, inset + 0.006, 1.0 - vUv.y);
    float rim = smoothstep(1.0 - 2.0 / max(uDepth, 2.0), 1.0, x);
    float near = exp(-pow((vUv.y - uHead) * 3.5, 2.0));
    float alpha = uAlpha * (0.6 + 0.4 * (1.0 - x) + near * 0.8) + rim * (uAlpha + 0.45 * near);
    gl_FragColor = vec4(uTint, clamp(alpha, 0.0, 1.0) * inside);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

const REST = 0.3;
// Rotation that takes local +x to "away from the panel".
const TURN: Record<string, number> = { right: Math.PI, left: 0, bottom: Math.PI / 2, top: -Math.PI / 2 };
// Sides whose rotation keeps uv.y running the other way from the screen's top-or-left origin.
const FLIPPED: Record<string, boolean> = { left: true, bottom: true };

/** One effect on the shared stage. Frames are requested only while something moves. */
export function createSpatialSlideView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): SpatialSlideView {
  const scene = new THREE.Scene();
  // Unit space: the group is rotated, so one scene serves all four edges.
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -10, 10);
  const group = new THREE.Group();
  scene.add(group);

  const tint = { value: new THREE.Vector3() };
  const head = { value: REST };
  const reach = { value: 1 };
  const energy = { value: 0.8 };

  const add = (fragmentShader: string, uniforms: Record<string, THREE.IUniform>, order: number): void => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(1, 1),
      new THREE.ShaderMaterial({
        vertexShader: VERTEX,
        fragmentShader,
        uniforms,
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    );
    mesh.renderOrder = order;
    group.add(mesh);
  };
  const planes = [
    { share: 0.8, alpha: 0.09 },
    { share: 0.42, alpha: 0.18 },
  ].map((plane, order) => {
    const depth = { value: 0 };
    add(PLANE, { uTint: tint, uHead: head, uReach: reach, uDepth: depth, uAlpha: { value: plane.alpha } }, order);
    return { share: plane.share, depth };
  });
  add(SEAM, { uTint: tint, uHead: head, uReach: reach, uEnergy: energy }, 2);

  let input: SlideInput = { open: false, side: "right", dragging: false };
  let unfold = 0;
  let run = 1;
  let aim: number | null = null;
  let lift = 0.8;
  let position = REST;

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    group.rotation.z = TURN[input.side] ?? Math.PI;
    const horizontal = input.side === "left" || input.side === "right";
    reach.value = Math.max(1, horizontal ? canvas.clientWidth : canvas.clientHeight);

    const unfoldTo = input.open ? 1 : 0;
    unfold = approach(unfold, unfoldTo, dt, timing.reveal * 0.3);
    run = Math.min(1, run + dt / (timing.reveal * 2));
    const liftTo = input.dragging ? 1.4 : aim === null ? 0.8 : 1.1;
    lift = approach(lift, liftTo, dt, timing.panel);
    energy.value = lift;

    const rest = aim ?? REST;
    position = run < 1 ? -0.1 + (rest + 0.1) * (1 - (1 - run) ** 3) : approach(position, rest, dt, timing.panel);
    head.value = FLIPPED[input.side] ? 1 - position : position;

    for (const plane of planes) {
      plane.depth.value = reach.value * plane.share * unfold * (input.dragging ? 1.15 : 1);
    }
    return unfold !== unfoldTo || run < 1 || lift !== liftTo || position !== rest;
  };

  const view = createStageView(canvas, { scene, camera, update, onStatus });

  return {
    apply(next) {
      if (next.open && !input.open) run = 0;
      input = next;
      view.invalidate();
    },
    point(along) {
      aim = along;
      view.invalidate();
    },
    colors(rgb) {
      tint.value.set(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
