import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface FieldInput {
  state: string;
  circular: boolean;
  ratio: number;
}

export interface OrbitingFieldView {
  apply(input: FieldInput): void;
  /** Size of the track in CSS pixels. */
  shape(width: number, height: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const STREAM = 96;
const VORTEX = 6;
const COUNT = STREAM + VORTEX + 1;
const TAU = Math.PI * 2;

const PLASMA_VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

const PLASMA_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uTrack;
  uniform vec3 uColor;
  uniform float uCircular, uHead, uLoop, uUnknown, uRunning, uDone, uBurst, uPhase, uBleed, uTone;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 halfTrack = max(uTrack * 0.5, vec2(1.0));
    float maxBleed = max(uBleed - 2.0, 4.0);

    if (uCircular > 0.5) {
      float outerR = min(halfTrack.x, halfTrack.y);
      float ringR = outerR * 0.9;
      float ringHalfW = max(3.2, outerR * 0.09);
      float distToRing = abs(length(vPx) - ringR);
      float inRing = 1.0 - smoothstep(ringHalfW - 1.0, ringHalfW + 0.8, distToRing);

      float angle = fract(atan(vPx.x, vPx.y) / 6.2831853);
      float arcMask = 0.0;
      float crest = 0.0;
      if (uUnknown > 0.5) {
        float diff = fract(uLoop - angle);
        arcMask = smoothstep(0.42, 0.03, diff);
        crest = exp(-pow(min(diff, 1.0 - diff) / 0.065, 2.0));
      } else {
        arcMask = (1.0 - smoothstep(uHead - 0.02, uHead + 0.015, angle)) * step(0.005, uHead);
        crest = exp(-pow((angle - uHead) / 0.07, 2.0)) * uRunning;
      }

      float plasma = 0.5 + 0.5 * sin(angle * 28.0 - uPhase * 5.0 + distToRing * 0.9);
      float body = (arcMask * (0.14 + 0.18 * plasma) + crest * 0.28) * inRing;

      // Soft outer magnetic aura tightly hugging the active arc, fading before bleed edge.
      float outR = max(length(vPx) - outerR, 0.0);
      float fade = 1.0 - smoothstep(maxBleed * 0.45, maxBleed, outR);
      float aura = exp(-distToRing / 5.0) * (arcMask * 0.1 + crest * 0.26) * fade;

      // Harmonic completion pulse expanding cleanly outward at 100% and dying before bleed edge.
      float pulseR = outerR + uBurst * maxBleed * 0.82;
      float pulseDist = abs(length(vPx) - pulseR);
      float pulse = exp(-pulseDist * pulseDist / 4.2) * (1.0 - uBurst) * step(0.001, uBurst) * uDone * 0.55 * fade;

      float alpha = clamp((body + aura + pulse) * uTone, 0.0, 0.65);
      gl_FragColor = vec4(uColor, alpha);
      return;
    }

    // Linear pill track.
    float radius = min(halfTrack.x, halfTrack.y);
    float d = roundBox(vPx, halfTrack, radius);
    float inside = 1.0 - smoothstep(-0.8, 0.5, d);
    float away = max(d, 0.0);
    float fade = 1.0 - smoothstep(maxBleed * 0.45, maxBleed, away);

    float x = clamp((vPx.x + halfTrack.x) / max(uTrack.x, 1.0), 0.0, 1.0);
    float y = clamp((vPx.y + halfTrack.y) / max(uTrack.y, 1.0), 0.0, 1.0);

    float fillMask = 0.0;
    float crest = 0.0;
    if (uUnknown > 0.5) {
      float dist = x - uLoop;
      fillMask = exp(-pow(dist / 0.17, 2.0));
      crest = exp(-pow((dist - 0.03) / 0.065, 2.0));
    } else {
      fillMask = (1.0 - smoothstep(uHead - 0.025, uHead + 0.01, x)) * step(0.004, uHead);
      crest = exp(-pow((x - uHead + 0.015) / 0.075, 2.0)) * uRunning * step(0.01, uHead);
    }

    float wave1 = sin(x * 22.0 - uPhase * 4.6 + sin(y * 5.5 + uPhase * 1.8));
    float wave2 = cos(x * 34.0 - uPhase * 6.2 - y * 4.2);
    float plasma = pow(clamp(0.5 + 0.3 * wave1 + 0.2 * wave2, 0.0, 1.0), 1.6);
    float body = (fillMask * (0.14 + 0.22 * plasma) + crest * 0.3) * inside;

    // Tight magnetic head glow + harmonic completion pulse fading cleanly before 10px.
    float headPx = ((uUnknown > 0.5 ? uLoop : uHead) - 0.5) * uTrack.x;
    float headDist = length(vPx - vec2(headPx, 0.0));
    float headGlow = exp(-headDist * headDist / 56.0) * uRunning * 0.26 * fade;

    float pulseWave = d - uBurst * maxBleed * 0.8;
    float pulse = exp(-pulseWave * pulseWave / 3.8) * (1.0 - uBurst) * step(0.001, uBurst) * uDone * 0.52 * fade;

    float alpha = clamp((body + headGlow + pulse) * uTone, 0.0, 0.65);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const POINT_VERTEX = /* glsl */ `
  attribute float aSize;
  attribute float aAlpha;
  uniform float uScale;
  varying float vAlpha;
  void main() {
    vAlpha = aAlpha;
    gl_PointSize = aSize * uScale;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const POINT_FRAGMENT = /* glsl */ `
  precision highp float;
  uniform vec3 uColor;
  uniform float uTone;
  varying float vAlpha;
  void main() {
    float d = length(gl_PointCoord - 0.5) * 2.0;
    if (d > 1.0) discard;
    float core = 1.0 - smoothstep(0.28, 0.58, d);
    float halo = (1.0 - smoothstep(0.2, 1.0, d)) * 0.42;
    gl_FragColor = vec4(uColor, max(core, halo) * vAlpha * uTone);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.001 ? to : next;
};

/**
 * One orbiting field on the shared stage: fluid plasma stream + 3D helical energy particles
 * drawn toward a radiant magnetic focal head, with a harmonic completion pulse at 100%.
 */
export function createOrbitingFieldView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): OrbitingFieldView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const plasmaUniforms = {
    uTrack: { value: new THREE.Vector2(1, 1) },
    uColor: { value: new THREE.Vector3() },
    uCircular: { value: 0 },
    uHead: { value: 0 },
    uLoop: { value: 0.3 },
    uUnknown: { value: 1 },
    uRunning: { value: 1 },
    uDone: { value: 0 },
    uBurst: { value: 0 },
    uPhase: { value: 0 },
    uBleed: { value: 12 },
    uTone: { value: 1 },
  };
  const quad = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: PLASMA_VERTEX,
      fragmentShader: PLASMA_FRAGMENT,
      uniforms: plasmaUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  scene.add(quad);

