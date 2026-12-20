import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface OrbitInput {
  checked: boolean;
  pressed: boolean;
  disabled: boolean;
}

export interface OrbitToggleView {
  apply(input: OrbitInput): void;
  /** Host size in CSS pixels. */
  shape(width: number, height: number): void;
  colors(thumb: readonly number[], orbit: readonly number[]): void;
  dispose(): void;
}

const TILT = -0.14;
const COS_TILT = Math.cos(TILT);
const SIN_TILT = Math.sin(TILT);

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

const AURORA_ORBIT = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uHalf, uOrbitR;
  uniform float uPos, uArc, uPress, uPhase, uSatAngle, uBleed, uDisabled, uTone;
  uniform vec3 uTint;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    float radius = min(uHalf.x, uHalf.y);
    float d = roundBox(vPx, uHalf, radius);
    float inside = 1.0 - smoothstep(-0.7, 0.5, d);
    float outside = smoothstep(-0.5, 0.7, d);

    // 1. Subtle interior aurora caustic shifting smoothly with the 3D orb thumb.
    float travel = max(uHalf.x - uHalf.y, 1.0);
    float thumbX = mix(-travel, travel, uPos);
    vec2 rel = (vPx - vec2(thumbX, 0.0)) / max(vec2(uHalf.x * 0.85, uHalf.y * 0.95), vec2(8.0));
    float radial = exp(-dot(rel, rel) * 1.5);
    float wave = 0.5 + 0.5 * sin(vPx.x * 0.14 - uPhase * 3.2 + sin(vPx.y * 0.22 + uPhase * 1.6));
    float interior = inside * (radial * (0.12 + 0.10 * wave + 0.08 * uArc + 0.05 * uPress));

    // 2. Single razor-crisp anti-aliased 3D tilted orbital light arc outside the pill.
    vec2 ep = vec2(
      vPx.x * ${COS_TILT.toFixed(6)} + vPx.y * ${SIN_TILT.toFixed(6)},
      -vPx.x * ${SIN_TILT.toFixed(6)} + vPx.y * ${COS_TILT.toFixed(6)}
    );
    vec2 normE = ep / max(uOrbitR, vec2(1.0));
    float eLen = length(normE);
    vec2 grad = (ep / max(uOrbitR * uOrbitR, vec2(1.0))) / max(eLen, 0.0001);
    float distOrbit = abs(eLen - 1.0) / max(length(grad), 0.0001);

    // Directional arc intensity peaking near the micro-satellite and trailing along the active side.
    float fragAngle = atan(normE.y, normE.x);
    float diff = mod(uSatAngle - fragAngle + 3.14159265, 6.2831853) - 3.14159265;
    float headGlow = exp(-diff * diff * 2.2);
    float arcSweep = 0.22 + 0.78 * headGlow;

    // Subtle 3D depth cue: front lower arc is slightly brighter, back upper arc tucks behind track.
    float frontCue = mix(0.68, 1.0, smoothstep(0.6, -0.6, normE.y));
    float stroke = smoothstep(1.25, 0.2, distOrbit) * (0.28 + 0.44 * uPos + 0.22 * uArc) * arcSweep * frontCue;
    float halo = exp(-distOrbit / 2.6) * (0.06 + 0.14 * headGlow + 0.12 * uArc) * frontCue;

    // Fade strictly to 0 before uBleed so zero clipping ever occurs.
    float bleedFade = 1.0 - smoothstep(uBleed - 4.0, uBleed - 0.8, max(d, 0.0));
    float orbitLayer = (stroke + halo) * outside * bleedFade;

    float alpha = clamp(interior + orbitLayer, 0.0, 0.88) * (1.0 - 0.58 * uDisabled) * uTone;
    gl_FragColor = vec4(uTint, alpha);
  }
