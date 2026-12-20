import * as THREE from "three";
import { createStageView, disposeObject3D, type StageStatus } from "@/lib/thesa-gl/three";

/** The selected tab in CSS pixels, measured from the effect root's top left. */
export interface TabBox {
  left: number;
  width: number;
  top: number;
  height: number;
  bleed?: number;
}

export interface ShiftingRailView {
  /** `travel` flows to the box; otherwise it snaps (layout and scroll changes). */
  target(box: TabBox, travel: boolean): void;
  colors(ink: readonly number[], shine: readonly number[]): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
  varying vec2 vPx;
  void main() {
    vPx = (modelMatrix * vec4(position, 1.0)).xy;
    gl_Position = projectionMatrix * viewMatrix * vec4(vPx, position.z, 1.0);
  }
`;

// 3D liquid-mercury luminous glass pill with elastic droplet metaball stretch and crisp fluid wake ripples.
const SURFACE = /* glsl */ `
  precision highp float;
  varying vec2 vPx;
  uniform vec2 uHalfSize;
  uniform float uBleed, uX, uHalfW, uCenterY, uTabH, uStretch, uTrail, uSplash, uFlow, uTone;
  uniform vec3 uInk, uShine;

  float roundBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  // Smooth polynomial minimum for elastic liquid-mercury droplet fusion.
  float smin(float a, float b, float k) {
    float h = clamp(0.5 + 0.5 * (b - a) / max(k, 0.001), 0.0, 1.0);
    return mix(b, a, h) - k * h * (1.0 - h);
  }

