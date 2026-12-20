"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface OrbitingProgressFieldProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Orbiting Progress Field: an energy object that circles the outside of a progress track, winding tighter
 * as completion approaches and locking into a closed outline at 100%. It reads the closest ancestor with
 * `data-state`: its `data-shape`, `data-ratio` and `--progress-accent`. Without WebGL, and under reduced
 * motion, a static CSS outline shows instead.
 */
export function OrbitingProgressField({ className }: OrbitingProgressFieldProps) {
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

    const attributes = ["data-state", "data-shape", "data-ratio"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "indeterminate";
      root.dataset.shape = host.dataset.shape ?? "linear";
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
      .then(({ createOrbitingFieldView }) => {
        if (disposed) return;
        const raw = getComputedStyle(root).getPropertyValue("--motion-reveal").trim();
        const parsed = parseFloat(raw);
        const reveal = !Number.isFinite(parsed) ? 500 : raw.endsWith("ms") ? parsed : parsed * 1000;
        const view = createOrbitingFieldView(canvas, reveal, setStatus);

        const paint = (): void => {
          // The root's `color` resolves the host accent for the current theme and state.
          root.style.setProperty("--orbit-resolved", getComputedStyle(root).color);
          view.color(readTokenColor(root, "--orbit-resolved"));
        };
        const apply = (): void => {
          mirror();
          view.apply({
            state: root.dataset.state ?? "indeterminate",
            circular: root.dataset.shape === "circular",
            ratio: Number(host.dataset.ratio ?? 0),
          });
        };
        const shape = (): void => view.shape(host.offsetWidth, host.offsetHeight);

        const observer = new MutationObserver(() => {
          apply();
          paint();
        });
        observer.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          observer.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          view.dispose();
        };

        shape();
        apply();
        paint();
      })
      .catch((error: unknown) => {
        console.warn("[orbiting-progress-field] effect unavailable", error);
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
      className={cn("thesa-orbit-field", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-orbit-field__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-orbit-field__canvas" aria-hidden="true" />}
    </span>
  );
}

export default OrbitingProgressField;
