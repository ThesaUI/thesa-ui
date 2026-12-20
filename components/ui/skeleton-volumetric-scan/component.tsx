"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface VolumetricScanProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/** Layout position inside the host, unaffected by transforms the host is animating. */
function offsetWithin(el: HTMLElement, host: HTMLElement): [number, number] {
  let x = 0;
  let y = 0;
  let node: HTMLElement | null = el;
  while (node && node !== host) {
    x += node.offsetLeft;
    y += node.offsetTop;
    node = node.offsetParent as HTMLElement | null;
  }
  return [x, y];
}

/**
 * Volumetric Scan: a scanning plane crosses a skeleton and raises contour layers around each
 * placeholder, as if the shapes were being mapped in depth. It reads the closest ancestor with
 * `data-state` and its `[data-skeleton-shape]` children. Without WebGL, and under reduced motion,
 * static CSS contours show instead.
 */
export function VolumetricScan({ className }: VolumetricScanProps) {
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

    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "loading";
    };
    mirror();
    if (reduced || !canvas) {
      const observer = new MutationObserver(mirror);
      observer.observe(host, { attributes: true, attributeFilter: ["data-state"] });
      return () => observer.disconnect();
    }

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createVolumetricScanView }) => {
        if (disposed) return;
        const raw = getComputedStyle(root).getPropertyValue("--motion-reveal").trim();
        const parsed = parseFloat(raw);
        const reveal = !Number.isFinite(parsed) ? 500 : raw.endsWith("ms") ? parsed : parsed * 1000;
        const view = createVolumetricScanView(canvas, reveal, setStatus);

        const shape = (): void => {
          view.shape(
            Array.from(host.querySelectorAll<HTMLElement>("[data-skeleton-shape]"), (el) => {
              const [x, y] = offsetWithin(el, host);
              return {
                x,
                y,
                width: el.offsetWidth,
                height: el.offsetHeight,
                radius: parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0,
              };
            }),
            0,
          );
        };
        const paint = (): void => view.colors(readTokenColor(root, "--foreground"), readTokenColor(root, "--gold"));
        const apply = (): void => {
          mirror();
          view.state(host.dataset.state ?? "loading");
        };

        const attributes = new MutationObserver(() => {
          shape();
          apply();
        });
        attributes.observe(host, { attributes: true, attributeFilter: ["data-state", "data-shape"] });
        const resize = new ResizeObserver(shape);
        resize.observe(host);
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);

        cleanup = () => {
          attributes.disconnect();
          resize.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          view.dispose();
        };

        paint();
        shape();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[volumetric-scan] effect unavailable", error);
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
      className={cn("thesa-volumetric-scan", className)}
      data-gl-effect=""
      data-owns-scan=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-volumetric-scan__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-volumetric-scan__canvas" aria-hidden="true" />}
    </span>
  );
}

export default VolumetricScan;