  const positions = new Float32Array(COUNT * 3);
  const sizes = new Float32Array(COUNT);
  const alphas = new Float32Array(COUNT);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("aSize", new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute("aAlpha", new THREE.BufferAttribute(alphas, 1));
  const pointUniforms = {
    uColor: { value: new THREE.Vector3() },
    uScale: { value: 1 },
    uTone: { value: 1 },
  };
  const points = new THREE.Points(
    geometry,
    new THREE.ShaderMaterial({
      vertexShader: POINT_VERTEX,
      fragmentShader: POINT_FRAGMENT,
      uniforms: pointUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);

  let input: FieldInput = { state: "indeterminate", circular: false, ratio: 0 };
  let trackW = 1;
  let trackH = 1;
  let canvasW = 1;
  let canvasH = 1;
  let head = 0;
  let phase = 0;
  let loop = 0.28;
  let burst = 1;
  let started = false;

  const put = (i: number, x: number, y: number, size: number, alpha: number): void => {
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    sizes[i] = size;
    alphas[i] = alpha;
  };

  const along = (u: number, off: number): [number, number] => {
    if (!input.circular) return [(u - 0.5) * trackW, off];
    const r = (Math.min(trackW, trackH) / 2) * 0.9 + off;
    return [Math.sin(u * TAU) * r, Math.cos(u * TAU) * r];
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const unknown = input.state === "indeterminate";
    const running = unknown || input.state === "loading";
    const done = input.state === "complete";
    const stopped = !running && !done;

    if (running) phase += dt / (reveal * 1.45);
    if (unknown) loop = (loop + dt / (reveal * 3.8)) % 1;
    head = stopped ? input.ratio : unknown ? 0 : approach(head, input.ratio, dt, reveal * 0.4);
    const arrived = done && head > 0.98;
    if (arrived) burst = Math.min(1, burst + dt / (reveal * 1.45));

    const tip = unknown ? loop : head;
    const span = unknown ? 0.36 : head;
    const near = unknown ? 0 : head * head;
    const maxOff = Math.min(7.5, Math.max(3.5, (canvasH - trackH) * 0.32));
    const amp = (input.circular ? Math.min(6.5, maxOff) : Math.min(trackH * 0.5 + 4.5, maxOff)) * (1 - 0.35 * near);
    const turns = input.circular ? 6 : Math.max(2.5, trackW / 90);

    for (let i = 0; i < STREAM; i++) {
      const f = i / (STREAM - 1);
      let u = tip - (1 - f) * span;
      if (unknown) u = ((u % 1) + 1) % 1;
      const helix = u * turns * TAU - phase * TAU * 0.7 + (i % 2 === 0 ? 0 : Math.PI);
      const depth = Math.cos(helix);
      const off = Math.sin(helix) * amp * (0.35 + 0.65 * f);
      const [x, y] = along(u, off);
      let size = 2.6 + depth * 1.1 + f * 1.8;
      let alpha = (0.14 + 0.68 * f * f) * (0.7 + 0.3 * depth);
      if (unknown && !input.circular) alpha *= Math.min(1, Math.min(u, 1 - u) * 10);
      if (!unknown && head < 0.006) alpha = 0;
      if (stopped) {
        alpha = i % 8 < 3 ? 0.35 : 0;
        size = 2.8;
      } else if (done) {
        const settle = 1 - Math.min(1, burst * 1.2);
        alpha *= 0.25 + 0.75 * settle;
        size *= 0.8 + 0.2 * settle;
      }
      put(i, x, y, size, alpha);
    }

    // Radiant magnetic focal head + 6 tight orbiting vortex satellites.
    const [hx, hy] = along(tip, 0);
    const edgeFade = unknown && !input.circular ? Math.min(1, Math.min(tip, 1 - tip) * 10) : 1;
    const live = running && (unknown || head > 0.01) ? edgeFade : 0;
    put(STREAM, hx, hy, input.circular ? 14 : 16, live * 0.92);
    for (let s = 0; s < VORTEX; s++) {
      const a = phase * TAU * 1.6 + (s / VORTEX) * TAU;
      const reach = (input.circular ? 6.5 : Math.min(trackH * 0.5 + 5.5, 8.0)) * (1 - 0.25 * near);
      const sx = hx + Math.cos(a) * reach * 0.68;
      const sy = hy + Math.sin(a) * reach;
      put(STREAM + 1 + s, sx, sy, 3.8 + Math.cos(a) * 1.2, live * (0.65 + 0.3 * Math.sin(a)));
    }

    for (const name of ["position", "aSize", "aAlpha"]) geometry.getAttribute(name).needsUpdate = true;

    plasmaUniforms.uCircular.value = input.circular ? 1 : 0;
    plasmaUniforms.uUnknown.value = unknown ? 1 : 0;
    plasmaUniforms.uRunning.value = running ? 1 : 0;
    plasmaUniforms.uDone.value = done ? 1 : 0;
    plasmaUniforms.uHead.value = head;
    plasmaUniforms.uLoop.value = loop;
    plasmaUniforms.uBurst.value = burst < 1 ? burst : 0;
    plasmaUniforms.uPhase.value = phase;

    return running || (done && (head !== input.ratio || burst < 1));
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      canvasW = w;
      canvasH = h;
      quad.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
      plasmaUniforms.uBleed.value = Math.max(4, Math.min((w - trackW) / 2, (h - trackH) / 2));
      const zoom = (canvas as HTMLCanvasElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
      pointUniforms.uScale.value = Math.min(2, window.devicePixelRatio || 1) * zoom;
    },
    onStatus,
  });

  return {
    apply(next) {
      if (!started) {
        head = next.ratio;
        started = true;
      } else if (next.state !== input.state) {
        burst = next.state === "complete" ? 0 : 1;
        if (input.state === "complete") head = 0;
      }
      input = next;
      view.invalidate();
    },
    shape(w, h) {
      trackW = Math.max(1, w);
      trackH = Math.max(1, h);
      plasmaUniforms.uTrack.value.set(trackW, trackH);
      if (canvasW > trackW) {
        plasmaUniforms.uBleed.value = Math.max(4, Math.min((canvasW - trackW) / 2, (canvasH - trackH) / 2));
      }
      view.invalidate();
    },
    color(rgb) {
      const r = rgb[0] ?? 0;
      const g = rgb[1] ?? 0;
      const b = rgb[2] ?? 0;
      plasmaUniforms.uColor.value.set(r, g, b);
      pointUniforms.uColor.value.set(r, g, b);
      const tone = (r + g + b) / 3 < 0.5 ? 0.78 : 1;
      plasmaUniforms.uTone.value = tone;
      pointUniforms.uTone.value = tone;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
