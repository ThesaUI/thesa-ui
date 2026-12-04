import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface OrbitInput {
  checked: boolean;
  pressed: boolean;
  disabled: boolean;
}

export interface OrbitToggleView {
  apply(input: OrbitInput): void;
  /** Host size in CSS pixels. */
  shape(width: number, height: number): void;
  colors(thumb: readonly number[], orbit: readonly number[]): void;
  dispose(): void;
}

const SEGMENTS = 96;
const TRAIL = 14;
const TILT = -0.12;

/** One switch on the shared stage. Frames are requested only while a trip or a press is running. */
export function createOrbitToggleView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): OrbitToggleView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  scene.add(new THREE.AmbientLight(undefined, 1.9));
  const key = new THREE.DirectionalLight(undefined, 2.2);
  key.position.set(-1, 1.4, 1.2);
  scene.add(key);

  const thumb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 24, 18),
    new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.15 }),
  );
  scene.add(thumb);

  const flat = (opacity: number): THREE.MeshBasicMaterial =>
    new THREE.MeshBasicMaterial({ transparent: true, opacity, depthWrite: false });

  const orbit = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(
      Array.from({ length: SEGMENTS }, (_, i) => {
        const a = (i / SEGMENTS) * Math.PI * 2;
        return new THREE.Vector3(Math.cos(a), Math.sin(a), 0);
      }),
    ),
    new THREE.LineBasicMaterial({ transparent: true, opacity: 0.5 }),
  );
  orbit.rotation.z = TILT;
  scene.add(orbit);

  const dot = new THREE.CircleGeometry(1, 20);
  const satellite = new THREE.Mesh(dot, flat(1));
  const halo = new THREE.Mesh(dot, flat(0.18));
  const trail = Array.from({ length: TRAIL }, () => new THREE.Mesh(dot, flat(0)));
  scene.add(halo, satellite, ...trail);

  let input: OrbitInput = { checked: false, pressed: false, disabled: false };
  let started = false;
  let width = 56;
  let height = 32;
  // Trip progress 0..1, from the old thumb position to the new one (0 left, 1 right).
  let progress = 1;
  let from = 0;
  let position = 0;
  let press = 0;

  const place = (): void => {
    const goal = input.checked ? 1 : 0;
    const eased = 1 - (1 - progress) ** 3;
    position = from + (goal - from) * eased;
    const arc = progress < 1 ? Math.sin(Math.PI * eased) : 0;
    const travel = width - height;
    thumb.position.set(-travel / 2 + travel * position, arc * (input.checked ? 3 : -3), 0);
    thumb.scale.setScalar((height / 2 - 4) * (1 + arc * (input.checked ? 0.14 : -0.12) - press * 0.1));

    const rx = width / 2 + 12;
    const ry = height / 2 + 9;
    orbit.scale.set(rx, ry, 1);

    // The satellite rests at the end matching the state; it goes over the top on, under the bottom off.
    const side = input.checked ? 1 : -1;
    const point = (mesh: THREE.Mesh, at: number): void => {
      const angle = side * Math.PI * (1 - at);
      const px = Math.cos(angle) * rx;
      const py = Math.sin(angle) * ry;
      mesh.position.set(px * Math.cos(TILT) - py * Math.sin(TILT), px * Math.sin(TILT) + py * Math.cos(TILT), 20);
    };
    point(satellite, position);
    point(halo, position);
    satellite.scale.setScalar(input.checked ? 3.6 : 2.8);
    halo.scale.setScalar((input.checked ? 7.5 : 5) + arc * 3 + press * 3);
    halo.visible = !input.disabled;

    trail.forEach((mesh, i) => {
      const at = position - side * (i + 1) * 0.045;
      mesh.visible = progress < 1 && at >= 0 && at <= 1;
      if (!mesh.visible) return;
      point(mesh, at);
      mesh.scale.setScalar(3 * (1 - i / (TRAIL + 2)));
      mesh.material.opacity = 0.7 * (1 - i / TRAIL) * Math.min(1, (1 - progress) * 3);
    });
    orbit.material.opacity = input.disabled ? 0.2 : (input.checked ? 0.7 : 0.5) + arc * 0.3;
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    progress = Math.min(1, progress + dt / (input.checked ? timing.reveal : timing.panel * 2));
    const goal = input.pressed && !input.disabled ? 1 : 0;
    press += (goal - press) * (1 - Math.exp(-dt / (timing.panel / 3)));
    if (Math.abs(goal - press) < 0.01) press = goal;
    place();
    return progress < 1 || press !== goal;
  };

  // createStageView reports the first status before it returns, so nothing here depends on `view`.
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
      const changed = next.checked !== input.checked;
      input = next;
      if (!started || next.disabled) {
        // The first state, and any disabled one, is frozen in place.
        started = true;
        progress = 1;
        from = next.checked ? 1 : 0;
      } else if (changed) {
        from = position;
        progress = 0;
      }
      view.invalidate();
    },
    shape(w, h) {
      width = w;
      height = h;
      view.invalidate();
    },
    colors(thumbColor, orbitColor) {
      const set = (color: THREE.Color, c: readonly number[]): void => {
        color.setRGB(c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, THREE.SRGBColorSpace);
      };
      set(thumb.material.color, thumbColor);
      for (const mesh of [satellite, halo, ...trail]) set(mesh.material.color, orbitColor);
      set(orbit.material.color, orbitColor);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
