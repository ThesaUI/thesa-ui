import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

/** The selected tab in CSS pixels, measured from the effect root's top left. */
export interface TabBox {
  left: number;
  width: number;
  top: number;
  height: number;
}

export interface ShiftingRailView {
  /** `travel` flows to the box; otherwise it snaps (layout and scroll changes). */
  target(box: TabBox, travel: boolean): void;
  colors(ink: readonly number[], shine: readonly number[]): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

// Coordinates: CSS pixels, origin at the canvas centre, y up.
const SURFACE = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uHalfSize;
  uniform float uX, uHalfW, uRailY, uTabH, uStretch, uTrail, uSplash, uFlow;
  uniform vec3 uInk, uShine;

  float capsule(vec2 p, float halfLen, float r) {
    p.x -= clamp(p.x, -halfLen, halfLen);
    return length(p) - r;
  }

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = vPx - vec2(uX, uRailY);
    float along = clamp(p.x / max(uHalfW, 1.0), -1.0, 1.0);
    // The surface ripples while it moves and calms as it lands.
    float wobble = sin(along * 5.0 + uFlow) * 2.2 * uStretch;
    float thick = 2.8 + 2.4 * uStretch + 0.9 * cos(along * 1.5708);
    float d = capsule(p - vec2(0.0, wobble), max(uHalfW - thick, 1.0), thick);

    // A drop trails behind and merges back into the strip.
    float drop = capsule(vec2(p.x - uTrail, p.y), 4.0, mix(-14.0, 3.5, min(1.0, abs(uTrail) / 20.0)));
    float h = clamp(0.5 + 0.5 * (drop - d) / 12.0, 0.0, 1.0);
    float body = mix(drop, d, h) - 12.0 * h * (1.0 - h);

    float metal = 1.0 - smoothstep(-0.6, 0.8, body);
    // Chrome banding: a bright reflection that slides with the flow.
    float band = exp(-pow((p.y - wobble - thick * 0.35) * 0.9, 2.0)) * (0.5 + 0.4 * sin(p.x * 0.07 - uFlow));
    vec3 color = mix(uInk, uShine, clamp(band, 0.0, 0.85));

    float halo = exp(-max(body, 0.0) / 6.0) * (0.24 + 0.2 * uStretch);
    // A second, fainter rail floats below: the depth of the strip.
    float echo = exp(-max(capsule(p - vec2(0.0, -10.0 + wobble * 0.4), uHalfW * 0.66, 0.8), 0.0) * 0.9) * 0.34;

    // Raised light behind the active label, spilling above the tab.
    vec2 t = vec2(p.x, p.y - uTabH * 0.5);
    float slab = roundBox(t, vec2(uHalfW, uTabH * 0.5 - 2.0), 10.0);
    float lift = (1.0 - smoothstep(-1.0, 1.0, slab)) * 0.08 * (1.0 - smoothstep(0.0, uTabH, p.y));

    // Landing: two beads of light run out of both ends along the rail.
    float live = step(0.001, uSplash) * (1.0 - uSplash);
    float run = abs(p.x) - uHalfW - uSplash * 44.0;
    float splash = exp(-run * run / 24.0 - p.y * p.y / 5.0) * live;
    float ring = capsule(p, uHalfW, 3.0) - uSplash * 16.0;
    float burst = exp(-ring * ring / 3.0) * live * 0.55;

    float glow = clamp(halo + echo + lift + splash + burst, 0.0, 1.0);
    float alpha = metal + glow * (1.0 - metal);
    vec2 edge = uHalfSize - abs(vPx);
    alpha *= smoothstep(0.0, 14.0, min(edge.x, edge.y));
    gl_FragColor = vec4(mix(uInk, color, metal), alpha);
  }
`;

/** One effect instance on the shared stage; frames only while the strip is moving or splashing. */
export function createShiftingRailView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): ShiftingRailView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalfSize: { value: new THREE.Vector2(1, 1) },
    uX: { value: 0 },
    uHalfW: { value: 0 },
    uRailY: { value: 0 },
    uTabH: { value: 44 },
    uStretch: { value: 0 },
    uTrail: { value: 0 },
    uSplash: { value: 0 },
    uFlow: { value: 0 },
    uInk: { value: new THREE.Vector3() },
    uShine: { value: new THREE.Vector3() },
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

  let box: TabBox | null = null;
  let width = 0;
  let height = 0;
  let x = 0;
  let velocity = 0;
  let half = 0;
  let trail = 0;
  let splash = 1;
  let moving = false;

  const goalX = (): number => (box ? box.left + box.width / 2 - width / 2 : 0);
  const goalHalf = (): number => (box ? Math.max(8, box.width / 2 - 6) : 0);

  const place = (): void => {
    if (!box) return;
    uniforms.uRailY.value = height / 2 - (box.top + box.height);
    uniforms.uTabH.value = box.height;
  };
  const snap = (): void => {
    x = trail = goalX();
    half = goalHalf();
    velocity = 0;
    moving = false;
  };
  const write = (): void => {
    uniforms.uX.value = x;
    uniforms.uHalfW.value = half;
    uniforms.uStretch.value = Math.min(1, Math.abs(velocity) / 500);
    uniforms.uTrail.value = trail - x;
    uniforms.uSplash.value = splash < 1 ? splash : 0;
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(32, rawDt || 16);
    const seconds = dt / 1000;
    const to = goalX();
    // Underdamped spring: a small overshoot reads as liquid settling.
    velocity += ((to - x) * 170 - velocity * 19) * seconds;
    x += velocity * seconds;
    const squeeze = 1 - 0.58 * Math.min(1, Math.abs(to - x) / 70);
    half += (goalHalf() * squeeze - half) * (1 - Math.exp(-dt / 55));
    trail += (x - trail) * (1 - Math.exp(-dt / 110));
    uniforms.uFlow.value += Math.abs(velocity) * seconds * 0.04;
    if (moving && Math.abs(to - x) < 6) {
      moving = false;
      splash = 0;
    }
    splash = Math.min(1, splash + dt / (reveal * 1.2));
    const rest =
      !moving &&
      splash >= 1 &&
      Math.abs(to - x) < 0.3 &&
      Math.abs(velocity) < 3 &&
      Math.abs(half - goalHalf()) < 0.3 &&
      Math.abs(trail - x) < 0.5;
    if (rest) snap();
    write();
    return !rest;
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      width = w;
      height = h;
      uniforms.uHalfSize.value.set(w / 2, h / 2);
      surface.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
      place();
      if (!moving) snap();
      write();
    },
    onStatus,
  });

  return {
    target(next, travel) {
      const first = box === null;
      box = next;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      place();
      if (first || !travel) {
        snap();
        splash = 1;
      } else moving = true;
      write();
      view.invalidate();
    },
    colors(ink, shine) {
      uniforms.uInk.value.set(ink[0] ?? 0, ink[1] ?? 0, ink[2] ?? 0);
      uniforms.uShine.value.set(shine[0] ?? 0, shine[1] ?? 0, shine[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
