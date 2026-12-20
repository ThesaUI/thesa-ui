import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface LensShape {
  /** Calibrated outer bleed in CSS pixels. */
  bleed: number;
  radius: number;
  side: string;
  /** Trigger centre along the facing edge, from the bubble's left or top. */
  arrow: number;
  /** Distance between bubble and trigger. */
  gap: number;
}

export interface SignalLensView {
  open(next: boolean): void;
  shape(next: LensShape): void;
  colors(tint: readonly number[]): void;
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
  uniform vec2 uHalf, uFoot, uOutward;
  uniform float uRadius, uBleed, uForm, uSweep, uTone;
  uniform vec3 uTint;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-0.8, 0.6, d);
    float outside = smoothstep(-0.5, 0.8, d);
    vec2 uv = vPx / max(uHalf, vec2(1.0));
    float innerDist = max(-d, 0.0);
    float outDist = max(d, 0.0);

    // Entry axis running from the trigger anchor (0) across the tooltip surface (1).
    vec2 entryDir = -uOutward;
    float axisSpan = abs(entryDir.x) * (uHalf.x * 2.0) + abs(entryDir.y) * (uHalf.y * 2.0);
    float entryCoord = clamp(dot(vPx - uFoot, entryDir) / max(axisSpan, 1.0), 0.0, 1.0);

    // Optical signal focus pulse snapping crisply from the trigger anchor on reveal.
    float snap = 1.0 - pow(1.0 - clamp(uSweep, 0.0, 1.0), 3.0);
    float pulseEnv = sin(3.14159265 * clamp(uSweep, 0.0, 1.0));
    float front = mix(-0.15, 1.25, snap);
    float signalPulse = exp(-pow((entryCoord - front) / 0.16, 2.0)) * pulseEnv * 0.24;

    // Anisotropic prism sheen tracking entry direction across the tooltip bubble.
    vec2 perpDir = vec2(-entryDir.y, entryDir.x);
    float crossCoord = dot(uv, perpDir);
    float anisoSheen = exp(-pow(crossCoord * 0.95, 2.0)) * exp(-entryCoord * 1.9) * 0.11;
    float dome = smoothstep(-0.3, 1.0, uv.y) * 0.055;

    // Crisp 1px optical prism rim weighted toward the entry face and signal pulse front.
    float rimWeight = 0.36 + 0.44 * exp(-entryCoord * 2.2) + 0.65 * signalPulse * 3.0;
    float prismRim = exp(-innerDist / 1.25) * rimWeight * 0.24;

    float interior = (signalPulse + anisoSheen + dome + prismRim) * inside;

    // Calibrated 10px outer bleed: directional optical signal beacon + prism corona fading before 10px.
    float bleedMax = max(uBleed, 1.0);
    float outerFade = 1.0 - smoothstep(bleedMax * 0.48, bleedMax - 0.9, outDist);
    vec2 rel = vPx - uFoot;
    float along = dot(rel, uOutward);
    float perp = length(rel - uOutward * along);
    float beaconMask = smoothstep(-0.8, 1.0, along) * (1.0 - smoothstep(bleedMax * 0.45, bleedMax - 1.0, along));
    float beacon = exp(-length(rel - uOutward * min(3.8, bleedMax * 0.38)) / 2.6) * beaconMask * 0.3;
    float outerCorona = exp(-outDist / 2.8) * outerFade * (0.09 + 0.12 * exp(-perp / 18.0) + signalPulse * 0.4);

    float exterior = (beacon + outerCorona) * outside;

    // Subtle anisotropic prismatic micro-dispersion derived cleanly from uTint.
    float prismShift = clamp(crossCoord * 0.5 + 0.5, 0.0, 1.0);
    vec3 prismColor = mix(uTint * vec3(0.92, 0.98, 1.04), uTint * vec3(1.04, 0.97, 0.92), prismShift);
    vec3 finalColor = clamp(mix(uTint, prismColor, 0.65), 0.0, 1.0);

    float alpha = clamp((interior + exterior) * uForm * uTone, 0.0, 0.36);
    gl_FragColor = vec4(finalColor, alpha);
  }
`;

/** One lens on the shared stage. Frames run only while it forms, contracts or the focus pulse crosses. */
export function createSignalLensView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): SignalLensView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;
  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uFoot: { value: new THREE.Vector2(0, -1) },
    uOutward: { value: new THREE.Vector2(0, -1) },
    uRadius: { value: 1 },
    uBleed: { value: 10 },
    uForm: { value: 0 },
    uSweep: { value: 0 },
    uTone: { value: 1 },
    uTint: { value: new THREE.Vector3() },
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

  let shape: LensShape = { bleed: 10, radius: 12, side: "top", arrow: 0, gap: 24 };
  let width = 0;
  let height = 0;
  let isOpen = false;
  let form = 0;
  let sweep = 0;

  const layout = (): void => {
    const b = Math.max(0, shape.bleed);
    const hx = Math.max(1, width / 2 - b);
    const hy = Math.max(1, height / 2 - b);
    uniforms.uHalf.value.set(hx, hy);
    uniforms.uRadius.value = Math.max(0, Math.min(shape.radius, hx, hy));
    uniforms.uBleed.value = b;
    const x = Math.max(-hx, Math.min(hx, shape.arrow - hx));
    const y = Math.max(-hy, Math.min(hy, hy - shape.arrow));
    if (shape.side === "bottom") {
      uniforms.uFoot.value.set(x, hy);
      uniforms.uOutward.value.set(0, 1);
    } else if (shape.side === "left") {
      uniforms.uFoot.value.set(hx, y);
      uniforms.uOutward.value.set(1, 0);
    } else if (shape.side === "right") {
      uniforms.uFoot.value.set(-hx, y);
      uniforms.uOutward.value.set(-1, 0);
    } else {
      uniforms.uFoot.value.set(x, -hy);
      uniforms.uOutward.value.set(0, -1);
    }
    surface.scale.set(width, height, 1);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const goal = isOpen ? 1 : 0;
    form += (goal - form) * (1 - Math.exp(-dt / (timing.panel * (isOpen ? 0.65 : 0.4))));
    if (Math.abs(goal - form) < 0.004) form = goal;
    if (isOpen) sweep = Math.min(1, sweep + dt / (timing.reveal * 1.4));
    uniforms.uForm.value = form;
    uniforms.uSweep.value = sweep;
    return form !== goal || (isOpen && sweep < 1);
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
    open(next) {
      if (next && !isOpen) sweep = 0;
      isOpen = next;
      view.invalidate();
    },
    shape(next) {
      shape = next;
      layout();
      view.invalidate();
    },
    colors(tint) {
      const r = tint[0] ?? 0;
      const g = tint[1] ?? 0;
      const b = tint[2] ?? 0;
      uniforms.uTint.value.set(r, g, b);
      uniforms.uTone.value = (r + g + b) / 3 < 0.5 ? 0.62 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
