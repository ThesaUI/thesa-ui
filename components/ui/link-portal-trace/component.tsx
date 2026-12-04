"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface PortalTraceProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

const ATTRIBUTES = ["data-state", "data-hover", "data-pressed", "data-direction"];

/**
 * Portal Trace: a light trail and a few particles along the underline of a link, running into a small
 * portal just past the end that lies towards the destination. It reads the host through the DOM only:
 * the closest ancestor with `data-state`, plus `data-hover`, `data-pressed` and `data-direction`.
 * Without WebGL, and under reduced motion, a static CSS portal shows instead.
 */
export function PortalTrace({ className }: PortalTraceProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("pending");
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = (): void => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const host = root?.parentElement?.closest<HTMLElement>("[data-state]");
    if (!root || !host) return;

    // The static layer follows the same attributes, so it is mirrored before any WebGL work.
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "idle";
      root.dataset.direction = host.dataset.direction ?? "forward";
      root.toggleAttribute("data-hover", host.hasAttribute("data-hover"));
    };
    mirror();
    if (reduced || !canvas) {
      const observer = new MutationObserver(mirror);
      observer.observe(host, { attributes: true, attributeFilter: ATTRIBUTES });
      return () => observer.disconnect();
    }

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createPortalTraceView }) => {
        if (disposed) return;
        const raw = getComputedStyle(root).getPropertyValue("--motion-reveal").trim();
        const value = parseFloat(raw);
        const reveal = !Number.isFinite(value) ? 500 : raw.endsWith("ms") ? value : value * 1000;
        const view = createPortalTraceView(canvas, reveal, setStatus);

        const apply = (): void => {
          mirror();
          view.apply({
            active: host.dataset.state === "active",
            hover: host.hasAttribute("data-hover"),
            pressed: host.hasAttribute("data-pressed"),
          });
        };
        // The link's own text colour drives the effect.
        const paint = (): void => {
          root.style.setProperty("--portal-trace-color", getComputedStyle(host).color);
          view.color(readTokenColor(root, "--portal-trace-color"));
        };
        const shape = (): void => {
          const style = getComputedStyle(root);
          const px = (name: string): number => parseFloat(style.getPropertyValue(name)) || 0;
          view.shape(px("--portal-trace-tail"), px("--portal-trace-lead"), px("--portal-trace-bleed"));
        };

        const attributes = new MutationObserver(apply);
        attributes.observe(host, { attributes: true, attributeFilter: ATTRIBUTES });
        const hostStyle = new MutationObserver(paint);
        hostStyle.observe(host, { attributes: true, attributeFilter: ["class", "style"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          attributes.disconnect();
          hostStyle.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          view.dispose();
        };

        paint();
        shape();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[portal-trace] effect unavailable", error);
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
      className={cn("thesa-portal-trace", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-portal-trace__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-portal-trace__canvas" aria-hidden="true" />}
    </span>
  );
}

export default PortalTrace;
