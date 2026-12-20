"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface LayeredApertureProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * Layered Aperture: 3D iris aperture depth folds and a volumetric light curtain that unfurls as an
 * accordion section opens and subtly tracks the pointer. Reads the closest ancestor with `data-state`
 * plus `data-active`. Without WebGL or under reduced motion, a clean interior optical tint shows.
 */
export function LayeredAperture({ className }: LayeredApertureProps) {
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

    const attributes = ["data-state", "data-active"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "closed";
      root.toggleAttribute("data-active", host.hasAttribute("data-active"));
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
      .then(({ createApertureView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createApertureView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );
        const apply = (): void => {
          mirror();
          view.apply(host.dataset.state === "open", host.hasAttribute("data-active"));
        };
        const paint = (): void => {
          root.style.setProperty("--layered-aperture-ink", getComputedStyle(host).color);
          view.colors(readTokenColor(root, "--layered-aperture-ink"));
        };
        const shape = (): void => {
          const bleed = Math.max(0, (root.offsetWidth - host.offsetWidth) / 2);
          view.shape(bleed, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
        };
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
        const attributeObserver = new MutationObserver(apply);
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("pointermove", aim);
          host.removeEventListener("pointerleave", rest);
          attributeObserver.disconnect();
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
        console.warn("[layered-aperture] effect unavailable", error);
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
      className={cn("thesa-layered-aperture", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-layered-aperture__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-layered-aperture__canvas" aria-hidden="true" />}
    </span>
  );
}

export default LayeredAperture;