  void main() {
    vec2 trackHalf = max(uHalfSize - vec2(uBleed), vec2(4.0));
    float trackR = min(trackHalf.x, min(trackHalf.y, 10.0));
    float trackD = roundBox(vPx, trackHalf, trackR);
    float bleedLimit = max(uBleed - 0.8, 1.0);
    float safeFade = smoothstep(bleedLimit, max(bleedLimit - 4.0, 0.0), trackD);
    if (safeFade <= 0.002) {
      gl_FragColor = vec4(0.0);
      return;
    }

    // 1. Elastic liquid-mercury droplet pill (main pill fused with trailing elastic droplet bulb).
    vec2 p = vPx - vec2(uX, uCenterY);
    float pinchY = 1.0 - 0.16 * uStretch;
    float pillHalfH = max(6.0, (uTabH * 0.5 - 1.5) * pinchY);
    float pillHalfW = max(10.0, uHalfW + uStretch * 5.0);
    float pillR = min(pillHalfW, min(pillHalfH, 8.0));

    float dMain = roundBox(p, vec2(pillHalfW, pillHalfH), pillR);

    // Trailing elastic mercury bulb that stretches behind while jumping between tabs.
    float trailLen = clamp(uTrail, -80.0, 80.0);
    vec2 tailP = p - vec2(trailLen * 0.52, 0.0);
    float tailHalfW = max(5.0, pillHalfW * (0.42 + 0.34 * uStretch));
    float tailHalfH = max(4.0, pillHalfH * (0.76 - 0.14 * uStretch));
    float dTail = roundBox(tailP, vec2(tailHalfW, tailHalfH), min(tailHalfW, tailHalfH));

    float d = uStretch > 0.015 ? smin(dMain, dTail, 7.5 * uStretch + 1.5) : dMain;
    float insidePill = 1.0 - smoothstep(-0.9, 0.75, d);

    // 3D curved mercury-glass specular shading (translucent interior so tab text stays razor-sharp).
    float normY = clamp((p.y / max(pillHalfH, 1.0)) * 0.5 + 0.5, 0.0, 1.0);
    float innerDepth = max(-d, 0.0);
    float rim = exp(-pow(d / 1.35, 2.0));
    float topSpecular = smoothstep(0.55, 1.0, normY) * exp(-innerDepth / 4.2) * insidePill;
    float caustic = (0.5 + 0.5 * sin(p.x * 0.09 - uFlow * 2.2 + normY * 3.1)) * insidePill;
    float domeFill = insidePill * (0.09 + 0.05 * caustic + 0.06 * smoothstep(0.15, 0.95, normY));
    float mercuryPill = domeFill + topSpecular * 0.38 + rim * (0.46 + 0.24 * uStretch);

    // 2. Crisp fluid wake ripples along the pill track behind the traveling droplet.
    float inTrack = 1.0 - smoothstep(-1.0, 1.2, trackD);
    vec2 wakeP = p - vec2(trailLen * 0.75, 0.0);
    float wakeR = length(vec2(wakeP.x * 0.65, wakeP.y * 1.25));
    float wakeWave = pow(0.5 + 0.5 * sin(wakeR * 0.52 - uFlow * 3.8), 3.0);
    float wakeEnv = exp(-pow(wakeP.x / max(pillHalfW * 1.15, 24.0), 2.0) - pow(wakeP.y / max(pillHalfH * 1.25, 12.0), 2.0));
    float wakeRipples = wakeWave * wakeEnv * uStretch * inTrack * 0.42;

    // 3. Expanding liquid landing ripple crest fading cleanly before the 10px bleed edge.
    float splashLive = step(0.001, uSplash) * step(uSplash, 0.999);
    float waveDist = mix(0.6, min(bleedLimit - 1.2, 8.2), 1.0 - pow(1.0 - uSplash, 2.1));
    float splashRing = exp(-pow((d - waveDist) / mix(1.0, 1.85, uSplash), 2.0));
    float splashFade = (1.0 - smoothstep(0.15, 1.0, uSplash)) * smoothstep(-0.5, 0.6, d);
    float landingRipple = splashRing * splashFade * splashLive * 0.62;

    float alpha = clamp((mercuryPill + wakeRipples + landingRipple) * safeFade * uTone, 0.0, 0.78);
    float specMix = clamp(topSpecular * 0.65 + rim * 0.35 + landingRipple * 0.4, 0.0, 0.55);
    vec3 color = mix(uInk, mix(uInk, vec3(1.0), 0.75), specMix * uTone);
    gl_FragColor = vec4(color, alpha);
  }
`;

/** One effect instance on the shared stage; frames only while the liquid mercury pill is moving or settling. */
export function createShiftingRailView(
  canvas: HTMLCanvasElement,
  reveal: number,
  onStatus: (status: StageStatus) => void,
): ShiftingRailView {
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, -1000, 1000);
  camera.position.z = 100;

  const uniforms = {
    uHalfSize: { value: new THREE.Vector2(1, 1) },
    uBleed: { value: 10 },
    uX: { value: 0 },
    uHalfW: { value: 0 },
    uCenterY: { value: 0 },
    uTabH: { value: 36 },
    uStretch: { value: 0 },
    uTrail: { value: 0 },
    uSplash: { value: 0 },
    uFlow: { value: 0 },
    uTone: { value: 1 },
    uInk: { value: new THREE.Vector3(1, 1, 1) },
    uShine: { value: new THREE.Vector3(0, 0, 0) },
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

  let box: TabBox | null = null;
  let width = 0;
  let height = 0;
  let x = 0;
  let velocity = 0;
  let half = 0;
  let trail = 0;
  let splash = 1;
  let moving = false;

  const goalX = (): number => (box ? box.left + box.width / 2 - width / 2 : 0);
  const goalHalf = (): number => (box ? Math.max(10, box.width / 2 - 1) : 0);

  const place = (): void => {
    if (!box) return;
    uniforms.uCenterY.value = height / 2 - (box.top + box.height / 2);
    uniforms.uTabH.value = box.height;
    if (typeof box.bleed === "number") {
      uniforms.uBleed.value = box.bleed;
    }
  };
  const snap = (): void => {
    x = trail = goalX();
    half = goalHalf();
    velocity = 0;
    moving = false;
  };
  const write = (): void => {
    uniforms.uX.value = x;
    uniforms.uHalfW.value = half;
    uniforms.uStretch.value = Math.min(1, Math.abs(velocity) / 420);
    uniforms.uTrail.value = trail - x;
    uniforms.uSplash.value = splash < 1 ? splash : 0;
  };

  const update = (_time: number, rawDt: number): boolean => {
    const dt = Math.min(32, rawDt || 16);
    const seconds = dt / 1000;
    const to = goalX();
    // Elastic mercury spring physics.
    velocity += ((to - x) * 230 - velocity * 20) * seconds;
    x += velocity * seconds;
    const squeeze = 1 - 0.14 * Math.min(1, Math.abs(to - x) / 85);
    half += (goalHalf() * squeeze - half) * (1 - Math.exp(-dt / 52));
    trail += (x - trail) * (1 - Math.exp(-dt / 95));
    uniforms.uFlow.value += Math.abs(velocity) * seconds * 0.045;
    if (moving && Math.abs(to - x) < 7) {
      moving = false;
      splash = 0;
    }
    splash = Math.min(1, splash + dt / (reveal * 1.05));
    const rest =
      !moving &&
      splash >= 1 &&
      Math.abs(to - x) < 0.3 &&
      Math.abs(velocity) < 3 &&
      Math.abs(half - goalHalf()) < 0.3 &&
      Math.abs(trail - x) < 0.5;
    if (rest) snap();
    write();
    return !rest;
  };

  const view = createStageView(canvas, {
    scene,
    camera,
    update,
    onResize: (w, h) => {
      width = w;
      height = h;
      uniforms.uHalfSize.value.set(w / 2, h / 2);
      surface.scale.set(w, h, 1);
      camera.left = -w / 2;
      camera.right = w / 2;
      camera.top = h / 2;
      camera.bottom = -h / 2;
      camera.updateProjectionMatrix();
      place();
      if (!moving) snap();
      write();
    },
    onStatus,
  });

  return {
    target(next, travel) {
      const first = box === null;
      box = next;
      width = canvas.clientWidth;
      height = canvas.clientHeight;
      place();
      if (first || !travel) {
        snap();
        splash = 1;
      } else {
        moving = true;
      }
      write();
      view.invalidate();
    },
    colors(ink, shine) {
      const r = ink[0] ?? 1;
      const g = ink[1] ?? 1;
      const b = ink[2] ?? 1;
      uniforms.uInk.value.set(r, g, b);
      uniforms.uShine.value.set(shine[0] ?? 0, shine[1] ?? 0, shine[2] ?? 0);
      const luma = (r + g + b) / 3;
      uniforms.uTone.value = luma < 0.45 ? 0.72 : 1;
      view.invalidate();
    },
    dispose() {
      view.dispose();
      disposeObject3D(scene);
    },
  };
}
