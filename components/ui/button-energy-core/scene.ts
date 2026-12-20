import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface EnergyInput {
  state: string;
  hover: boolean;
  pressed: boolean;
  disabled: boolean;
}

export interface EnergyCoreView {
  /** Current host attributes plus hover/focus. Always the source of truth for the resting look. */
  apply(input: EnergyInput): void;
  /** Pointer position inside the button, -1..1 on both axes (y up). */
  point(x: number, y: number): void;
  /** Sizes in CSS pixels: bleed around the button and corner radius. */
  shape(bleed: number, radius: number): void;
  colors(outer: readonly number[], inner: readonly number[]): void;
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
  uniform float uRadius, uBleed, uEnergy, uCompress, uHeadA, uHeadB, uComet, uTwin, uWave, uToneOuter, uToneInner;
  uniform vec3 uOuter, uInner;

  const float PI = 3.14159265359;
  const float HALF_PI = 1.57079632679;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Constant-speed normalized arc-length parameter [0, 1) clockwise around the rounded-box contour.
  float contourParam(vec2 p, vec2 b, float r) {
    vec2 s = max(b - r, vec2(0.0));
    float topLen = 2.0 * s.x;
    float sideLen = 2.0 * s.y;
    float arcLen = HALF_PI * r;
    float perim = max(2.0 * topLen + 2.0 * sideLen + 4.0 * arcLen, 1.0);

    float dist = 0.0;
    if (p.y >= s.y && abs(p.x) <= s.x) {
      // Top straight edge: left -> right
      dist = p.x + s.x;
    } else if (p.x > s.x && p.y > s.y) {
      // Top-right arc: angle HALF_PI -> 0
      vec2 c = p - vec2(s.x, s.y);
      float a = clamp(atan(c.y, c.x), 0.0, HALF_PI);
      dist = topLen + (HALF_PI - a) * r;
    } else if (p.x >= s.x && abs(p.y) <= s.y) {
      // Right straight edge: top -> bottom
      dist = topLen + arcLen + (s.y - p.y);
    } else if (p.x > s.x && p.y < -s.y) {
      // Bottom-right arc: angle 0 -> -HALF_PI
      vec2 c = p - vec2(s.x, -s.y);
      float a = clamp(atan(c.y, c.x), -HALF_PI, 0.0);
      dist = topLen + arcLen + sideLen + (-a) * r;
    } else if (p.y <= -s.y && abs(p.x) <= s.x) {
      // Bottom straight edge: right -> left
      dist = topLen + 2.0 * arcLen + sideLen + (s.x - p.x);
    } else if (p.x < -s.x && p.y < -s.y) {
      // Bottom-left arc: angle -HALF_PI -> -PI
      vec2 c = p - vec2(-s.x, -s.y);
      float a = atan(c.y, c.x);
      float delta = clamp(-HALF_PI - a, 0.0, HALF_PI);
      dist = 2.0 * topLen + 2.0 * arcLen + sideLen + delta * r;
    } else if (p.x <= -s.x && abs(p.y) <= s.y) {
      // Left straight edge: bottom -> top
      dist = 2.0 * topLen + 3.0 * arcLen + sideLen + (p.y + s.y);
    } else {
      // Top-left arc: angle PI -> HALF_PI
      vec2 c = p - vec2(-s.x, s.y);
      float a = atan(c.y, c.x);
      float delta = clamp(PI - a, 0.0, HALF_PI);
      dist = 2.0 * topLen + 3.0 * arcLen + 2.0 * sideLen + delta * r;
    }
    return fract(dist / perim);
  }

