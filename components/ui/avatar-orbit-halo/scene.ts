import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

export interface HaloInput {
  presence: string;
  selected: boolean;
  /** Hover or keyboard focus. */
  active: boolean;
}

export interface OrbitHaloView {
  apply(input: HaloInput): void;
  /** Face radius in CSS pixels. */
  shape(radius: number): void;
  colors(ink: readonly number[]): void;
  dispose(): void;
}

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
  uniform float uFace, uEdge, uEnergy, uSelect, uPulse, uPresenceBeat, uPresenceMode, uTone;
  uniform vec3 uInk;

  void main() {
    float r = length(vPx);
    float outside = smoothstep(uFace - 0.3, uFace + 0.8, r);
    if (outside <= 0.001) {
      gl_FragColor = vec4(0.0);
      return;
    }

    float outDist = max(r - uFace, 0.0);
    // Fade smoothly to 0.0 before 12px (safely inside 14px bleed).
    float maxReach = min(11.8, max(uEdge - uFace - 1.2, 6.0));
    float edgeFade = 1.0 - smoothstep(maxReach * 0.62, maxReach, outDist);

    // Subtle ambient collar hugging the circular avatar rim.
    float aura = exp(-pow(outDist / 3.2, 2.0)) * (0.1 + 0.14 * uEnergy + 0.12 * uSelect);

    // Join/activation ripple wave expanding outward.
    float joinWave = outDist - uPulse * (maxReach * 0.85);
    float joinRing = exp(-joinWave * joinWave / 2.8) * (1.0 - uPulse) * step(0.001, uPulse) * 0.55;

    // Synchronized presence pulse (online = radiant wave, busy = crisp double-beat, away = calm breath).
    float presRing = 0.0;
    if (uPresenceMode > 0.5 && uPresenceMode < 1.5) {
      // online
      float w = outDist - uPresenceBeat * (maxReach * 0.86);
      float env = sin(3.14159265 * uPresenceBeat) * (1.0 - uPresenceBeat * 0.65);
      presRing = exp(-w * w / 2.4) * env * 0.42;
    } else if (uPresenceMode >= 1.5 && uPresenceMode < 2.5) {
      // busy (double-beat pulse)
      float b1 = fract(uPresenceBeat * 2.0);
      float w1 = outDist - b1 * (maxReach * 0.72);
      float env1 = (1.0 - b1) * step(uPresenceBeat, 0.72);
      presRing = exp(-w1 * w1 / 1.9) * env1 * 0.46;
    } else if (uPresenceMode >= 2.5) {
      // away (gentle slow breath)
      float breath = 0.5 - 0.5 * cos(uPresenceBeat * 6.2831853);
      presRing = exp(-pow((outDist - 2.6 - breath * 2.2) / 2.4, 2.0)) * (0.16 + 0.14 * breath);
    }

    float alpha = clamp((aura + joinRing + presRing) * uTone, 0.0, 0.72) * outside * edgeFade;
    gl_FragColor = vec4(uInk, alpha);
  }
