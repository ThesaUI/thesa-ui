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
  /** Sizes in CSS pixels: bleed around the card and corner radius. */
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
  uniform float uRadius, uEnergy, uCompress, uHead, uRipple, uBleed, uStrength, uFlow;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Perimeter coordinate 0..1 clockwise from top-left straight edge.
  float along(vec2 p, vec2 s, float r) {
    vec2 c = clamp(p, -s, s);
    vec2 n = p - c;
    if (dot(n, n) < 1e-4) {
      vec2 e = s - abs(p);
      n = e.x < e.y ? vec2(sign(p.x), 0.0) : vec2(0.0, sign(p.y));
    }
    float arc = r * 1.5707963;
    float total = max(4.0 * (s.x + s.y) + 4.0 * arc, 1.0);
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
    float inside = 1.0 - smoothstep(-0.9, 0.5, d);
    float outside = smoothstep(-0.4, 0.8, d);
    float away = max(d, 0.0);
    float outerFade = 1.0 - smoothstep(max(uBleed * 0.55, 2.0), max(uBleed - 1.4, 3.0), away);

    // Press ripple wave (drives both volumetric interior displacement and clean outer shockwave).
    float rippleActive = step(0.001, uRipple) * (1.0 - uRipple);
    vec2 rippleOrigin = uPointer * uHalf * 0.6;
    float rDist = length(vPx - rippleOrigin);
    float rRadius = uRipple * length(uHalf) * 1.45;
    float rBand = exp(-pow((rDist - rRadius) / 18.0, 2.0)) * rippleActive;

    // 1. INTERIOR: Flowing topographic liquid-silk wave strata unfurling from top-right.
    vec2 anchor = uHalf * vec2(0.92, 0.92) + uPointer * vec2(26.0, 22.0) * uEnergy;
    vec2 from = vPx - anchor;
    float dist = length(from * vec2(0.84, 1.12));
    float angle = atan(from.y, from.x);

    float flow = uFlow + uEnergy * 1.35 + (uPointer.x * 0.55 + uPointer.y * 0.4);
    float warp1 = sin(angle * 4.0 + flow * 1.4 + dist * 0.012) * 10.5;
    float warp2 = sin(angle * 9.0 - flow * 2.1 + dist * 0.024) * 4.8;
    float warp3 = cos(vPx.x * 0.022 - vPx.y * 0.018 + flow) * 3.2;
    float rippleWarp = rBand * 12.0;

    float reach = length(uHalf) * mix(1.05, 1.85, uEnergy);
    float fieldMask = 1.0 - smoothstep(reach * 0.18, reach, dist);
    float phase = (dist + warp1 + warp2 + warp3 - rippleWarp) * 0.34 - flow * 3.8;

    // Crisp liquid-silk contour ridges + smooth volumetric depth shading.
    float crest = pow(0.5 + 0.5 * cos(phase), 12.0);
    float subCrest = pow(0.5 + 0.5 * cos(phase * 0.5 + 0.8), 6.0);
    float silkBody = 0.5 + 0.5 * cos(phase * 0.25 + 1.15);
    float bloom = exp(-dist * dist / (reach * reach * 0.22));

    // Subtle cursor-tracking volumetric highlight.
    vec2 uv = vPx / max(uHalf, vec2(1.0));
    float ptrDist = length((uv - uPointer * 0.8) * vec2(0.9, 1.1));
    float ptrBloom = exp(-ptrDist * ptrDist * 2.6) * uEnergy;

    float inner =
      (crest * (0.11 + 0.14 * uEnergy) + subCrest * (0.035 + 0.055 * uEnergy) + silkBody * (0.02 + 0.045 * uEnergy)) * fieldMask
      + bloom * (0.07 + 0.12 * uEnergy)
      + ptrBloom * 0.09
      + rBand * 0.22;

    // Keep bottom-left typography razor-crisp and quiet.
    float readingQuiet = mix(0.42, 1.0, smoothstep(-1.0, 0.72, (uv.x + uv.y) * 0.5));
    inner *= readingQuiet;

    // Subtle 1px internal edge specular kiss near the comet.
    float u = along(vPx, max(uHalf - uRadius, vec2(0.0)), uRadius);
    float gap = abs(fract(u - uHead + 0.5) - 0.5);
    float nearHead = exp(-gap * gap * 260.0);
    float wideHead = exp(-gap * gap * 38.0);
    float innerRim = exp(-max(-d, 0.0) / 1.35) * (0.04 + 0.18 * wideHead * uEnergy);
    inner = (inner + innerRim) * inside;

    // 2. EXTERIOR: ONE razor-crisp cursor-tracking specular comet hugging the card rim (zero ghost slabs).
    float cometLine = exp(-abs(d - 1.15) * 1.45) * (nearHead * 0.92 + wideHead * 0.34);
    float cometHalo = exp(-away / 4.2) * wideHead * 0.32;
    float outerComet = (cometLine + cometHalo) * (0.18 + 0.82 * uEnergy) * (1.0 - 0.35 * uCompress);

    // Single clean outward shockwave on press, fading before the bleed edge.
    float outerWave = d - uRipple * max(uBleed - 3.5, 4.0);
    float outerRipple = exp(-outerWave * outerWave / 4.5) * rippleActive * 0.52;

    float outer = clamp(outerComet + outerRipple, 0.0, 0.95) * outside * outerFade;

    float alpha = clamp((inner + outer) * uStrength, 0.0, 0.95);
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/**
 * One effect instance on the shared stage. Frames are requested while pointer or ripple moves,
 * and while hovered/active so the topographic liquid strata stay subtly alive.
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
    uHead: { value: 0.14 },
    uRipple: { value: 0 },
    uBleed: { value: 14 },
    uStrength: { value: 1 },
    uFlow: { value: 0 },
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
  let bleed = 14;
  let radius = 0;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);
  let head = 0.14;
  let headTarget = 0.14;
  let ripple = 1;
  let energy = 0;
  let compress = 0;
  let velocity = 0;
  let flow = 0;

  /** Perimeter coordinate 0..1 clockwise closest to pointer (x, y in -1..1). */
  const perimeterAt = (px: number, py: number): number => {
    const { x: hx, y: hy } = uniforms.uHalf.value;
    const r = uniforms.uRadius.value;
    const sx = Math.max(0, hx - r);
    const sy = Math.max(0, hy - r);
    const arc = (Math.PI / 2) * r;
    const total = 4 * (sx + sy) + 4 * arc || 1;

    // Project pointer ray onto the rounded box boundary.
    const x = px * hx;
    const y = py * hy;
    const ax = Math.abs(px);
    const ay = Math.abs(py);
    let d: number;
    if (ay >= ax) {
      if (py >= 0) {
        d = Math.max(-sx, Math.min(sx, x)) + sx;
      } else {
        d = 2 * sx + 2 * arc + 2 * sy + (sx - Math.max(-sx, Math.min(sx, x)));
      }
    } else if (px >= 0) {
      d = 2 * sx + arc + (sy - Math.max(-sy, Math.min(sy, y)));
    } else {
      d = 4 * sx + 3 * arc + 2 * sy + (Math.max(-sy, Math.min(sy, y)) + sy);
    }
    return ((d / total) % 1 + 1) % 1;
  };

  const retarget = (px: number, py: number): void => {
    const next = perimeterAt(px, py);
    headTarget = head + ((((next - head) % 1) + 1.5) % 1) - 0.5;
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
    if (target.x !== 0 || target.y !== 0) retarget(target.x, target.y);
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const energyTo = input.active || input.pressed ? 1 : 0;
    energy = approach(energy, energyTo, dt, timing.panel);
    head = approach(head, headTarget, dt, timing.panel * 0.65);
    uniforms.uPointer.value.set(
      approach(uniforms.uPointer.value.x, target.x, dt, timing.panel),
      approach(uniforms.uPointer.value.y, target.y, dt, timing.panel),
    );

    if (energy > 0.01) {
      flow += (dt / 1000) * (0.28 + 0.42 * energy);
    }

    const goal = input.pressed ? 1 : 0;
    const seconds = dt / 1000;
    velocity += ((goal - compress) * 420 - velocity * (input.pressed ? 40 : 15)) * seconds;
    compress += velocity * seconds;
    if (Math.abs(goal - compress) < 0.004 && Math.abs(velocity) < 0.05) {
      compress = goal;
      velocity = 0;
    }
    ripple = Math.min(1, ripple + dt / (timing.reveal * 1.2));

    uniforms.uEnergy.value = energy;
    uniforms.uHead.value = ((head % 1) + 1) % 1;
    uniforms.uCompress.value = compress;
    uniforms.uRipple.value = ripple < 1 ? ripple : 0;
    uniforms.uFlow.value = flow;

    return (
      input.active ||
      input.pressed ||
      energy !== energyTo ||
      head !== headTarget ||
      uniforms.uPointer.value.x !== target.x ||
      uniforms.uPointer.value.y !== target.y ||
      compress !== goal ||
      ripple < 1
    );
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
      const previous = input;
      input = next;
      if (next.pressed && !previous.pressed) ripple = 0;
      view.invalidate();
    },
    point(x, y) {
      target.set(x, y);
      if (x !== 0 || y !== 0) retarget(x, y);
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = Math.max(0, nextBleed);
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(ink) {
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      uniforms.uInk.value.set(r, g, b);
      uniforms.uStrength.value = (r + g + b) / 3 < 0.5 ? 0.72 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
