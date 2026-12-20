import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface SlideInput {
  open: boolean;
  side: string;
  dragging: boolean;
}

export interface SpatialSlideView {
  apply(input: SlideInput): void;
  /** Calibrated outer edge bleed along the opening edge, in CSS pixels. */
  shape(bleed: number): void;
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

// vUv.x = 0 at the outer edge of the 8px bleed; edgePx = 0 at the drawer's opening inner edge.
const SURFACE = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec3 uTint;
  uniform float uHead, uEnergy, uUnfold, uVelocity, uSpan, uBleed, uTone;

  void main() {
    float span = max(uSpan, 1.0);
    float edgePx = vUv.x * span - uBleed;
    float along = vUv.y;

    // Softly feathered ends so both the 8px edge glow and slipstream taper gracefully into corners.
    float ends = smoothstep(0.0, 0.13, along) * (1.0 - smoothstep(0.87, 1.0, along));

    // Cursor-reactive optical focal head gliding along the opening edge.
    float near = exp(-pow((along - uHead) * 3.2, 2.0));

    // Flush interior: aerodynamic luminous slipstream & velocity wake stretching inward during slide.
    float inPx = max(edgePx, 0.0);
    float inside = smoothstep(-0.75, 0.65, edgePx);
    float wakeReach = mix(24.0, 128.0, clamp(uVelocity, 0.0, 1.0));
    float slipDecay = exp(-inPx / wakeReach);
    float streamBands = 0.55 + 0.45 * sin((along - uHead) * 14.0 + inPx * 0.065);
    float slipstream = slipDecay * (0.045 + 0.095 * near + 0.085 * uVelocity * streamBands) * uEnergy * inside;

    // Crisp 1px optical edge rim right on the drawer's opening edge (edgePx = 0).
    float rim = exp(-abs(edgePx) / 1.35) * (0.14 + 0.16 * near + 0.08 * uVelocity) * uEnergy;

    // Crisp 8px outer edge glow along the opening edge, fading smoothly to 0.0 before uBleed.
    float outPx = max(-edgePx, 0.0);
    float outside = 1.0 - smoothstep(-0.65, 0.75, edgePx);
    float bleedMax = max(uBleed, 1.0);
    float outerFade = 1.0 - smoothstep(bleedMax * 0.48, bleedMax - 0.6, outPx);
    float outerGlow = exp(-outPx / 2.6) * outerFade * (0.14 + 0.12 * near + 0.09 * uVelocity) * uEnergy * outside;

    float alpha = clamp((slipstream + rim + outerGlow) * ends * uUnfold * uTone, 0.0, 0.36);
    gl_FragColor = vec4(uTint, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

const REST = 0.34;
// Rotation so local vUv.x = 0 lies outside the drawer's opening edge (pointing into the viewport):
// right drawer -> opening edge is left (0 rad); left drawer -> opening edge is right (PI);
// bottom drawer -> opening edge is top (-PI/2); top drawer -> opening edge is bottom (+PI/2).
const TURN: Record<string, number> = { right: 0, left: Math.PI, bottom: -Math.PI / 2, top: Math.PI / 2 };
const FLIPPED: Record<string, boolean> = { right: true, top: true };

/** One effect on the shared stage. Frames are requested only while something moves. */
export function createSpatialSlideView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): SpatialSlideView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, -10, 10);
  const group = new THREE.Group();
  scene.add(group);

  const uniforms = {
    uTint: { value: new THREE.Vector3() },
    uHead: { value: REST },
    uEnergy: { value: 0.82 },
    uUnfold: { value: 0 },
    uVelocity: { value: 0 },
    uSpan: { value: 320 },
    uBleed: { value: 8 },
    uTone: { value: 1 },
  };

  const mesh = new THREE.Mesh(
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
  group.add(mesh);

  let input: SlideInput = { open: false, side: "right", dragging: false };
  let bleed = 8;
  let unfold = 0;
  let run = 1;
  let aim: number | null = null;
  let lift = 0.82;
  let velocity = 0;
  let position = REST;

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    group.rotation.z = TURN[input.side] ?? 0;
    const horizontal = input.side === "left" || input.side === "right";
    uniforms.uSpan.value = Math.max(1, horizontal ? canvas.clientWidth : canvas.clientHeight);
    uniforms.uBleed.value = bleed;

    const unfoldTo = input.open ? 1 : 0;
    unfold = approach(unfold, unfoldTo, dt, timing.reveal * 0.28);
    run = Math.min(1, run + dt / (timing.reveal * 1.45));

    const slideBurst = run < 1 ? Math.sin(Math.PI * run) * (1 - run * 0.25) : 0;
    const velocityTo = input.dragging ? 0.85 : slideBurst;
    velocity = approach(velocity, velocityTo, dt, timing.panel * 0.65);

    const liftTo = input.dragging ? 1.25 : aim === null ? 0.78 : 1.08;
    lift = approach(lift, liftTo, dt, timing.panel);

    const rest = aim ?? REST;
    position = run < 1 ? -0.05 + (rest + 0.05) * (1 - (1 - run) ** 3) : approach(position, rest, dt, timing.panel);

    uniforms.uUnfold.value = unfold;
    uniforms.uEnergy.value = lift;
    uniforms.uVelocity.value = velocity;
    uniforms.uHead.value = FLIPPED[input.side] ? 1 - position : position;

    return unfold !== unfoldTo || run < 1 || lift !== liftTo || velocity !== velocityTo || position !== rest;
  };

  const view = createStageView(canvas, { scene, camera, update, onStatus });

  return {
    apply(next) {
      if (next.open && !input.open) run = 0;
      input = next;
      view.invalidate();
    },
    shape(nextBleed) {
      bleed = Math.max(0, nextBleed);
      view.invalidate();
    },
    point(along) {
      aim = along;
      view.invalidate();
    },
    colors(rgb) {
      const r = rgb[0] ?? 0;
      const g = rgb[1] ?? 0;
      const b = rgb[2] ?? 0;
      uniforms.uTint.value.set(r, g, b);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.56 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
