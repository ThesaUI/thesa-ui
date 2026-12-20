"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface DimensionalArrivalProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * Dimensional Arrival: a point of light opens into depth frames that settle around a dialog. It reads
 * the closest ancestor with `data-state` and never receives pointer events. Without WebGL, and under
 * reduced motion, two static offset outlines show instead.
 */
export function DimensionalArrival({ className }: DimensionalArrivalProps) {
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
      root.dataset.state = host.dataset.state ?? "closed";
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
      .then(({ createArrivalView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createArrivalView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        // The dialog's own text colour drives the light, so it reads in both themes.
        const paint = (): void => {
          root.style.setProperty("--arrival-light", getComputedStyle(host).color);
          view.color(readTokenColor(root, "--arrival-light"));
        };
        const shape = (): void => {
          if (!host.offsetWidth) return;
          const bleed = Math.max(0, (root.offsetWidth - host.offsetWidth) / 2);
          view.shape(bleed, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
        };
        const apply = (): void => {
          mirror();
          shape();
          view.apply(host.dataset.state ?? "closed");
        };
        // The pointer shifts the depth frames, also while it is over the backdrop (the host's area).
        const aim = (event: PointerEvent): void => {
          const box = host.getBoundingClientRect();
          if (!box.width || !box.height) return;
          view.point(
            clamp(((event.clientX - box.left) / box.width) * 2 - 1),
            clamp(1 - ((event.clientY - box.top) / box.height) * 2),
          );
        };
        const rest = (): void => view.point(0, 0);
        host.addEventListener("pointermove", aim);
        host.addEventListener("pointerleave", rest);

        const states = new MutationObserver(apply);
        states.observe(host, { attributes: true, attributeFilter: ["data-state"] });
        const hostStyle = new MutationObserver(paint);
        hostStyle.observe(host, { attributes: true, attributeFilter: ["class", "style"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("pointermove", aim);
          host.removeEventListener("pointerleave", rest);
          states.disconnect();
          hostStyle.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          view.dispose();
        };

        paint();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[dimensional-arrival] effect unavailable", error);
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
      className={cn("thesa-dimensional-arrival", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-dimensional-arrival__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-dimensional-arrival__canvas" aria-hidden="true" />}
    </span>
  );
}

export default DimensionalArrival;