  // Anti-aliased orbital comet along contour parameter s with silky tapered tail.
  float cometArc(float s, float head, float dir, float tailLen, float d) {
    // Distance behind the leading head along travel direction.
    float behind = fract((head - s) * dir);
    float tailMask = smoothstep(tailLen, 0.0, behind);
    float tailProfile = pow(tailMask, 1.85);
    // Crisp anti-aliased leading nose so the head has zero harsh step.
    float nose = exp(-pow(min(behind, 1.0 - behind) * 28.0, 2.0));

    // Tight orbital core right along the outside edge (d ~ 0.9px) + soft bloom halo.
    float radialOffset = d - 0.95;
    float coreWidth = mix(0.65, 1.45, tailProfile);
    float core = exp(-pow(radialOffset / coreWidth, 2.0));
    float halo = exp(-pow((d - 1.4) / 3.8, 2.0)) * 0.32;

    float outside = smoothstep(-0.6, 0.55, d);
    return (core * (0.42 * tailProfile + 0.68 * nose) + halo * (tailProfile + 0.4 * nose)) * outside;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float bleedLimit = max(uBleed - 1.0, 1.0);
    float safeFade = smoothstep(bleedLimit, bleedLimit - 4.2, d);

    // 1. Orbital light comet racing smoothly around the pill contour (twin counter-rotating on loading).
    float s = contourParam(vPx, uHalf, uRadius);
    float cometA = cometArc(s, uHeadA, 1.0, 0.30, d);
    float cometB = cometArc(s, uHeadB, -1.0, 0.26, d) * uTwin;
    float orbit = (cometA + cometB) * uComet * safeFade;

    // 2. Crisp expanding liquid shockwave on click / success fading cleanly to 0.0 before 15px.
    float waveLive = step(0.001, uWave) * step(uWave, 0.999);
    float ang = atan(vPx.y, vPx.x);
    float liquidRipple = sin(ang * 4.0 + uWave * 7.0) * 0.42 + cos(ang * 3.0 - uWave * 5.0) * 0.28;
    float wavePos = mix(0.6, min(bleedLimit - 1.6, 13.4), 1.0 - pow(1.0 - uWave, 2.2));
    float waveWidth = mix(1.05, 2.15, uWave);
    float waveBand = exp(-pow((d - (wavePos + liquidRipple * uWave)) / waveWidth, 2.0));
    float waveFade = (1.0 - smoothstep(0.18, 1.0, uWave)) * smoothstep(-0.4, 0.7, d);
    float shockwave = waveBand * waveFade * waveLive * safeFade * 0.78;

    // 3. Inward magnetic glow compression on press (strictly interior to the pill face).
    float inside = 1.0 - smoothstep(-0.8, 0.45, d);
    vec2 uv = vPx / max(uHalf, vec2(1.0));
    vec2 delta = uv - uPointer * 0.65;
    float focusSpot = exp(-dot(delta * vec2(0.85, 1.15), delta * vec2(0.85, 1.15)) * 2.4);
    float innerPinch = exp(-max(-d, 0.0) / 5.5) * uCompress * 0.26;
    float innerGlow = (focusSpot * (0.04 + 0.09 * uEnergy + 0.16 * uCompress) + innerPinch) * inside;

    float outerAlpha = clamp((orbit * 0.92 + shockwave) * uToneOuter, 0.0, 0.96);
    float innerAlpha = clamp(innerGlow * uToneInner, 0.0, 0.34);

    float totalAlpha = clamp(outerAlpha + innerAlpha, 0.0, 0.96);
    if (totalAlpha <= 0.002) {
      gl_FragColor = vec4(0.0);
      return;
    }

    vec3 color = (uOuter * outerAlpha + uInner * innerAlpha) / max(outerAlpha + innerAlpha, 0.001);
    gl_FragColor = vec4(color, totalAlpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/**
 * One effect instance on the shared stage. Frames are requested only while something is moving;
 * at rest (idle, disabled) the last frame stays cleanly on the canvas.
 */
export function createEnergyCoreView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): EnergyCoreView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uRadius: { value: 1 },
    uBleed: { value: 16 },
    uEnergy: { value: 0 },
    uCompress: { value: 0 },
    uHeadA: { value: 0 },
    uHeadB: { value: 0.5 },
    uComet: { value: 0 },
    uTwin: { value: 0 },
    uWave: { value: 0 },
    uToneOuter: { value: 1 },
    uToneInner: { value: 1 },
    uOuter: { value: new THREE.Vector3(1, 1, 1) },
    uInner: { value: new THREE.Vector3(0, 0, 0) },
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

  let input: EnergyInput = { state: "idle", hover: false, pressed: false, disabled: false };
  let bleed = 16;
  let radius = 999;
  let width = 0;
  let height = 0;
  const target = new THREE.Vector2(0, 0);

  let energy = 0;
  let cometVis = 0;
  let twin = 0;
  let compress = 0;
  let velocity = 0;
  let headA = 0.08;
  let headB = 0.58;
  let wave = 1;

  const layout = (): void => {
    const hx = Math.max(1, width / 2 - bleed);
    const hy = Math.max(1, height / 2 - bleed);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uRadius.value = Math.max(0, Math.min(radius, hx, hy));
    uniforms.uBleed.value = bleed;
    surface.scale.set(width, height, 1);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const seconds = dt / 1000;
    const busy = input.state === "loading" && !input.disabled;
    const done = input.state === "success" && !input.disabled;
    const hot = input.hover && !input.disabled && input.state === "idle";

    const energyTo = input.disabled ? 0 : busy || input.pressed ? 1 : hot ? 0.9 : done ? 0.55 : 0;
    const cometTo = input.disabled ? 0 : busy ? 1 : hot ? 0.92 : 0;
    const twinTo = busy ? 1 : 0;

    energy = approach(energy, energyTo, dt, timing.panel);
    cometVis = approach(cometVis, cometTo, dt, timing.panel * 0.9);
    twin = approach(twin, twinTo, dt, timing.panel);

    uniforms.uPointer.value.set(
      approach(uniforms.uPointer.value.x, target.x, dt, timing.panel),
      approach(uniforms.uPointer.value.y, target.y, dt, timing.panel),
    );

    // Tactile press compression spring.
    const goal = input.pressed && !input.disabled ? 1 : 0;
    velocity += ((goal - compress) * 440 - velocity * (input.pressed ? 38 : 16)) * seconds;
    compress += velocity * seconds;
    if (Math.abs(goal - compress) < 0.004 && Math.abs(velocity) < 0.05) {
      compress = goal;
      velocity = 0;
    }

    // Smooth continuous orbit while hovered or loading.
    const orbitActive = cometVis > 0.01;
    if (orbitActive) {
      const speedA = busy ? 0.85 : 0.48;
      headA = (headA + speedA * seconds) % 1;
      headB = (headB - 0.72 * seconds + 1) % 1;
    }

    wave = Math.min(1, wave + dt / (timing.reveal * 1.15));

    uniforms.uHeadA.value = headA;
    uniforms.uHeadB.value = headB;
    uniforms.uComet.value = cometVis;
    uniforms.uTwin.value = twin;
    uniforms.uWave.value = wave < 1 ? wave : 0;
    uniforms.uEnergy.value = energy;
    uniforms.uCompress.value = Math.max(0, compress);

    return (
      busy ||
      hot ||
      cometVis !== cometTo ||
      energy !== energyTo ||
      twin !== twinTo ||
      uniforms.uPointer.value.x !== target.x ||
      uniforms.uPointer.value.y !== target.y ||
      compress !== goal ||
      wave < 1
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
      if (!next.disabled) {
        if (previous.pressed && !next.pressed) {
          wave = 0;
        } else if (next.state === "success" && previous.state !== "success") {
          wave = 0;
        }
      }
      view.invalidate();
    },
    point(x, y) {
      target.set(x, y);
      view.invalidate();
    },
    shape(nextBleed, nextRadius) {
      bleed = Math.max(0, nextBleed);
      radius = nextRadius;
      layout();
      view.invalidate();
    },
    colors(outer, inner) {
      const or = outer[0] ?? 1;
      const og = outer[1] ?? 1;
      const ob = outer[2] ?? 1;
      const ir = inner[0] ?? 0;
      const ig = inner[1] ?? 0;
      const ib = inner[2] ?? 0;
      uniforms.uOuter.value.set(or, og, ob);
      uniforms.uInner.value.set(ir, ig, ib);
      const outerLuma = (or + og + ob) / 3;
      const innerLuma = (ir + ig + ib) / 3;
      uniforms.uToneOuter.value = outerLuma < 0.45 ? 0.78 : 1;
      uniforms.uToneInner.value = innerLuma < 0.45 ? 0.62 : 0.95;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
