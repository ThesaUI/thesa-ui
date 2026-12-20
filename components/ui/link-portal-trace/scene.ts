import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface PortalInput {
  active: boolean;
  hover: boolean;
  pressed: boolean;
}

export interface PortalTraceView {
  /** Current host attributes; always the source of truth for the resting look. */
  apply(input: PortalInput): void;
  /** CSS pixels: bleed around the link capsule. */
  shape(tail: number, lead: number, bleed: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

// Fluid undulating plasma ribbon + shimmering leading-edge micro-portal warp; CSS mirrors for "back".
const SURFACE = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uHalf;
  uniform float uBleed, uOpen, uSqueeze, uShot, uTime, uTone;
  uniform vec3 uColor;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float hx = max(uHalf.x, 4.0);
    float hy = max(uHalf.y, 4.0);
    float outDist = roundBox(vPx, vec2(hx, hy), min(hx, hy));
    float bleedLimit = max(uBleed - 0.8, 1.0);
    float safeFade = smoothstep(bleedLimit, max(bleedLimit - 4.0, 0.0), outDist);

    // Normalized horizontal progress from trailing end (0) to leading end (1).
    float t = (vPx.x + hx) / max(2.0 * hx, 1.0);

    // 1. Fluid undulating twin-filament plasma ribbon flowing smoothly in +x.
    float taper = smoothstep(-0.04, 0.16, t) * (1.0 - smoothstep(0.96, 1.12, t));
    float amp = min(hy * 0.42, 7.5) * (0.45 + 0.55 * sin(clamp(t, 0.0, 1.0) * 3.14159265));
    float waveA = sin(t * 7.5 - uTime * 4.2) * amp + sin(t * 14.0 - uTime * 6.6 + 1.2) * (amp * 0.32);
    float waveB = sin(t * 5.8 - uTime * 3.4 + 2.3) * (amp * 0.88) - cos(t * 11.2 - uTime * 5.2) * (amp * 0.28);

    float distA = abs(vPx.y - waveA);
    float distB = abs(vPx.y - waveB);
    float coreA = exp(-pow(distA / 1.55, 2.0));
    float auraA = exp(-pow(distA / 4.8, 2.0)) * 0.34;
    float coreB = exp(-pow(distB / 1.25, 2.0)) * 0.62;
    float shimmer = 0.72 + 0.28 * sin(t * 18.0 - uTime * 8.0);
    float dirBuild = 0.42 + 0.58 * smoothstep(0.0, 1.0, t);

    float ribbon = (coreA * shimmer + auraA + coreB) * taper * dirBuild * (0.04 + 0.46 * uOpen);

    // 2. Shimmering micro-portal warp nestled at the leading edge (+x).
    vec2 portalCenter = vec2(hx + 2.0 - 1.6 * uSqueeze, 0.0);
    vec2 dp = vPx - portalCenter;
    float rx = 2.8 + 1.1 * uOpen - 0.5 * uSqueeze;
    float ry = clamp(hy * 0.68, 5.5, 9.5) * (0.82 + 0.18 * uOpen);
    vec2 ep = vec2(dp.x / max(rx, 1.0), dp.y / max(ry, 1.0));
    float er = length(ep);
    float eAng = atan(ep.y, ep.x);
    float swirl = 0.72 + 0.28 * sin(eAng * 3.0 - uTime * 6.5 + er * 4.0);
    float portalRim = exp(-pow((er - 1.0) / 0.26, 2.0)) * swirl;
    float portalCore = exp(-er * er * 2.2) * 0.48;
    float portal = (portalRim * 0.85 + portalCore) * (0.06 + 0.68 * uOpen + 0.18 * uSqueeze);

    // 3. Directional launch burst on click: plasma packet + forward portal shock arc.
    float shotLive = step(0.001, uShot) * step(uShot, 0.999);
    float packetT = mix(-0.08, 1.16, 1.0 - pow(1.0 - uShot, 1.8));
    float packetEnv = exp(-pow((t - packetT) / 0.14, 2.0)) * exp(-pow(distA / 3.2, 2.0));
    float burstR = mix(0.6, 2.4, uShot);
    float burstArc = exp(-pow((er - burstR) / 0.32, 2.0)) * smoothstep(-0.2, 0.5, ep.x);
    float burstFade = (1.0 - smoothstep(0.2, 1.0, uShot)) * shotLive;
    float launch = (packetEnv * 0.75 + burstArc * 0.85) * burstFade;

    float alpha = clamp((ribbon + portal + launch) * safeFade * uTone, 0.0, 0.88);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.004 ? to : next;
};

/**
 * One effect instance on the shared stage. Plasma ribbon undulates smoothly while hovered or
 * active, then settles cleanly to rest when idle.
 */
export function createPortalTraceView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): PortalTraceView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -100, 100);
  camera.position.z = 10;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(40, 14) },
    uBleed: { value: 10 },
    uOpen: { value: 0 },
    uSqueeze: { value: 0 },
    uShot: { value: 0 },
    uTime: { value: 0 },
    uTone: { value: 1 },
    uColor: { value: new THREE.Vector3(1, 1, 1) },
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

  let width = 100;
  let height = 40;
  let bleed = 10;
  let input: PortalInput = { active: false, hover: false, pressed: false };
  let shot = 1;

  const layout = (): void => {
    const hx = Math.max(4, width / 2 - bleed);
    const hy = Math.max(4, height / 2 - bleed);
    uniforms.uHalf.value.set(hx, hy);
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
    const openTo = input.hover || input.active ? 1 : 0;
    const squeezeTo = input.pressed ? 1 : 0;

    uniforms.uOpen.value = approach(uniforms.uOpen.value, openTo, dt, reveal * 0.32);
    uniforms.uSqueeze.value = approach(uniforms.uSqueeze.value, squeezeTo, dt, reveal * 0.14);
    shot = Math.min(1, shot + dt / (reveal * 1.15));
    uniforms.uShot.value = shot < 1 ? shot : 0;

    const flowing = openTo === 1 || uniforms.uOpen.value > 0.02 || shot < 1;
    if (flowing) {
      uniforms.uTime.value += dt / 1000;
    }

    return (
      openTo === 1 ||
      shot < 1 ||
      uniforms.uOpen.value !== openTo ||
      uniforms.uSqueeze.value !== squeezeTo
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
      if ((next.active && !previous.active) || (previous.pressed && !next.pressed)) {
        shot = 0;
      }
      view.invalidate();
    },
    shape(_tail, _lead, nextBleed) {
      bleed = Math.max(0, nextBleed);
      layout();
      view.invalidate();
    },
    color(rgb) {
      const r = rgb[0] ?? 1;
      const g = rgb[1] ?? 1;
      const b = rgb[2] ?? 1;
      uniforms.uColor.value.set(r, g, b);
      const luma = (r + g + b) / 3;
      uniforms.uTone.value = luma < 0.45 ? 0.78 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
