import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface AssemblyInput {
  state: string;
  hover: boolean;
  disabled: boolean;
}

export interface AssemblyView {
  apply(input: AssemblyInput): void;
  /** Half the host box width, in CSS pixels. */
  shape(half: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const COUNT = 28;
const ease = (t: number): number => 1 - (1 - t) ** 3;
/** Stable pseudo-random value per fragment, so every run assembles the same way. */
const noise = (i: number, salt: number): number => {
  const v = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453;
  return v - Math.floor(v);
};

/** A point on a square outline of half-size h, `u` in 0..1, with the outward direction's angle. */
function outline(u: number, h: number): [number, number, number] {
  const side = Math.floor(u * 4) % 4;
  const k = ((u * 4) % 1) * 2 - 1;
  if (side === 0) return [k * h, h, 0];
  if (side === 1) return [h, -k * h, -Math.PI / 2];
  if (side === 2) return [-k * h, -h, Math.PI];
  return [-h, k * h, Math.PI / 2];
}

/**
 * Triangular fragments on the shared stage. Checked: they converge from far out into a broken frame
 * around the box. Indeterminate: they gather into two horizontal bars at its sides. Unchecked: they
 * disperse and vanish. Frames are requested only while something is moving.
 */
export function createAssemblyView(
  canvas: HTMLCanvasElement,
  timing: { reveal: number },
  onStatus: (status: StageStatus) => void,
): AssemblyView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  camera.position.z = 10;

  const shard = new THREE.BufferGeometry();
  shard.setAttribute("position", new THREE.Float32BufferAttribute([0, 1, 0, -0.8, -0.6, 0, 0.8, -0.6, 0], 3));
  const material = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, side: THREE.DoubleSide });
  const mesh = new THREE.InstancedMesh(shard, material, COUNT);
  mesh.frustumCulled = false;
  scene.add(mesh);

  let input: AssemblyInput = { state: "unchecked", hover: false, disabled: false };
  let started = false;
  let half = 11;
  // 0..1 progress of the current move; 1 means finished.
  let progress = 1;
  const from = new Float32Array(COUNT * 4); // x, y, rotation, scale
  const now = new Float32Array(COUNT * 4);
  const dummy = new THREE.Object3D();

  const target = (i: number): [number, number, number, number] => {
    const a = noise(i, 1);
    const size = 2 + noise(i, 2) * 1.8;
    if (input.state === "checked") {
      // Two loose rings: a tight frame and a few outliers.
      const outlier = i % 4 === 0;
      const [x, y, angle] = outline((i + 0.5) / COUNT, half + (outlier ? 9 + a * 3 : 4.5 + a * 1.5));
      return [x, y, angle + (noise(i, 3) - 0.5) * 1.2, outlier ? size * 0.7 : size];
    }
    if (input.state === "indeterminate") {
      const side = i % 2 ? 1 : -1;
      const slot = Math.floor(i / 2);
      // Spaced shards pointing outwards, shrinking with distance. The right bar is short: the label starts there.
      const shown = slot < (side > 0 ? 2 : 3);
      return [side * (half + 5 + Math.min(slot, 3) * 5.5), 0, (side * -Math.PI) / 2, shown ? 3.4 - slot * 0.7 : 0];
    }
    // Unchecked: scattered and invisible; hovering draws a faint cloud closer.
    const angle = (i / COUNT) * Math.PI * 2 + a;
    const radius = half + (input.hover ? 5 + a * 7 : 12 + a * 6);
    const visible = input.hover && !input.disabled && i % 2 === 0;
    return [Math.cos(angle) * radius, Math.sin(angle) * radius, angle * 2, visible ? size * 0.7 : 0];
  };

  const place = (): void => {
    for (let i = 0; i < COUNT; i++) {
      const goal = target(i);
      // Each fragment starts a little later than the one before it.
      const delay = noise(i, 4) * 0.3;
      const t = ease(Math.min(1, Math.max(0, (progress - delay) / (1 - delay))));
      for (let k = 0; k < 4; k++) now[i * 4 + k] = from[i * 4 + k]! + (goal[k]! - from[i * 4 + k]!) * t;
      // A curved path: a sideways offset that is zero at both ends.
      const swirl = Math.sin(Math.PI * t) * 5;
      const angle = (i / COUNT) * Math.PI * 2;
      dummy.position.set(now[i * 4]! - Math.sin(angle) * swirl, now[i * 4 + 1]! + Math.cos(angle) * swirl, 0);
      dummy.rotation.z = now[i * 4 + 2]!;
      // Fragments in flight stay visible even when their destination is invisible.
      const flight = goal[3]! === 0 && from[i * 4 + 3]! === 0 ? 0 : Math.sin(Math.PI * t) * 1.2;
      dummy.scale.setScalar(Math.max(0.0001, now[i * 4 + 3]! + flight));
      dummy.updateMatrix();
      mesh.setMatrixAt(i, dummy.matrix);
    }
    mesh.instanceMatrix.needsUpdate = true;
    material.opacity = input.disabled ? 0.3 : 0.9;
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    progress = Math.min(1, progress + dt / (timing.reveal * 1.4));
    place();
    return progress < 1;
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
    },
    onStatus,
  });

  return {
    apply(next) {
      const moved = next.state !== input.state || next.hover !== input.hover;
      input = next;
      if (!started) {
        // The first look is the resting one: no assembly on mount.
        started = true;
        for (let i = 0; i < COUNT; i++) {
          from.set(target(i), i * 4);
          now.set(target(i), i * 4);
        }
        progress = 1;
      } else if (moved) {
        from.set(now);
        progress = 0;
      }
      view.invalidate();
    },
    shape(nextHalf) {
      half = nextHalf;
      view.invalidate();
    },
    color(rgb) {
      material.color.setRGB(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0, THREE.SRGBColorSpace);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      mesh.dispose();
      disposeObject3D(scene);
    },
  };
}
