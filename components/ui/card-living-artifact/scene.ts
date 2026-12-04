import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface ArtifactInput {
  /** Pointer over the card or keyboard focus inside it. */
  active: boolean;
  pressed: boolean;
}

export interface LivingArtifactView {
  apply(input: ArtifactInput): void;
  /** Pointer position over the card, -1..1 on both axes (y up). */
  point(x: number, y: number): void;
  /** Sizes in CSS pixels: how far the canvas extends past the card, and the card's corner radius. */
  shape(bleed: number, radius: number): void;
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
  uniform vec2 uHalf, uPointer;
  uniform float uRadius, uEnergy, uCompress, uHead, uRipple, uBleed, uStrength;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Position along the outline, 0..1 clockwise, so distances on the rim are even.
  float along(vec2 p, vec2 s, float r) {
    vec2 c = clamp(p, -s, s);
    vec2 n = p - c;
    if (dot(n, n) < 1e-4) {
      vec2 e = s - abs(p);
      n = e.x < e.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    }
    float arc = r * 1.5707963;
    float total = 4.0 * (s.x + s.y) + 4.0 * arc;
    bool flatX = abs(n.x) < 1e-3;
    bool flatY = abs(n.y) < 1e-3;
    float d;
    if (flatX && n.y > 0.0) d = c.x + s.x;
    else if (n.x > 0.0 && n.y > 0.0 && !flatY) d = 2.0 * s.x + atan(n.x, n.y) * r;
    else if (flatY && n.x > 0.0) d = 2.0 * s.x + arc + (s.y - c.y);
    else if (n.x > 0.0 && n.y < 0.0) d = 2.0 * s.x + arc + 2.0 * s.y + atan(-n.y, n.x) * r;
    else if (flatX) d = 2.0 * s.x + 2.0 * arc + 2.0 * s.y + (s.x - c.x);
    else if (n.x < 0.0 && n.y < 0.0 && !flatY) d = 4.0 * s.x + 2.0 * arc + 2.0 * s.y + atan(-n.x, -n.y) * r;
    else if (flatY) d = 4.0 * s.x + 3.0 * arc + 2.0 * s.y + (c.y + s.y);
    else d = 4.0 * s.x + 3.0 * arc + 4.0 * s.y + atan(n.y, -n.x) * r;
    return d / total;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    // Everything lives outside the card and dies out before the canvas edge.
    float outside = smoothstep(-0.5, 1.0, d);
    float fade = 1.0 - smoothstep(uBleed * 0.6, uBleed - 1.0, d);
    float u = along(vPx, uHalf - uRadius, uRadius);
    float away = max(d, 0.0);
    float press = 1.0 - 0.8 * uCompress;

    // Thickness: the card's own outline repeated further back, sliding away from the pointer.
    vec2 shift = (-uPointer * 9.0 * uEnergy + vec2(0.0, -4.0)) * press;
    float slabs = 0.0;
    for (int i = 1; i <= 3; i++) {
      float k = float(i);
      float s = roundBox(vPx - shift * k * 0.75, uHalf + k * 0.6 * uEnergy, uRadius + k * 0.6);
      float edge = exp(-abs(s) * 1.5) * (0.34 - 0.085 * k);
      float face = (1.0 - smoothstep(-0.5, 0.5, s)) * 0.035;
      slabs += (edge + face) * (0.6 + 0.4 * uEnergy);
    }

    // The hidden edge light: its place on the rim, measured the short way round.
    float gap = abs(fract(u - uHead + 0.5) - 0.5);
    float near = exp(-gap * gap * 260.0);
    float wide = exp(-gap * gap * 45.0);
    float rim = (exp(-abs(d - 1.5) * 1.1) * near + exp(-away / 5.0) * wide * 0.4
      + exp(-away / 16.0) * wide * 0.22) * uEnergy;
    // A thin shell just off the surface, visible only near the light.
    float shell = exp(-abs(d - 7.0 * press) * 1.4) * wide * uEnergy * 0.45;

    // A faint contact line, so the object already reads as solid at rest.
    float contact = exp(-away / 4.0) * 0.07;

    // A press sends one wave outwards in the shape of the card.
    float wave = d - uRipple * uBleed * 0.85;
    float ripple = exp(-wave * wave / 7.0) * (1.0 - uRipple) * step(0.001, uRipple);

    float outer = clamp(slabs + rim + shell + contact + ripple * 0.65, 0.0, 1.0) * outside * fade;

    // The material itself: warped strata that unfurl from the top-right corner. They move only while
    // the card is being opened or the pointer travels, never on their own.
    vec2 from = vPx - uHalf - uPointer * 14.0 * uEnergy;
    float dist = length(from * vec2(0.85, 1.1));
    float angle = atan(from.y, from.x);
    float flow = uEnergy * 1.6 + (uPointer.x * 0.5 + uPointer.y * 0.35);
    float warp = sin(angle * 5.0 + flow * 2.0) * 8.0 + sin(angle * 11.0 - flow * 3.0 + dist * 0.025) * 4.0;
    float reach = length(uHalf) * mix(0.9, 1.75, uEnergy);
    float mask = 1.0 - smoothstep(reach * 0.25, reach, dist);
    float phase = (dist + warp) * 0.36 - flow * 5.0;
    float strata = pow(0.5 + 0.5 * cos(phase), 14.0);
    float bands = 0.5 + 0.5 * cos(phase * 0.25 + 1.2);
    float bloom = exp(-dist * dist / (reach * reach * 0.16));
    float inner = (strata * (0.08 + 0.1 * uEnergy) + bands * (0.02 + 0.05 * uEnergy)) * mask
      + bloom * (0.08 + 0.16 * uEnergy);
    inner += ripple * 0.18;
    // Calmer towards the bottom-left, where the reading starts.
    inner *= mix(0.45, 1.0, smoothstep(-1.0, 0.7, (vPx.x / uHalf.x + vPx.y / uHalf.y) * 0.5));
    inner *= 1.0 - smoothstep(-1.0, 0.5, d);

    float alpha = clamp((outer + inner) * uStrength, 0.0, 1.0);
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/**
 * One effect instance on the shared stage. Frames are requested only while something is moving; at
 * rest and while hover is held still the last frame stays on the canvas.
 */
export function createLivingArtifactView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): LivingArtifactView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uEnergy: { value: 0 },
    uCompress: { value: 0 },
    uHead: { value: 0 },
    uRipple: { value: 0 },
    uBleed: { value: 1 },
    uStrength: { value: 1 },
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

