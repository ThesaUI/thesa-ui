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
  /** CSS pixels: canvas extent behind the link, ahead of it, and above/below it. */
  shape(tail: number, lead: number, bleed: number): void;
  color(rgb: readonly number[]): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  uniform vec2 uSize;
  void main() {
    vPx = (position.xy + 0.5) * uSize;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;

// Pixel space with the origin at the bottom left. "Forward" is +x; CSS mirrors the layer for "back".
const SURFACE = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uSize;
  uniform float uTail, uLead, uBleed, uOpen, uSqueeze, uShot, uTime;
  uniform vec3 uColor;

  float hash(float n) { return fract(sin(n * 91.345) * 43758.5453); }

  void main() {
    float x0 = uTail;
    float x1 = uSize.x - uLead;
    float y = uBleed + 1.0;
    vec2 gate = vec2(x1 + uLead * 0.5, y + 8.0);
    vec2 p = vPx;

    // Light trail under the underline, brighter towards the destination.
    float along = clamp((p.x - x0) / max(x1 - x0, 1.0), 0.0, 1.0);
    float span = smoothstep(x0 - 8.0, x0 + 4.0, p.x) * (1.0 - smoothstep(gate.x - 4.0, gate.x + 2.0, p.x));
    float below = y - p.y;
    float trail = exp(-abs(below - 3.0) / 3.0) * step(-1.0, below) * span * along * uOpen * 0.55;

    // Portal: a narrow upright ring past the end of the link.
    vec2 radii = vec2(4.0 + 3.0 * uOpen - 2.0 * uSqueeze, 9.0 + 5.0 * uOpen - 3.0 * uSqueeze);
    vec2 q = (p - gate) / radii;
    float r = (length(q) - 1.0) * 5.0;
    float swirl = 0.65 + 0.35 * sin(atan(q.y, q.x) * 2.0 - uTime * 5.0);
    float flash = sin(3.14159 * clamp((uShot - 0.45) / 0.55, 0.0, 1.0));
    float ring = exp(-r * r * 0.9) * swirl * (0.2 + 0.8 * uOpen) + exp(-abs(r) / 1.8) * (0.22 * uOpen + 0.8 * flash);

    // A few particles drifting along the path into the portal.
    float dots = 0.0;
    for (int i = 0; i < 14; i++) {
      float f = float(i);
      float t = fract(hash(f) + uTime * (0.18 + 0.2 * hash(f + 3.0)));
      float px = mix(x0, gate.x, t);
      float spread = (hash(f + 7.0) - 0.5) * 12.0 * (1.0 - t);
      float lift = smoothstep(x1 - 6.0, gate.x, px) * 8.0;
      float d = length(p - vec2(px, y - 4.0 + spread * 0.7 + lift));
      dots += exp(-d * d / (1.2 + 1.6 * hash(f + 11.0))) * smoothstep(0.0, 0.15, t) * (1.0 - smoothstep(0.9, 1.0, t));
    }
    dots *= uOpen * 0.9;

    // Activation: a comet runs the underline and enters the portal.
    float head = mix(x0, gate.x, min(uShot / 0.6, 1.0));
    float behind = head - p.x;
    float shot = step(0.001, uShot) * (1.0 - smoothstep(0.55, 0.75, uShot))
      * exp(-max(behind, 0.0) / 22.0) * step(-3.0, behind)
      * exp(-abs(p.y - y - smoothstep(x1, gate.x, p.x) * 8.0) / 2.5);

    // Fade before every canvas edge, and keep clear of the glyphs.
    vec2 edge = min(p, uSize - p);
    float fade = smoothstep(0.0, 11.0, edge.x) * smoothstep(0.0, 7.0, edge.y);
    float clear = 1.0 - 0.85 * smoothstep(x0 - 6.0, x0, p.x) * (1.0 - smoothstep(x1 - 2.0, x1 + 4.0, p.x)) * smoothstep(y - 2.0, y + 5.0, p.y);

    float alpha = clamp(trail + ring + dots + shot, 0.0, 1.0) * fade * clear;
    gl_FragColor = vec4(uColor, alpha);
  }
`;

const approach = (from: number, to: number, dt: number, tau: number): number => {
  const next = from + (to - from) * (1 - Math.exp(-dt / tau));
  return Math.abs(to - next) < 0.004 ? to : next;
};

/**
 * One effect instance on the shared stage. Particles drift for a few seconds after hover or focus, then
 * the last frame stays; nothing loops while the link rests.
 */
export function createPortalTraceView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): PortalTraceView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const uniforms = {
    uSize: { value: new THREE.Vector2(1, 1) },
    uTail: { value: 0 },
    uLead: { value: 0 },
    uBleed: { value: 0 },
    uOpen: { value: 0 },
    uSqueeze: { value: 0 },
    uShot: { value: 0 },
    uTime: { value: 0 },
    uColor: { value: new THREE.Vector3() },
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
  surface.frustumCulled = false;
  scene.add(surface);

  let input: PortalInput = { active: false, hover: false, pressed: false };
  let drift = 0;
  let shot = 1;

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(48, rawDt || 16);
    const openTo = input.hover || input.active ? 1 : 0;
    const squeezeTo = input.pressed ? 1 : 0;
    uniforms.uOpen.value = approach(uniforms.uOpen.value, openTo, dt, reveal * 0.35);
    uniforms.uSqueeze.value = approach(uniforms.uSqueeze.value, squeezeTo, dt, reveal * 0.15);
    shot = Math.min(1, shot + dt / (reveal * 1.4));
    uniforms.uShot.value = shot < 1 ? shot : 0;
    const drifting = drift > 0 && openTo === 1;
    if (drifting) {
      drift -= dt;
      uniforms.uTime.value += dt / 1000;
    }
    return drifting || shot < 1 || uniforms.uOpen.value !== openTo || uniforms.uSqueeze.value !== squeezeTo;
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => uniforms.uSize.value.set(w, h),
    onStatus,
  });

  return {
    apply(next) {
      if (next.hover && !input.hover) drift = reveal * 6;
      if (next.active && !input.active) {
        shot = 0;
        drift = Math.max(drift, reveal * 2);
      }
      input = next;
      view.invalidate();
    },
    shape(tail, lead, bleed) {
      uniforms.uTail.value = tail;
      uniforms.uLead.value = lead;
      uniforms.uBleed.value = bleed;
      view.invalidate();
    },
    color(rgb) {
      uniforms.uColor.value.set(rgb[0] ?? 0, rgb[1] ?? 0, rgb[2] ?? 0);
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
