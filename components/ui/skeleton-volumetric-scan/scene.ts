import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface ScanShape {
  x: number;
  y: number;
  width: number;
  height: number;
  radius: number;
}

export interface VolumetricScanView {
  state(next: string): void;
  /** Shapes in CSS pixels from the canvas top-left, and bleed (0 for flush interior). */
  shape(shapes: ScanShape[], bleed: number): void;
  colors(line: readonly number[], blade: readonly number[]): void;
  dispose(): void;
}

const MAX = 8;

const VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform vec2 uSize;
  uniform vec4 uBox[${MAX}];   // centre x, centre y, half width, half height (px, y down)
  uniform float uRadius[${MAX}];
  uniform int uCount;
  uniform float uHead, uEnergy, uPhase, uTone;
  uniform vec3 uLine, uBlade;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  float field(vec2 p) {
    float d = 1e4;
    for (int i = 0; i < ${MAX}; i++) {
      if (i >= uCount) break;
      d = min(d, roundBox(p - uBox[i].xy, uBox[i].zw, uRadius[i]));
    }
    return d;
  }

  void main() {
    vec2 p = vec2(vUv.x, 1.0 - vUv.y) * uSize;
    float d = field(p);
    // Flush interior: strictly contained inside placeholder shapes (zero exterior scan bar or brackets).
    float inside = 1.0 - smoothstep(-0.8, 0.45, d);
    if (inside <= 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float innerDepth = max(-d, 0.0);

    // 3D volumetric liquid light wave sweeping diagonally with organic undulation.
    float warp = sin(p.y * 0.052 - uPhase * 2.4) * 14.0 + cos(p.x * 0.032 + uPhase * 1.5) * 9.0;
    float diag = p.x * 0.88 + p.y * 0.48 + warp;
    float dist = diag - uHead;
    float bandW = max(52.0, uSize.x * 0.25);

    float waveCore = exp(-pow(dist / bandW, 2.0));
    float waveWake = exp(-pow((dist + bandW * 0.52) / (bandW * 0.85), 2.0)) * 0.52;
    float liquidShimmer = 0.72 + 0.28 * sin(p.x * 0.048 - p.y * 0.036 + uPhase * 2.1);

    // Subtle topographic depth contours carved inside each placeholder shape as the wave passes.
    float topoPhase = innerDepth * 0.52 - uPhase * 1.6 + warp * 0.06;
    float topoLines = pow(0.5 + 0.5 * cos(topoPhase), 10.0) * (0.28 + 0.72 * waveCore);
    float depthRelief = (1.0 - exp(-innerDepth / 10.0)) * waveWake * 0.14;

    // Pearlescent iridescent edge glow hugging the interior silhouette.
    float rimMask = exp(-innerDepth / 5.0);
    float rimGlow = rimMask * (0.08 + 0.24 * waveCore);

    // Iridescent color harmony: blend host ink, warm gold accent, and a soft cool-pearl harmonic.
    vec3 coolPearl = mix(uLine, vec3(0.76, 0.86, 0.98), 0.34);
    float iridShift = 0.5 + 0.5 * sin(dist * 0.038 + innerDepth * 0.18 - uPhase * 1.8);
    vec3 pearlColor = mix(uLine, mix(coolPearl, uBlade, iridShift * 0.55), clamp(waveCore * 0.65 + rimMask * 0.45, 0.0, 0.85));

    float intensity =
      (waveCore * 0.24 + waveWake * 0.11) * liquidShimmer
      + topoLines * 0.15
      + depthRelief
      + rimGlow;

    float alpha = clamp(intensity * uTone, 0.0, 0.46) * inside * uEnergy;
    gl_FragColor = vec4(pearlColor, alpha);
  }
`;

/**
 * One volumetric liquid scan on the shared stage. Every skeleton on a page sweeps in sync
 * from the frame clock. Frames run only while loading or fading out.
 */
export function createVolumetricScanView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): VolumetricScanView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  const uniforms = {
    uSize: { value: new THREE.Vector2(1, 1) },
    uBox: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
    uRadius: { value: new Array<number>(MAX).fill(0) },
    uCount: { value: 0 },
    uHead: { value: -100 },
    uEnergy: { value: 1 },
    uPhase: { value: 0 },
    uTone: { value: 1 },
    uLine: { value: new THREE.Vector3() },
    uBlade: { value: new THREE.Vector3() },
  };
  const plane = new THREE.Mesh(
    new THREE.PlaneGeometry(2, 2),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  plane.frustumCulled = false;
  scene.add(plane);

  let current = "loading";

  const update = (time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const busy = current === "loading";
    const energyTo = busy ? 1 : 0;
    const tau = reveal * (current === "error" ? 0.25 : 0.4);
    let energy = uniforms.uEnergy.value;
    energy += (energyTo - energy) * (1 - Math.exp(-dt / tau));
    if (Math.abs(energyTo - energy) < 0.01) energy = energyTo;
    uniforms.uEnergy.value = energy;
    if (busy) {
      const span = uniforms.uSize.value.x * 0.88 + uniforms.uSize.value.y * 0.48;
      const cycle = reveal * 4.4;
      const progress = (time % cycle) / cycle;
      uniforms.uHead.value = -110 + progress * (span + 220);
      uniforms.uPhase.value = time * 0.0014;
    }
    return busy || energy !== energyTo;
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => uniforms.uSize.value.set(w, h),
    onStatus,
  });

  return {
    state(next) {
      current = next;
      view.invalidate();
    },
    shape(shapes, _bleed) {
      const count = Math.min(MAX, shapes.length);
      shapes.slice(0, count).forEach((s, i) => {
        const hw = s.width / 2;
        const hh = s.height / 2;
        uniforms.uBox.value[i]?.set(s.x + hw, s.y + hh, hw, hh);
        uniforms.uRadius.value[i] = Math.min(s.radius, hw, hh);
      });
      uniforms.uCount.value = count;
      view.invalidate();
    },
    colors(line, blade) {
      const r = line[0] ?? 0;
      const g = line[1] ?? 0;
      const b = line[2] ?? 0;
      uniforms.uLine.value.set(r, g, b);
      uniforms.uBlade.value.set(blade[0] ?? 0, blade[1] ?? 0, blade[2] ?? 0);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.78 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