  let input: ArtifactInput = { active: false, pressed: false };
  let bleed = 0;
  let radius = 0;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);
  const corner = { x: 1, y: 1 };
  let head = 0;
  let headTarget = 0;
  let ripple = 1;
  let energy = 0;
  let compress = 0;
  let velocity = 0;

  /** Middle of the aimed corner on the outline, 0..1 clockwise from the start of the top edge. */
  const cornerAt = (): number => {
    const { x: hx, y: hy } = uniforms.uHalf.value;
    const r = uniforms.uRadius.value;
    const top = 2 * (hx - r);
    const side = 2 * (hy - r);
    const arc = (Math.PI / 2) * r;
    const total = 2 * top + 2 * side + 4 * arc || 1;
    let d: number;
    if (corner.y > 0) d = corner.x > 0 ? top + arc / 2 : 2 * top + 2 * side + 3.5 * arc;
    else d = corner.x > 0 ? top + side + 1.5 * arc : 2 * top + side + 2.5 * arc;
    return d / total;
  };

  const retarget = (): void => {
    // The short way round the rim.
    headTarget = head + ((((cornerAt() - head) % 1) + 1.5) % 1) - 0.5;
  };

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
    retarget();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const energyTo = input.active || input.pressed ? 1 : 0;
    energy = approach(energy, energyTo, dt, timing.panel);
    head = approach(head, headTarget, dt, timing.panel * 0.8);
    uniforms.uPointer.value.set(
      approach(uniforms.uPointer.value.x, target.x, dt, timing.panel),
      approach(uniforms.uPointer.value.y, target.y, dt, timing.panel),
    );

    const goal = input.pressed ? 1 : 0;
    const seconds = dt / 1000;
    velocity += ((goal - compress) * 420 - velocity * (input.pressed ? 40 : 15)) * seconds;
    compress += velocity * seconds;
    if (Math.abs(goal - compress) < 0.004 && Math.abs(velocity) < 0.05) {
      compress = goal;
      velocity = 0;
    }
    ripple = Math.min(1, ripple + dt / (timing.reveal * 1.3));

    uniforms.uEnergy.value = energy;
    uniforms.uHead.value = ((head % 1) + 1) % 1;
    uniforms.uCompress.value = compress;
    uniforms.uRipple.value = ripple < 1 ? ripple : 0;

    return (
      energy !== energyTo ||
      head !== headTarget ||
      uniforms.uPointer.value.x !== target.x ||
      uniforms.uPointer.value.y !== target.y ||
      compress !== goal ||
      ripple < 1
    );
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
    apply(next) {
      const previous = input;
      input = next;
      if (next.active && !previous.active && energy < 0.05) {
        // From dark, the light enters from a quarter turn behind the corner.
        head = cornerAt() - 0.25;
        retarget();
      }
      if (next.pressed && !previous.pressed) ripple = 0;
      view.invalidate();
    },
    point(x, y) {
      target.set(x, y);
      if (x !== 0 || y !== 0) {
        corner.x = x >= 0 ? 1 : -1;
        corner.y = y >= 0 ? 1 : -1;
        retarget();
      }
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = nextBleed;
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(ink) {
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      uniforms.uInk.value.set(r, g, b);
      // Dark ink on a light page reads heavier than light on dark (readTokenColor is 0..1).
      uniforms.uStrength.value = (r + g + b) / 3 < 0.5 ? 0.75 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