`;

/** One switch on the shared stage: 3D lit metallic orb + tilted orbital arc & micro-satellite. */
export function createOrbitToggleView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): OrbitToggleView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 120;

  scene.add(new THREE.AmbientLight(undefined, 1.7));
  const key = new THREE.DirectionalLight(undefined, 2.5);
  key.position.set(-1.1, 1.5, 1.4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(undefined, 1.15);
  rim.position.set(1.2, -0.9, 0.9);
  scene.add(rim);

  const uniforms = {
    uHalf: { value: new THREE.Vector2(28, 16) },
    uOrbitR: { value: new THREE.Vector2(35.5, 22.5) },
    uPos: { value: 0 },
    uArc: { value: 0 },
    uPress: { value: 0 },
    uPhase: { value: 0 },
    uSatAngle: { value: Math.PI },
    uBleed: { value: 12 },
    uDisabled: { value: 0 },
    uTone: { value: 1 },
    uTint: { value: new THREE.Vector3() },
  };
  const backdrop = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: VERTEX,
      fragmentShader: AURORA_ORBIT,
      uniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  backdrop.position.z = -12;
  scene.add(backdrop);

  // Real 3D lit metallic orb thumb inside the track.
  const thumb = new THREE.Mesh(
    new THREE.SphereGeometry(1, 28, 20),
    new THREE.MeshStandardMaterial({ roughness: 0.22, metalness: 0.34 }),
  );
  scene.add(thumb);

  // Real 3D lit micro-satellite orbiting along the tilted orbital light arc.
  const satellite = new THREE.Mesh(
    new THREE.SphereGeometry(1, 18, 14),
    new THREE.MeshStandardMaterial({ roughness: 0.2, metalness: 0.4, transparent: true, opacity: 0.95 }),
  );
  scene.add(satellite);

  let input: OrbitInput = { checked: false, pressed: false, disabled: false };
  let started = false;
  let width = 56;
  let height = 32;
  let progress = 1;
  let from = 0;
  let position = 0;
  let press = 0;
  let tone = 1;

  const place = (): void => {
    const goal = input.checked ? 1 : 0;
    const eased = 1 - (1 - progress) ** 3;
    position = from + (goal - from) * eased;
    const arc = progress < 1 ? Math.sin(Math.PI * eased) : 0;
    const travel = Math.max(0, width - height);
    const thumbRadius = Math.max(4, height / 2 - 4);

    // 3D thumb glides across the pill with a subtle kinetic lift on toggle.
    thumb.position.set(-travel / 2 + travel * position, arc * (input.checked ? 1.4 : -1.4), 6);
    thumb.scale.setScalar(thumbRadius * (1 + arc * 0.08 - press * 0.1));

    // Tilted orbital ellipse strictly inside the 12px bleed.
    const rx = width / 2 + 7.2;
    const ry = height / 2 + 6.2;
    uniforms.uHalf.value.set(Math.max(1, width / 2), Math.max(1, height / 2));
    uniforms.uOrbitR.value.set(rx, ry);

    // Satellite orbits over the top when switching on, under the bottom when switching off.
    const side = input.checked ? 1 : -1;
    const satAngle = side * Math.PI * (1 - position);
    const ex = Math.cos(satAngle) * rx;
    const ey = Math.sin(satAngle) * ry;
    satellite.position.set(
      ex * COS_TILT - ey * SIN_TILT,
      ex * SIN_TILT + ey * COS_TILT,
      Math.sin(satAngle) < 0 ? 18 : -4,
    );
    const satRadius = (input.checked ? 2.5 : 1.9) + arc * 0.65;
    satellite.scale.setScalar(satRadius);
    satellite.material.opacity = (input.disabled ? 0.3 : 0.94) * tone;

    uniforms.uPos.value = position;
    uniforms.uArc.value = arc;
    uniforms.uPress.value = press;
    uniforms.uPhase.value = position * 2.4 + arc * 0.9;
    uniforms.uSatAngle.value = satAngle;
    uniforms.uDisabled.value = input.disabled ? 1 : 0;
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    progress = Math.min(1, progress + dt / (input.checked ? timing.reveal : timing.panel * 2));
    const goal = input.pressed && !input.disabled ? 1 : 0;
    press += (goal - press) * (1 - Math.exp(-dt / (timing.panel / 3)));
    if (Math.abs(goal - press) < 0.01) press = goal;
    place();
    return progress < 1 || press !== goal;
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      backdrop.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
    },
    onStatus,
  });

  return {
    apply(next) {
      const changed = next.checked !== input.checked;
      input = next;
      if (!started || next.disabled) {
        started = true;
        progress = 1;
        from = next.checked ? 1 : 0;
      } else if (changed) {
        from = position;
        progress = 0;
      }
      view.invalidate();
    },
    shape(w, h) {
      width = w;
      height = h;
      view.invalidate();
    },
    colors(thumbColor, orbitColor) {
      thumb.material.color.setRGB(
        thumbColor[0] ?? 0,
        thumbColor[1] ?? 0,
        thumbColor[2] ?? 0,
        THREE.SRGBColorSpace,
      );
      const r = orbitColor[0] ?? 0;
      const g = orbitColor[1] ?? 0;
      const b = orbitColor[2] ?? 0;
      satellite.material.color.setRGB(r, g, b, THREE.SRGBColorSpace);
      uniforms.uTint.value.set(r, g, b);
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      tone = luma < 0.45 ? 0.78 : 1;
      uniforms.uTone.value = tone;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
