"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface ExpandingCanvasProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Expanding Canvas: layered sheets under a text field, with contour lines along its lower edge. Focus
 * lifts the sheets and sends a wave along the edge, and the depth follows the field height. It reads
 * the host through the DOM only: the closest ancestor with `data-state`, its size, `data-focused`,
 * `data-disabled`, `data-readonly` and `data-limit`. Without WebGL, and under reduced motion, static
 * CSS sheets show instead.
 */
export function ExpandingCanvas({ className }: ExpandingCanvasProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("pending");
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = (): void =>
      setReduced(query.matches || document.documentElement.dataset.reducedMotion === "true");
    sync();
    query.addEventListener("change", sync);
    const observer = new MutationObserver(sync);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["data-reduced-motion"],
    });
    return () => {
      query.removeEventListener("change", sync);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const host = root?.parentElement?.closest<HTMLElement>("[data-state]");
    if (!root || !host) return;

    // The static layer follows the same attributes, so it is mirrored before any WebGL work.
    const attributes = ["data-state", "data-focused", "data-disabled", "data-readonly", "data-limit"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.limit === "full" ? "error" : (host.dataset.state ?? "idle");
      root.toggleAttribute("data-focused", host.hasAttribute("data-focused"));
      root.toggleAttribute("data-disabled", host.hasAttribute("data-disabled"));
    };
    mirror();
    if (reduced || !canvas) {
      const observer = new MutationObserver(mirror);
      observer.observe(host, { attributes: true, attributeFilter: attributes });
      return () => observer.disconnect();
    }

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createExpandingCanvasView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createExpandingCanvasView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        // --expanding-canvas-color follows the mirrored state, so it is read after mirroring.
        const paint = (): void => view.color(readTokenColor(root, "--expanding-canvas-color"));
        const apply = (): void => {
          mirror();
          paint();
          view.apply({
            focused: host.hasAttribute("data-focused"),
            disabled: host.hasAttribute("data-disabled"),
            readOnly: host.hasAttribute("data-readonly"),
          });
        };
        const shape = (): void => {
          const bleed = parseFloat(getComputedStyle(root).getPropertyValue("--expanding-canvas-bleed")) || 14;
          view.shape(host.offsetHeight, bleed, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
        };
        const onInput = (): void => view.pulse();

        host.addEventListener("input", onInput);
        const attributeObserver = new MutationObserver(apply);
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("input", onInput);
          attributeObserver.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          view.dispose();
        };

        shape();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[expanding-canvas] effect unavailable", error);
        if (!disposed) setStatus("fallback");
      });

    return () => {
      disposed = true;
      cleanup();
    };
  }, [reduced]);

  return (
    <span
      ref={rootRef}
      className={cn("thesa-expanding-canvas", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-expanding-canvas__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-expanding-canvas__canvas" aria-hidden="true" />}
    </span>
  );
}

export default ExpandingCanvas;
