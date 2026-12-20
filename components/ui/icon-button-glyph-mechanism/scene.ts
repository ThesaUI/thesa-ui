import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface GlyphInput {
  on: boolean;
  hover: boolean;
  pressed: boolean;
  disabled: boolean;
}

export interface GlyphMechanismView {
  /** Current host attributes plus hover/focus. */
  apply(input: GlyphInput): void;
  /** Bleed in CSS pixels around the icon button. */
  shape(bleed: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const TAU = Math.PI * 2;
const TICK_COUNT = 24;

// Machined metallic 3D shader with crisp directional specular glints.
const METAL_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vWorldPos;
  void main() {
    #ifdef USE_INSTANCING
      mat4 mv = modelViewMatrix * instanceMatrix;
      mat3 nm = mat3(mv);
      vNormalView = normalize(nm * normal);
      vec4 wp = modelMatrix * instanceMatrix * vec4(position, 1.0);
    #else
      vNormalView = normalize(normalMatrix * normal);
      vec4 wp = modelMatrix * vec4(position, 1.0);
    #endif
    vWorldPos = wp.xyz;
    #ifdef USE_INSTANCING
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
    #else
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    #endif
  }
`;

const METAL_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vNormalView;
  varying vec3 vWorldPos;
  uniform vec3 uColor;
  uniform float uOpacity, uGlint, uTone;

  void main() {
    vec3 n = normalize(vNormalView);
    vec3 keyLight = normalize(vec3(-0.45, 0.65, 0.85));
    vec3 rimLight = normalize(vec3(0.65, -0.5, 0.55));
    vec3 viewDir = vec3(0.0, 0.0, 1.0);

    float diff = 0.45 + 0.55 * max(dot(n, keyLight), 0.0);
    vec3 halfKey = normalize(keyLight + viewDir);
    vec3 halfRim = normalize(rimLight + viewDir);
    float specKey = pow(max(dot(n, halfKey), 0.0), 18.0);
    float specRim = pow(max(dot(n, halfRim), 0.0), 12.0);
    float fresnel = pow(1.0 - abs(n.z), 2.2);

    // Anisotropic machined glint sweeping across the bevel.
    float angle = atan(vWorldPos.y, vWorldPos.x);
    float aniso = pow(0.5 + 0.5 * cos(angle * 2.0 - 0.7), 4.0);
    float spec = (specKey * 0.72 + specRim * 0.35 + fresnel * 0.28 + aniso * 0.25 * uGlint);

    // Lighten on bright glints in dark mode, deepen contrast slightly in light mode.
    vec3 lit = mix(uColor * (0.72 + 0.28 * diff), vec3(1.0), clamp(spec * 0.55 * uTone, 0.0, 0.65));
    float alpha = clamp(uOpacity * (0.78 + 0.32 * spec), 0.0, 0.96);
    gl_FragColor = vec4(lit, alpha);
  }
`;

// Expanding anti-aliased click/toggle pulse fading smoothly to 0 before the 14px bleed edge.
const PULSE_VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

const PULSE_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform float uInnerR, uOuterR, uPulse, uTone;
  uniform vec3 uColor;

  void main() {
    float live = step(0.001, uPulse) * step(uPulse, 0.999);
    if (live < 0.5) {
      gl_FragColor = vec4(0.0);
      return;
    }
    float r = length(vPx);
    float safeOuter = max(uOuterR - 1.2, uInnerR + 2.0);
    float safeFade = smoothstep(safeOuter, safeOuter - 3.6, r);
    float targetR = mix(uInnerR + 0.5, safeOuter - 1.0, 1.0 - pow(1.0 - uPulse, 2.2));
    float width = mix(1.0, 2.0, uPulse);
    float ring = exp(-pow((r - targetR) / width, 2.0));
    float fade = (1.0 - smoothstep(0.15, 1.0, uPulse)) * smoothstep(uInnerR - 0.5, uInnerR + 1.0, r);
    float alpha = clamp(ring * fade * safeFade * 0.72 * uTone, 0.0, 0.85);
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/** One 3D escapement dial instance on the shared stage. Frames only while ratcheting or settling. */
export function createGlyphMechanismView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): GlyphMechanismView {
  const scene = new THREE.Scene();
  const fov = 28;
  const camera = new THREE.PerspectiveCamera(fov, 1, 1, 1000);

  const root = new THREE.Group();
  scene.add(root);

  const dialGroup = new THREE.Group();
  const balanceGroup = new THREE.Group();
  root.add(dialGroup);
  root.add(balanceGroup);

  const ringUniforms = {
    uColor: { value: new THREE.Vector3(0.92, 0.93, 0.96) },
    uOpacity: { value: 0.42 },
    uGlint: { value: 0.3 },
    uTone: { value: 1 },
  };
  const tickUniforms = {
    uColor: { value: new THREE.Vector3(0.92, 0.93, 0.96) },
    uOpacity: { value: 0.55 },
    uGlint: { value: 0.3 },
    uTone: { value: 1 },
  };
  const arcUniforms = {
    uColor: { value: new THREE.Vector3(0.92, 0.93, 0.96) },
    uOpacity: { value: 0.35 },
    uGlint: { value: 0.3 },
    uTone: { value: 1 },
  };
  const pulseUniforms = {
    uInnerR: { value: 23 },
    uOuterR: { value: 37 },
    uPulse: { value: 0 },
    uTone: { value: 1 },
    uColor: { value: new THREE.Vector3(0.92, 0.93, 0.96) },
  };

  const makeMetalMat = (uniforms: typeof ringUniforms): THREE.ShaderMaterial =>
    new THREE.ShaderMaterial({
      vertexShader: METAL_VERTEX,
      fragmentShader: METAL_FRAGMENT,
      uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    });

  const ringMat = makeMetalMat(ringUniforms);
  const tickMat = makeMetalMat(tickUniforms);
  const arcMat = makeMetalMat(arcUniforms);

  // Unit-normalized 3D escapement geometry, scaled accurately in layout() to match button radius.
  const escapementRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.028, 16, 72), ringMat);
  dialGroup.add(escapementRing);

