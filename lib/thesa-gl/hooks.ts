import { useEffect, useRef, useState, type RefObject } from "react";
import { GLKitError } from "./shader";
import { createRenderer, type Renderer } from "./renderer";

export type GLStatus = "pending" | "ready" | "lost" | "fallback";

export interface RafOptions {
  target: RefObject<Element | null>;
  enabled?: boolean;
}

export interface GLContextOptions {
  fragment: string;
  vertex?: string;
  maxDpr?: number;
}

export interface GLContextResult {
  status: GLStatus;
  renderer: Renderer | null;
}

/**
 * Runs `cb` once per animation frame while the target is in view and the
 * document is visible, and `enabled !== false`. Pauses otherwise and cancels
 * the pending frame on unmount.
 *
 * `target.current` is read once, when the effect runs, so the element must be
 * mounted by then. Without IntersectionObserver the target is treated as in view.
 */
export function useRaf(
  cb: (timeMs: number, dtMs: number) => void,
  opts: RafOptions,
): void {
  const cbRef = useRef(cb);
  useEffect(() => {
    cbRef.current = cb;
  });

  const { target, enabled = true } = opts;
  useEffect(() => {
    const el = target.current;
    if (!enabled || !el) return;

    let frame = 0;
    let inView = true;
    let last = -1;
    const running = (): boolean => inView && document.visibilityState === "visible";

    const tick = (t: number): void => {
      frame = 0;
      if (!running()) return;
      const dt = last < 0 ? 0 : t - last;
      last = t;
      cbRef.current(t, dt);
      frame = requestAnimationFrame(tick);
    };
    const start = (): void => {
      if (frame === 0 && running()) frame = requestAnimationFrame(tick);
    };
    const stop = (): void => {
      if (frame !== 0) cancelAnimationFrame(frame);
      frame = 0;
      last = -1;
    };

    const io =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            inView = entry?.isIntersecting ?? false;
            if (running()) start();
            else stop();
          });
    io?.observe(el);

    const onVisibility = (): void => {
      if (running()) start();
      else stop();
    };
    document.addEventListener("visibilitychange", onVisibility);
    start();

    return () => {
      stop();
      io?.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [target, enabled]);
}

/**
 * Owns a WebGL2 renderer for a canvas: status reporting, context loss/restore,
 * and resizing to the canvas's CSS box. Disposes everything on unmount.
 *
 * `canvasRef.current` is read once, when the effect runs, so the canvas must be
 * mounted by then. A shader or link failure (GLKitError) yields `fallback` and
 * a console.error; a missing WebGL2 context yields `fallback` silently; any
 * other error is rethrown.
 */
export function useGLContext(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  opts: GLContextOptions,
): GLContextResult {
  const [status, setStatus] = useState<GLStatus>("pending");
  const [renderer, setRenderer] = useState<Renderer | null>(null);
  const { fragment, vertex, maxDpr } = opts;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.setAttribute("data-gl-status", status);
  }, [canvasRef, status]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let rendered: Renderer | null;
    try {
      rendered = createRenderer(canvas, { fragment, vertex, maxDpr });
    } catch (e) {
      if (!(e instanceof GLKitError)) throw e;
      console.error(`useGLContext: ${e.stage} stage failed: ${e.message}\n${e.log}`);
      rendered = null;
    }
    if (!rendered) {
      setStatus("fallback");
      return;
    }

    const target = rendered;
    let observer: ResizeObserver;
    try {
      observer = new ResizeObserver(([entry]) => {
        const box = entry?.contentRect;
        if (box) target.resize(box.width, box.height, devicePixelRatio);
      });
      observer.observe(canvas);
    } catch (e) {
      target.dispose();
      throw e;
    }

    const onLost = (e: Event): void => {
      e.preventDefault();
      setStatus("lost");
    };
    const onRestored = (): void => {
      try {
        target.restore();
        setStatus("ready");
      } catch (e) {
        console.error("useGLContext: restore after context loss failed", e);
        // Fallback is final: stop listening so a later restore cannot report ready without a renderer.
        canvas.removeEventListener("webglcontextlost", onLost);
        canvas.removeEventListener("webglcontextrestored", onRestored);
        target.dispose();
        setRenderer(null);
        setStatus("fallback");
      }
    };
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    setRenderer(target);
    setStatus("ready");

    return () => {
      observer.disconnect();
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      target.dispose();
      setRenderer(null);
    };
  }, [canvasRef, fragment, vertex, maxDpr]);

  return { status, renderer };
}
