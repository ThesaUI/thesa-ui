import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface GlyphInput {
  on: boolean;
  hover: boolean;
  pressed: boolean;
  disabled: boolean;
}

export interface GlyphMechanismView {
  /** Current host attributes plus hover/focus. */
  apply(input: GlyphInput): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

// Units are CSS pixels around a 48px button; the whole mechanism scales with the canvas.
const SIZE = 96;
const TEETH = 12;
const SPARKS = 18;
const TAU = Math.PI * 2;

function gearShape(outer: number, inner: number, tooth: number): THREE.Shape {
  const shape = new THREE.Shape();
  const steps = TEETH * 12;
  for (let i = 0; i <= steps; i++) {
    const r = outer + ((i % 12) / 12 < 0.45 ? tooth : 0);
    const a = (i / steps) * TAU;
    if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
    else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  const hole = new THREE.Path();
  hole.absarc(0, 0, inner, 0, TAU, true);
  shape.holes.push(hole);
  return shape;
}

function arcShape(inner: number, outer: number, from: number, length: number): THREE.Shape {
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, from, from + length, false);
  shape.absarc(0, 0, inner, from + length, from, true);
  return shape;
}

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One effect instance on the shared stage. Frames are requested only while something is moving. */
export function createGlyphMechanismView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): GlyphMechanismView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-SIZE / 2, SIZE / 2, SIZE / 2, -SIZE / 2, -500, 500);
  camera.position.z = 200;

  const material = (opacity: number): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });
  const face = material(0.5);
  const side = material(0.9);
  const bracket = material(0.85);
  const bracketSide = material(0.4);
  const spark = material(0);

  const rig = new THREE.Group();
  scene.add(rig);

  const extrude = (shape: THREE.Shape | THREE.Shape[], depth: number): THREE.ExtrudeGeometry =>
    new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 40 });

  const gear = new THREE.Mesh(extrude(gearShape(30, 27, 4), 7), [face, side]);
  gear.position.z = -10;
  rig.add(gear);

  const brackets = new THREE.Mesh(
    extrude([0, 1, 2].map((i) => arcShape(38, 40, (i / 3) * TAU, TAU / 6)), 5),
    [bracket, bracketSide],
  );
  brackets.position.z = 2;
  rig.add(brackets);

  const dot = new THREE.CircleGeometry(1.7, 8);
  const sparks = Array.from({ length: SPARKS }, () => {
    const mesh = new THREE.Mesh(dot, spark);
    mesh.visible = false;
    scene.add(mesh);
    return mesh;
  });

  let input: GlyphInput = { on: false, hover: false, pressed: false, disabled: false };
  let started = false;
  let turn = 0;
  let turnTarget = 0;
  let open = 0;
  let compress = 0;
  let velocity = 0;
  let burst = 1;

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const openTo = input.disabled ? 0 : input.hover ? 1 : input.on ? 0.55 : 0;
    turn = approach(turn, turnTarget, dt, reveal * 0.3);
    open = approach(open, openTo, dt, reveal * 0.25);

    const goal = input.pressed && !input.disabled ? 1 : 0;
    const seconds = dt / 1000;
    velocity += ((goal - compress) * 420 - velocity * (input.pressed ? 40 : 14)) * seconds;
    compress += velocity * seconds;
    if (Math.abs(goal - compress) < 0.004 && Math.abs(velocity) < 0.05) {
      compress = goal;
      velocity = 0;
    }
    burst = Math.min(1, burst + dt / (reveal * 1.3));

    // The tilt shows the extruded sides; it deepens while the mechanism is open.
    rig.rotation.set(-0.38 - 0.2 * open, 0.22 + 0.2 * open, 0);
    rig.scale.setScalar(1 + 0.05 * open - 0.13 * compress);
    gear.rotation.z = turn;
    brackets.rotation.z = -turn * 1.5 + 0.5;
    brackets.position.z = 2 + 8 * open - 8 * compress;

    const dim = input.disabled ? 0.3 : 1;
    face.opacity = (input.on ? 0.75 : 0.4 + 0.2 * open) * dim;
    side.opacity = 0.9 * dim;
    bracket.opacity = (0.55 + 0.4 * open) * dim;
    bracketSide.opacity = 0.35 * dim;

    const eased = 1 - (1 - burst) ** 3;
    spark.opacity = 1 - burst ** 2;
    sparks.forEach((mesh, i) => {
      mesh.visible = burst < 1;
      const a = (i / SPARKS) * TAU + turnTarget;
      const r = 28 + eased * (i % 2 ? 18 : 12);
      mesh.position.set(Math.cos(a) * r, Math.sin(a) * r, 20);
      mesh.scale.setScalar(1 - 0.6 * burst);
    });

    return turn !== turnTarget || open !== openTo || compress !== goal || burst < 1;
  };

  // createStageView reports the first status before it returns, so nothing here depends on `view`.
  const view = createStageView(canvas, { scene, camera, update, onStatus });

  return {
    apply(next) {
      const previous = input;
      input = next;
      // The first call only sets the resting look.
      if (started && !next.disabled) {
        if (next.hover && !previous.hover) turnTarget += TAU / TEETH;
        if (next.on !== previous.on) {
          turnTarget += (next.on ? 1 : -1) * (TAU / 4);
          burst = 0;
        } else if (previous.pressed && !next.pressed) {
          turnTarget += TAU / TEETH;
          burst = 0;
        }
      }
      started = true;
      view.invalidate();
    },
    color(rgb) {
      for (const m of [face, side, bracket, bracketSide, spark]) {
        m.color.setRGB(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0, THREE.SRGBColorSpace);
      }
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
