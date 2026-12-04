import type * as THREE from "three";
import { clampDpr } from "./context";
import { createThreeRenderer, disposeObject3D } from "./three";

/**
 * One hidden WebGL renderer shared by every view. Each view owns a 2D canvas;
 * a frame is rendered on the shared canvas and copied into it, so any number of
 * effects costs one WebGL context and keeps normal DOM stacking.
 *
 * The target canvas must be sized by CSS (its backing store follows
 * clientWidth/Height times DPR, max 2). Reduced motion is the caller's job.
 */

export type StageStatus = "ready" | "lost" | "fallback";

export interface StageViewOptions {
  scene: THREE.Scene;
  camera: THREE.Camera;
  /** Called before each render. Return true to request another frame. */
  update?: (timeMs: number, dtMs: number) => boolean | void;
  onResize?: (cssW: number, cssH: number) => void;
  /** The first call happens inside createStageView, before it returns. */
  onStatus?: (status: StageStatus) => void;
}

export interface StageView {
  invalidate(): void;
  dispose(): void;
}

/** Longest backing-store side, in device pixels, that zoom may scale a view up to. */
const MAX_SIDE = 2048;

interface ViewState {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  opts: StageViewOptions;
  dirty: boolean;
  inView: boolean;
  /** Time of the previous frame while animating, -1 after idle or a skip. */
  last: number;
  cssW: number;
  cssH: number;
}

interface Stage {
  views: Set<ViewState>;
  add(view: ViewState): void;
  remove(view: ViewState): void;
  schedule(): void;
}

let current: Stage | null = null;

function setStatus(canvas: HTMLCanvasElement, opts: StageViewOptions, status: StageStatus): void {
  canvas.setAttribute("data-gl-status", status);
  opts.onStatus?.(status);
}