  const tickGeo = new THREE.BoxGeometry(1, 1, 1);
  const ticks = new THREE.InstancedMesh(tickGeo, tickMat, TICK_COUNT);
  dialGroup.add(ticks);

  const arcGeo = new THREE.TorusGeometry(1, 0.017, 12, 36, Math.PI * 0.32);
  const arcA = new THREE.Mesh(arcGeo, arcMat);
  const arcB = new THREE.Mesh(arcGeo, arcMat);
  arcB.rotation.z = Math.PI;
  balanceGroup.add(arcA, arcB);

  const pulsePlane = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShaderMaterial({
      vertexShader: PULSE_VERTEX,
      fragmentShader: PULSE_FRAGMENT,
      uniforms: pulseUniforms,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    }),
  );
  pulsePlane.position.z = -1.5;
  scene.add(pulsePlane);

  const dummy = new THREE.Object3D();
  let width = 74;
  let height = 74;
  let bleed = 14;

  const layout = (): void => {
    const size = Math.max(1, Math.min(width, height));
    const outerR = size / 2;
    const innerR = Math.max(8, outerR - bleed);

    camera.aspect = width / Math.max(1, height);
    const halfRad = THREE.MathUtils.degToRad(fov * 0.5);
    camera.position.set(0, 0, outerR / Math.tan(halfRad));
    camera.updateProjectionMatrix();

    // Precision machined proportions inside the 14px bleed (innerR..outerR-2px).
    const ringR = innerR + Math.min(bleed * 0.24, 3.2);
    escapementRing.scale.set(ringR, ringR, ringR);

    const tickBaseR = innerR + Math.min(bleed * 0.44, 5.8);
    const majorLen = Math.min(bleed * 0.34, 4.4);
    const minorLen = Math.min(bleed * 0.2, 2.5);
    for (let i = 0; i < TICK_COUNT; i += 1) {
      const a = (i / TICK_COUNT) * TAU;
      const major = i % 4 === 0;
      const len = major ? majorLen : minorLen;
      const thick = major ? 1.15 : 0.72;
      const depth = major ? 1.6 : 1.0;
      const r = tickBaseR + len * 0.35;
      dummy.position.set(Math.cos(a) * r, Math.sin(a) * r, 0);
      dummy.rotation.set(0, 0, a);
      dummy.scale.set(len, thick, depth);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    ticks.instanceMatrix.needsUpdate = true;

    const arcR = innerR + Math.min(bleed * 0.74, 10.2);
    arcA.scale.set(arcR, arcR, arcR);
    arcB.scale.set(arcR, arcR, arcR);

    pulsePlane.scale.set(width, height, 1);
    pulseUniforms.uInnerR.value = innerR;
    pulseUniforms.uOuterR.value = outerR;
  };

  let input: GlyphInput = { on: false, hover: false, pressed: false, disabled: false };
  let started = false;

  // Ratchet spring state for escapement dial + counter-rotating balance arcs.
  let turn = 0;
  let turnVel = 0;
  let turnTarget = 0;
  let counter = 0;
  let counterTarget = 0;
  let open = 0;
  let onVal = 0;
  let compress = 0;
  let compVel = 0;
  let pulse = 1;

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const seconds = dt / 1000;

    const openTo = input.disabled ? 0 : input.hover ? 1 : input.on ? 0.65 : 0;
    const onTo = input.on && !input.disabled ? 1 : 0;

    // Mechanical escapement detent spring.
    turnVel += ((turnTarget - turn) * 310 - turnVel * 20) * seconds;
    turn += turnVel * seconds;
    if (Math.abs(turnTarget - turn) < 0.002 && Math.abs(turnVel) < 0.02) {
      turn = turnTarget;
      turnVel = 0;
    }

    counter = approach(counter, counterTarget, dt, reveal * 0.32);
    open = approach(open, openTo, dt, reveal * 0.24);
    onVal = approach(onVal, onTo, dt, reveal * 0.24);

    // Tactile press compression spring.
    const compGoal = input.pressed && !input.disabled ? 1 : 0;
    compVel += ((compGoal - compress) * 440 - compVel * (input.pressed ? 38 : 16)) * seconds;
    compress += compVel * seconds;
    if (Math.abs(compGoal - compress) < 0.004 && Math.abs(compVel) < 0.04) {
      compress = compGoal;
      compVel = 0;
    }

    pulse = Math.min(1, pulse + dt / (reveal * 1.1));

    const dim = input.disabled ? 0.32 : 1;
    const activeLevel = Math.max(open, onVal);
    const tilt = 0.22 * open + 0.14 * onVal;

    dialGroup.rotation.z = turn;
    balanceGroup.rotation.z = counter;
    root.rotation.x = Math.sin(turn * 1.5) * tilt;
    root.rotation.y = Math.cos(turn * 1.5) * tilt;
    const s = 1 - 0.06 * compress + 0.025 * open;
    root.scale.set(s, s, s);
    root.position.z = -2.2 * compress;

    ringUniforms.uOpacity.value = (0.26 + 0.42 * activeLevel) * dim;
    tickUniforms.uOpacity.value = (0.34 + 0.52 * activeLevel) * dim;
    arcUniforms.uOpacity.value = (0.16 + 0.54 * activeLevel) * dim;

    const glint = 0.25 + 0.75 * activeLevel + Math.min(0.6, Math.abs(turnVel) * 0.12);
    ringUniforms.uGlint.value = glint;
    tickUniforms.uGlint.value = glint;
    arcUniforms.uGlint.value = glint;

    pulseUniforms.uPulse.value = pulse < 1 ? pulse : 0;

    return (
      turn !== turnTarget ||
      turnVel !== 0 ||
      counter !== counterTarget ||
      open !== openTo ||
      onVal !== onTo ||
      compress !== compGoal ||
      pulse < 1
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
      if (started && !next.disabled) {
        if (next.hover && !previous.hover) {
          turnTarget += TAU / 12;
          counterTarget -= TAU / 16;
        }
        if (next.on !== previous.on) {
          const dir = next.on ? 1 : -1;
          turnTarget += dir * (TAU / 4);
          counterTarget -= dir * (TAU / 6);
          pulse = 0;
        } else if (previous.pressed && !next.pressed) {
          turnTarget += TAU / 6;
          counterTarget -= TAU / 8;
          pulse = 0;
        }
      } else if (!started && next.on) {
        onVal = 1;
      }
      started = true;
      view.invalidate();
    },
    shape(nextBleed) {
      bleed = Math.max(0, nextBleed);
      layout();
      view.invalidate();
    },
    color(rgb) {
      const r = rgb[0] ?? 0.9;
      const g = rgb[1] ?? 0.9;
      const b = rgb[2] ?? 0.9;
      const luma = (r + g + b) / 3;
      const tone = luma < 0.45 ? 0.78 : 1;
      for (const u of [ringUniforms, tickUniforms, arcUniforms]) {
        u.uColor.value.set(r, g, b);
        u.uTone.value = tone;
      }
      pulseUniforms.uColor.value.set(r, g, b);
      pulseUniforms.uTone.value = tone;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