`;

const RING_VERTEX = /* glsl */ `
  varying vec3 vNormalView;
  varying vec3 vWorldPos;
  varying float vAngle;
  void main() {
    vAngle = atan(position.y, position.x);
    vNormalView = normalize(normalMatrix * normal);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const RING_FRAGMENT = /* glsl */ `
  precision highp float;
  varying vec3 vNormalView;
  varying vec3 vWorldPos;
  varying float vAngle;
  uniform vec3 uInk;
  uniform float uSpin, uEnergy, uSelect, uOpacity, uTone, uFace;

  const float TAU = 6.2831853;

  void main() {
    // 3D depth shading: near side of the tilted gyroscopic ring is brighter and crisper.
    float depthFactor = clamp(0.55 + (vWorldPos.z / max(uFace * 1.4, 12.0)) * 0.65, 0.25, 1.0);

    // Crisp anti-aliased specular highlight from top-left key light + traveling orbital glint.
    vec3 n = normalize(vNormalView);
    vec3 lightDir = normalize(vec3(-0.45, 0.7, 0.85));
    float spec = pow(max(dot(n, lightDir), 0.0), 10.0);
    float fresnel = pow(1.0 - abs(n.z), 1.6);

    float normAngle = fract(vAngle / TAU);
    float dHead = abs(fract(normAngle - uSpin + 0.5) - 0.5);
    float glint = exp(-dHead * dHead * 42.0);
    float tail = exp(-fract(uSpin - normAngle) * 7.5) * 0.45;

    float baseAlpha = (0.36 + 0.34 * depthFactor + 0.25 * uSelect) * (0.65 + 0.35 * uEnergy);
    float highlight = (spec * 0.48 + (glint * 0.75 + tail * 0.35) * (0.45 + 0.55 * uEnergy));
    float edgeSoft = 1.0 - fresnel * 0.35;

    vec3 col = mix(uInk, vec3(1.0), clamp(glint * 0.32 + spec * 0.22, 0.0, 0.42) * uTone);
    float alpha = clamp((baseAlpha + highlight) * edgeSoft * uOpacity * uTone, 0.0, 0.96);
    gl_FragColor = vec4(col, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.002 ? to : next;
};

/**
 * One avatar on the shared stage: a real Three.js 3D tilted gyroscopic ring with crisp
 * specular highlights + a refined presence pulse synchronized to online/busy/away status.
 */
export function createOrbitHaloView(
  canvas: HTMLCanvasElement,
  timing: { panel: number; reveal: number },
  onStatus: (status: StageStatus) => void,
): OrbitHaloView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -400, 400);
  camera.position.z = 200;

  // 1. Planar presence pulse layer (strictly outside face, fading before 12px).
  const pulseUniforms = {
    uFace: { value: 24 },
    uEdge: { value: 38 },
    uEnergy: { value: 0.3 },
    uSelect: { value: 0 },
    uPulse: { value: 0 },
    uPresenceBeat: { value: 0 },
    uPresenceMode: { value: 0 },
    uTone: { value: 1 },
    uInk: { value: new THREE.Vector3() },
  };
  const pulseQuad = new THREE.Mesh(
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
  pulseQuad.position.z = -40;
  scene.add(pulseQuad);

  // 2. Primary 3D tilted gyroscopic ring (real Three.js TorusGeometry).
  const ring1Uniforms = {
    uInk: { value: new THREE.Vector3() },
    uSpin: { value: 0.15 },
    uEnergy: { value: 0.3 },
    uSelect: { value: 0 },
    uOpacity: { value: 0.95 },
    uTone: { value: 1 },
    uFace: { value: 24 },
  };
  const ring1 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.044, 20, 96),
    new THREE.ShaderMaterial({
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      uniforms: ring1Uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    }),
  );
  scene.add(ring1);

  // 3. Secondary counter-tilted thin 3D gyroscopic gimbal (visible on busy / active).
  const ring2Uniforms = {
    uInk: { value: new THREE.Vector3() },
    uSpin: { value: 0.65 },
    uEnergy: { value: 0.3 },
    uSelect: { value: 0 },
    uOpacity: { value: 0 },
    uTone: { value: 1 },
    uFace: { value: 24 },
  };
  const ring2 = new THREE.Mesh(
    new THREE.TorusGeometry(1, 0.03, 16, 84),
    new THREE.ShaderMaterial({
      vertexShader: RING_VERTEX,
      fragmentShader: RING_FRAGMENT,
      uniforms: ring2Uniforms,
      transparent: true,
      depthTest: true,
      depthWrite: false,
    }),
  );
  scene.add(ring2);

  let input: HaloInput = { presence: "none", selected: false, active: false };
  let faceRadius = 24;
  let edgeRadius = 38;
  let started = false;
  let pulse = 1;
  let clock = 0;
  let spin = 0.15;
  let energy = 0.3;
  let select = 0;
  let ring2Alpha = 0;

  const updateScale = (): void => {
    const bleed = Math.max(6, edgeRadius - faceRadius);
    const orbitR = faceRadius + Math.min(7.8, bleed * 0.56);
    const selectR = faceRadius + Math.min(4.8, bleed * 0.36);
    const r1 = orbitR + (selectR - orbitR) * select;
    ring1.scale.set(r1, r1, r1);
    const r2 = faceRadius + Math.min(9.0, bleed * 0.64);
    ring2.scale.set(r2, r2, r2);
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const { presence } = input;
    const isOnline = presence === "online";
    const isBusy = presence === "busy";
    const isAway = presence === "away";
    const isOffline = presence === "offline";
    const livePresence = isOnline || isBusy || isAway;

    const energyTo = input.active
      ? 1
      : input.selected || isOnline
        ? 0.85
        : isBusy
          ? 0.78
          : isAway
            ? 0.48
            : isOffline
              ? 0.18
              : 0.42;
    const selectTo = input.selected ? 1 : 0;
    const ring2To = (isBusy || input.active) && !input.selected ? (isBusy ? 0.72 : 0.42) : 0;

    energy = approach(energy, energyTo, dt, timing.panel);
    select = approach(select, selectTo, dt, timing.panel);
    ring2Alpha = approach(ring2Alpha, ring2To, dt, timing.panel);
    pulse = Math.min(1, pulse + dt / (timing.reveal * 1.45));

    const speed = isOnline || input.active ? 1.0 : isBusy ? 1.35 : isAway ? 0.38 : 0.0;
    if (livePresence || input.active) {
      clock += (dt / 1000) * Math.max(0.25, speed);
      spin = (spin + (dt / 1000) * (0.22 + 0.16 * energy) * Math.max(0.35, speed)) % 1;
    }

    // 3D gyroscopic tilt & precession (levels smoothly to flat concentric ring when selected).
    const tiltFactor = 1 - select;
    const baseTiltX = (isBusy ? 0.66 : 0.56) * tiltFactor;
    const baseTiltY = Math.sin(clock * 0.9) * 0.24 * tiltFactor;
    const baseRollZ = (-0.42 + Math.cos(clock * 0.65) * 0.16) * tiltFactor;
    ring1.rotation.set(baseTiltX, baseTiltY, baseRollZ);

    ring2.rotation.set(
      -0.62 * tiltFactor,
      Math.cos(clock * 1.15) * 0.3 * tiltFactor,
      (0.55 - clock * 0.35) * tiltFactor,
    );
    updateScale();

    const mode = isOnline ? 1 : isBusy ? 2 : isAway ? 3 : 0;
    const beatPeriod = isBusy ? 1.6 : isAway ? 3.2 : 2.2;
    const beat = livePresence ? (clock / beatPeriod) % 1 : 0;

    pulseUniforms.uEnergy.value = energy;
    pulseUniforms.uSelect.value = select;
    pulseUniforms.uPulse.value = pulse < 1 ? pulse : 0;
    pulseUniforms.uPresenceMode.value = mode;
    pulseUniforms.uPresenceBeat.value = beat;

    ring1Uniforms.uSpin.value = spin;
    ring1Uniforms.uEnergy.value = energy;
    ring1Uniforms.uSelect.value = select;
    ring1Uniforms.uOpacity.value = isOffline ? 0.42 : 0.96;

    ring2Uniforms.uSpin.value = (1 - spin + 0.5) % 1;
    ring2Uniforms.uEnergy.value = energy;
    ring2Uniforms.uSelect.value = select;
    ring2Uniforms.uOpacity.value = ring2Alpha;

    return (
      livePresence ||
      input.active ||
      pulse < 1 ||
      energy !== energyTo ||
      select !== selectTo ||
      ring2Alpha !== ring2To
    );
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      edgeRadius = Math.min(w, h) / 2;
      pulseUniforms.uEdge.value = edgeRadius;
      pulseQuad.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
      updateScale();
    },
    onStatus,
  });

  return {
    apply(next) {
      const previous = input;
      input = next;
      const joined = next.presence !== previous.presence && next.presence !== "offline" && next.presence !== "none";
      if (joined || (next.selected && !previous.selected)) pulse = 0;
      if (!started && next.selected) select = 1;
      started = true;
      view.invalidate();
    },
    shape(radius) {
      faceRadius = Math.max(8, radius);
      pulseUniforms.uFace.value = faceRadius;
      ring1Uniforms.uFace.value = faceRadius;
      ring2Uniforms.uFace.value = faceRadius;
      updateScale();
      view.invalidate();
    },
    colors(ink) {
      const r = ink[0] ?? 0;
      const g = ink[1] ?? 0;
      const b = ink[2] ?? 0;
      pulseUniforms.uInk.value.set(r, g, b);
      ring1Uniforms.uInk.value.set(r, g, b);
      ring2Uniforms.uInk.value.set(r, g, b);
      const tone = (r + g + b) / 3 < 0.5 ? 0.78 : 1;
      pulseUniforms.uTone.value = tone;
      ring1Uniforms.uTone.value = tone;
      ring2Uniforms.uTone.value = tone;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
