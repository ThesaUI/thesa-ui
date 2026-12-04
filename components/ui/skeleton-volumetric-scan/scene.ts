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
  /** Shapes in CSS pixels from the canvas top-left, and how far the canvas extends past the host. */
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
  uniform float uHead, uEnergy, uBleed;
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
    // The scanning plane leans a little, so it reads as a sheet passing through depth.
    float along = p.x + (p.y - uSize.y * 0.5) * 0.22;
    float behind = uHead - along;
    float wake = behind > 0.0 ? exp(-behind / 56.0) : exp(behind / 14.0);

    float d = field(p);
    float outside = smoothstep(-0.5, 0.8, d);
    float contour = exp(-abs(d - 1.5) * 1.4) * (0.2 + 0.8 * wake);

    // Depth layers: copies of the silhouette pushed down and right, rising as the plane passes.
    float layers = 0.0;
    for (int k = 1; k <= 3; k++) {
      float level = float(k);
      float lift = level * (1.0 + 2.6 * wake);
      float e = field(p - vec2(lift, lift));
      layers += exp(-abs(e - 0.5) * 1.6) * smoothstep(-0.5, 1.0, e) * wake * (0.85 - 0.2 * level);
    }
    float halo = exp(-max(d, 0.0) / 9.0) * wake * 0.3;

    // The blade itself is seen where it leaves the content: above, below and in the gaps.
    float edge = smoothstep(0.0, uBleed, p.y) * smoothstep(0.0, uBleed, uSize.y - p.y);
    float blade = exp(-abs(behind) / 1.4) * edge;
    float mist = (behind > 0.0 ? exp(-behind / 26.0) : 0.0) * edge * 0.12;

    // Everything dies out before the canvas edge.
    float frame = min(min(p.x, uSize.x - p.x), min(p.y, uSize.y - p.y));
    float fade = smoothstep(0.0, uBleed * 0.5, frame);

    float lines = clamp(contour + layers + halo, 0.0, 1.0);
    float plane = clamp(blade * 0.9 + mist, 0.0, 1.0);
    float alpha = clamp(lines + plane, 0.0, 1.0) * outside * fade * uEnergy;
    vec3 color = mix(uLine, uBlade, clamp(plane / max(lines + plane, 0.001) + wake * 0.45, 0.0, 1.0));
    gl_FragColor = vec4(color, alpha);
  }
`;

/**
 * One scan on the shared stage. The head position comes from the frame clock, so every skeleton on
 * a page scans in step. Frames run only while loading or while the contours are fading out.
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
    uBleed: { value: 1 },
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
    // Error freezes the plane where it is and dims; loaded retracts everything.
    const energyTo = busy ? 1 : 0;
    const tau = reveal * (current === "error" ? 0.25 : 0.4);
    let energy = uniforms.uEnergy.value;
    energy += (energyTo - energy) * (1 - Math.exp(-dt / tau));
    if (Math.abs(energyTo - energy) < 0.01) energy = energyTo;
    uniforms.uEnergy.value = energy;
    if (busy) {
      const width = uniforms.uSize.value.x;
      const phase = (time % (reveal * 4.8)) / (reveal * 4.8);
      uniforms.uHead.value = -40 + phase * (width + 160);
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
    shape(shapes, bleed) {
      const count = Math.min(MAX, shapes.length);
      shapes.slice(0, count).forEach((s, i) => {
        const hw = s.width / 2;
        const hh = s.height / 2;
        uniforms.uBox.value[i]?.set(s.x + hw, s.y + hh, hw, hh);
        uniforms.uRadius.value[i] = Math.min(s.radius, hw, hh);
      });
      uniforms.uCount.value = count;
      uniforms.uBleed.value = Math.max(1, bleed);
      view.invalidate();
    },
    colors(line, blade) {
      uniforms.uLine.value.set(line[0] ?? 0, line[1] ?? 0, line[2] ?? 0);
      uniforms.uBlade.value.set(blade[0] ?? 0, blade[1] ?? 0, blade[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
