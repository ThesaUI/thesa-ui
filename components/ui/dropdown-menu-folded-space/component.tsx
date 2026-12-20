"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface FoldedSpaceProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Folded Space: depth planes unfold from behind a menu panel, a refractive edge splits around it, and the
 * highlighted row leaves a short light wake outside both sides. It reads the host through the DOM only:
 * the closest ancestor with `data-state`, its `data-side`, `data-selecting`, `data-active` and
 * `--menu-active-y` / `--menu-active-h`. Without WebGL, and under reduced motion, static CSS planes show.
 */
export function FoldedSpace({ className }: FoldedSpaceProps) {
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

    const attributes = ["data-state", "data-side", "data-selecting", "data-active"];
    // The static layer follows the same attributes, so it is mirrored before any WebGL work.
    const mirror = (): void => {
      root.dataset.side = host.dataset.side ?? "bottom";
      root.toggleAttribute("data-row", host.dataset.active !== undefined);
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
      .then(({ createFoldedSpaceView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createFoldedSpaceView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        let painted = "";
        const paint = (): void => {
          const ink = getComputedStyle(root).color;
          if (ink === painted) return;
          painted = ink;
          root.style.setProperty("--folded-space-ink", ink);
          view.colors(readTokenColor(root, "--folded-space-ink"));
        };
        // Layout sizes are zero while the popover is hidden, so this runs again on every change.
        const sync = (): void => {
          mirror();
          paint();
          if (host.offsetWidth) {
            view.shape({
              bleed: Math.max(0, (root.offsetWidth - host.offsetWidth) / 2),
              radius: parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0,
              up: host.dataset.side === "top",
            });
          }
          view.apply({
            open: host.dataset.state === "open",
            selecting: host.dataset.selecting !== undefined,
            row:
              host.dataset.active === undefined
                ? null
                : {
                    y: parseFloat(host.style.getPropertyValue("--menu-active-y")) || 0,
                    height: parseFloat(host.style.getPropertyValue("--menu-active-h")) || 36,
                  },
          });
        };

        const observer = new MutationObserver(sync);
        // Not "style": the open and close animation rewrites it every frame.
        observer.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(sync);
        resize.observe(host);
        // The host places itself in an effect that runs after its attributes change.
        const toggled = (): void => void requestAnimationFrame(() => !disposed && sync());
        host.addEventListener("toggle", toggled);

        cleanup = () => {
          observer.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          host.removeEventListener("toggle", toggled);
          view.dispose();
        };
        sync();
      })
      .catch((error: unknown) => {
        console.warn("[folded-space] effect unavailable", error);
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
      className={cn("thesa-folded-space", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-folded-space__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-folded-space__canvas" aria-hidden="true" />}
    </span>
  );
}

export default FoldedSpace;
