import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface MaterialStampView {
  /** Radial impact shockwave & strike flash timed to badge landing or status change. */
  stamp(): void;
  /** 3D holographic/metallic satin foil sweep across the interior face. */
  glint(): void;
  /** Sizes in CSS pixels: bleed around the badge and corner radius. */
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
  uniform vec2 uHalf;
  uniform float uRadius, uBleed, uStrength, uRing, uLap;
  uniform vec3 uInk;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float d = roundBox(vPx, uHalf, uRadius);
    float inside = 1.0 - smoothstep(-0.85, 0.45, d);
    float outside = smoothstep(-0.35, 0.7, d);
    vec2 uv = vPx / max(uHalf, vec2(1.0));
    float innerDist = max(-d, 0.0);
    float away = max(d, 0.0);

    // 1. INTERIOR: Brushed metallic satin base + 3D holographic/metallic foil sweep.
    float topBias = mix(0.24, 1.0, smoothstep(-0.4, 1.0, uv.y));
    float rim = exp(-innerDist / 1.25) * topBias * 0.2;
    float grain = 0.88 + 0.12 * sin(vPx.x * 1.4 - vPx.y * 0.55);
    float satin = smoothstep(-0.45, 1.0, uv.y) * 0.06 * grain;

    // 3D holographic/metallic satin foil sweep diagonally across the badge face.
    float lit = step(0.001, uLap) * step(uLap, 0.999);
    float slope = vPx.x + vPx.y * 0.88;
    float span = uHalf.x + uHalf.y * 0.88 + 26.0;
    float head = mix(-span, span, uLap);
    float broadFoil = exp(-pow((slope - head) / 9.5, 2.0));
    float razorFoil = exp(-pow((slope - head + 7.5) / 2.1, 2.0));
    float backFoil = exp(-pow((slope - head - 9.0) / 4.2, 2.0)) * 0.45;
    float foilIntensity = (broadFoil * 0.28 + razorFoil * 0.42 + backFoil * 0.16) * lit;

    // Subtle holographic prismatic tint along the foil crest (refined, never garish).
    float holoWave = sin((slope - head) * 0.28 + uv.y * 2.4);
    vec3 prismWarm = mix(uInk, vec3(0.98, 0.91, 0.78), 0.35);
    vec3 prismCool = mix(uInk, vec3(0.78, 0.89, 1.0), 0.35);
    vec3 foilColor = mix(prismCool, prismWarm, 0.5 + 0.5 * holoWave);

    // Brief interior strike flash on stamp impact.
    float live = step(0.001, uRing) * step(uRing, 0.999);
    float left = 1.0 - uRing;
    float strikeFlash = exp(-uRing * 7.0) * live * 0.26 * (0.65 + 0.35 * (1.0 - length(uv) * 0.5));

    float innerAlpha = clamp((rim + satin + foilIntensity + strikeFlash) * uStrength, 0.0, 0.56) * inside;

    // 2. EXTERIOR: Crisp radial impact shockwave on stamp() / state change, fading smoothly before 10px.
    float maxReach = min(9.6, max(uBleed - 2.0, 6.0));
    float outerFade = 1.0 - smoothstep(maxReach * 0.58, maxReach, away);
    float travel = 0.8 + uRing * (maxReach - 1.2);
    float primaryWave = exp(-pow((away - travel) / 1.35, 2.0)) * left * live * 0.78;
    float echoWave = exp(-pow((away - max(0.0, travel - 2.8)) / 1.8, 2.0)) * left * left * live * 0.34;
    float angle = atan(vPx.y / max(uHalf.y, 1.0), vPx.x / max(uHalf.x, 1.0));
    float radialSpark = (0.72 + 0.28 * cos(angle * 12.0 + uRing * 5.0));

    float outerAlpha = clamp((primaryWave + echoWave) * radialSpark * uStrength, 0.0, 0.85) * outside * outerFade;

    float totalAlpha = clamp(innerAlpha + outerAlpha, 0.0, 0.9);
    vec3 finalColor = mix(uInk, foilColor, clamp((foilIntensity * inside) / max(innerAlpha + outerAlpha, 0.001), 0.0, 0.85));
    gl_FragColor = vec4(finalColor, totalAlpha);
  }
`;

/**
 * One effect instance on the shared stage. Frames are requested only while a stamp shockwave
 * or foil glint is running; the resting satin glaze then stays on the canvas.
 */
export function createMaterialStampView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): MaterialStampView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalf: { value: new THREE.Vector2(1, 1) },
    uRadius: { value: 1 },
    uBleed: { value: 12 },
    uStrength: { value: 1 },
    uRing: { value: 0 },
    uLap: { value: 0 },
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

  let bleed = 12;
  let radius = 0;
  let width = 0;
  let height = 0;
  const ringTime = timing.reveal * 1.1;
  const lapTime = timing.reveal * 1.45;
  let ringAt = ringTime;
  let lapAt = lapTime;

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
  };

  const progress = (elapsed: number, total: number): number =>
    elapsed >= total ? 0 : Math.max(0, elapsed / total);

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    ringAt = Math.min(ringTime, ringAt + dt);
    lapAt = Math.min(lapTime, lapAt + dt);
    uniforms.uRing.value = progress(ringAt, ringTime);
    uniforms.uLap.value = progress(lapAt, lapTime);
    return ringAt < ringTime || lapAt < lapTime;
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
    stamp() {
      ringAt = -timing.panel * 0.35;
      view.invalidate();
    },
    glint() {
      if (lapAt < lapTime) return;
      lapAt = 0;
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
      uniforms.uStrength.value = (r + g + b) / 3 < 0.5 ? 0.76 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