function openStage(): Stage | null {
  const source = document.createElement("canvas");
  let kit: ReturnType<typeof createThreeRenderer>;
  try {
    kit = createThreeRenderer(source);
  } catch (e) {
    console.warn("[thesa-gl] shared stage unavailable", e);
    return null;
  }
  if (!kit) return null;
  const { renderer } = kit;
  // Sizes below are in device pixels.
  renderer.setPixelRatio(1);

  const views = new Set<ViewState>();
  let frame = 0;
  let lost = false;
  // The shared buffer only grows: reallocating it per view would cost every frame.
  let width = 0;
  let height = 0;

  const drawable = (v: ViewState): boolean =>
    v.inView && v.canvas.clientWidth > 0 && v.canvas.clientHeight > 0;

  const schedule = (): void => {
    if (frame !== 0 || lost || document.visibilityState === "hidden") return;
    for (const v of views) {
      if (v.dirty && drawable(v)) {
        frame = requestAnimationFrame(tick);
        return;
      }
    }
  };

  const draw = (v: ViewState, time: number): void => {
    const { canvas, ctx, opts } = v;
    const cssW = canvas.clientWidth;
    const cssH = canvas.clientHeight;
    // CSS `zoom` on an ancestor enlarges the canvas on screen without changing clientWidth.
    const zoom = (canvas as HTMLCanvasElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
    const base = clampDpr(globalThis.devicePixelRatio, 2);
    // The longest side is capped so a large zoomed effect stays affordable.
    const dpr = Math.min(base * zoom, Math.max(base, MAX_SIDE / Math.max(cssW, cssH, 1)));
    const w = Math.max(1, Math.round(cssW * dpr));
    const h = Math.max(1, Math.round(cssH * dpr));

    v.dirty = false;
    if (cssW !== v.cssW || cssH !== v.cssH) {
      v.cssW = cssW;
      v.cssH = cssH;
      opts.onResize?.(cssW, cssH);
    }
    const again = opts.update?.(time, v.last < 0 ? 0 : time - v.last) === true;
    // update() may have disposed this view.
    if (!views.has(v)) return;
    v.last = again ? time : -1;
    if (again) v.dirty = true;

    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    if (w > width || h > height) {
      width = Math.max(width, w);
      height = Math.max(height, h);
      renderer.setSize(width, height, false);
    }
    renderer.setViewport(0, 0, w, h);
    renderer.setScissor(0, 0, w, h);
    renderer.setScissorTest(true);
    renderer.render(opts.scene, opts.camera);
    ctx.clearRect(0, 0, w, h);
    // GL's origin is bottom-left, the 2D canvas's is top-left. The copy has to
    // happen in this task, before the drawing buffer is cleared.
    ctx.drawImage(source, 0, source.height - h, w, h, 0, 0, w, h);
  };

  function tick(time: number): void {
    frame = 0;
    if (lost || document.visibilityState === "hidden") return;
    for (const v of [...views]) {
      if (!v.dirty || !views.has(v)) continue;
      if (!drawable(v)) {
        v.last = -1;
        continue;
      }
      try {
        draw(v, time);
      } catch (e) {
        console.error(e);
      }
    }
    schedule();
  }

  const stop = (): void => {
    if (frame !== 0) cancelAnimationFrame(frame);
    frame = 0;
    for (const v of views) v.last = -1;
  };

  const onVisibility = (): void => {
    if (document.visibilityState === "hidden") stop();
    else schedule();
  };
  const onLost = (event: Event): void => {
    event.preventDefault();
    lost = true;
    stop();
    for (const v of [...views]) {
      // three keeps its pre-loss "dispose" listeners across a restore, and they would later delete
      // dead handles (INVALID_OPERATION). Disposing now is a silent no-op on the GPU and unhooks
      // them; the next render uploads everything again.
      disposeObject3D(v.opts.scene);
      setStatus(v.canvas, v.opts, "lost");
    }
  };
  const onRestored = (): void => {
    lost = false;
    for (const v of [...views]) {
      v.dirty = true;
      setStatus(v.canvas, v.opts, "ready");
    }
    schedule();
  };

  document.addEventListener("visibilitychange", onVisibility);
  source.addEventListener("webglcontextlost", onLost);
  source.addEventListener("webglcontextrestored", onRestored);

  const stage: Stage = {
    views,
    schedule,
    add(view) {
      views.add(view);
      setStatus(view.canvas, view.opts, lost ? "lost" : "ready");
      schedule();
    },
    remove(view) {
      if (!views.delete(view) || views.size > 0) return;
      stop();
      document.removeEventListener("visibilitychange", onVisibility);
      source.removeEventListener("webglcontextlost", onLost);
      source.removeEventListener("webglcontextrestored", onRestored);
      current = null;
      kit.dispose();
    },
  };
  return stage;
}

/**
 * Draws `scene` into `canvas` through the shared renderer: one frame now, then on
 * `invalidate()`, on resize, and while `update` returns true. `dispose()` leaves
 * the scene alone; free it with `disposeObject3D`.
 */
export function createStageView(canvas: HTMLCanvasElement, opts: StageViewOptions): StageView {
  canvas.setAttribute("data-gl-shared", "true");
  const ctx = canvas.getContext("2d");
  const stage = ctx ? (current ??= openStage()) : null;
  if (!ctx || !stage) {
    setStatus(canvas, opts, "fallback");
    return { invalidate() {}, dispose() {} };
  }

  const view: ViewState = { canvas, ctx, opts, dirty: true, inView: true, last: -1, cssW: -1, cssH: -1 };
  let disposed = false;

  const invalidate = (): void => {
    if (disposed) return;
    view.dirty = true;
    stage.schedule();
  };

  const resize = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(invalidate);
  resize?.observe(canvas);
  // A zoom change keeps the CSS size, so only the device-pixel box reports it (not in every browser).
  const pixels = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(invalidate);
  try {
    pixels?.observe(canvas, { box: "device-pixel-content-box" });
  } catch {
    pixels?.disconnect();
  }
  const intersection =
    typeof IntersectionObserver === "undefined"
      ? null
      : new IntersectionObserver((entries) => {
          view.inView = entries[entries.length - 1]?.isIntersecting ?? false;
          if (view.inView) stage.schedule();
          else view.last = -1;
        });
  intersection?.observe(canvas);

  stage.add(view);

  return {
    invalidate,
    dispose() {
      if (disposed) return;
      disposed = true;
      resize?.disconnect();
      pixels?.disconnect();
      intersection?.disconnect();
      canvas.removeAttribute("data-gl-status");
      canvas.removeAttribute("data-gl-shared");
      stage.remove(view);
    },
  };
}
