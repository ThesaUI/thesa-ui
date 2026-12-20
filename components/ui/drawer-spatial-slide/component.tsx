"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface SpatialSlideProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Spatial Slide: shallow side planes and a travelling light seam outside the inner edge of a drawer.
 * It reads the host through the DOM only: the closest ancestor with `data-state`, its `data-side` and
 * `data-dragging`, and pointer movement. It never receives pointer events. Without WebGL, and under
 * reduced motion, a static CSS seam shows instead.
 */
export function SpatialSlide({ className }: SpatialSlideProps) {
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

    const attributes = ["data-state", "data-side", "data-dragging"];
    const mirror = (): void => {
      root.dataset.side = host.dataset.side ?? "right";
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
      .then(({ createSpatialSlideView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createSpatialSlideView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        const apply = (): void => {
          mirror();
          const side = host.dataset.side ?? "right";
          const bleed =
            side === "top" || side === "bottom"
              ? Math.max(0, root.offsetHeight - host.offsetHeight)
              : Math.max(0, root.offsetWidth - host.offsetWidth);
          view.shape(bleed);
          view.apply({
            open: host.dataset.state === "open",
            side,
            dragging: host.hasAttribute("data-dragging"),
          });
        };
        const paint = (): void => view.colors(readTokenColor(root, "--drawer-slide-tint"));
        const aim = (event: PointerEvent): void => {
          const box = host.getBoundingClientRect();
          const side = host.dataset.side;
          const along =
            side === "top" || side === "bottom"
              ? (event.clientX - box.left) / (box.width || 1)
              : (event.clientY - box.top) / (box.height || 1);
          view.point(Math.max(0, Math.min(1, along)));
        };
        const rest = (): void => view.point(null);

        host.addEventListener("pointermove", aim);
        host.addEventListener("pointerleave", rest);
        const observer = new MutationObserver(apply);
        observer.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);

        cleanup = () => {
          host.removeEventListener("pointermove", aim);
          host.removeEventListener("pointerleave", rest);
          observer.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          view.dispose();
        };

        paint();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[spatial-slide] effect unavailable", error);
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
      className={cn("thesa-spatial-slide", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-spatial-slide__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-spatial-slide__canvas" aria-hidden="true" />}
    </span>
  );
}

export default SpatialSlide;
