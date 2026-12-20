"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface OrbitingSurfaceProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * Orbiting Surface: a shallow back plate gives the popover depth, a marker laps a faint orbit and comes
 * to rest facing the trigger, and a tether ties the two. It reads the host through the DOM only: the
 * closest ancestor with `data-state` (open|closed), its `data-side`, and `--popover-arrow` /
 * `--popover-gap`. Without WebGL, and under reduced motion, a static CSS version shows instead.
 */
export function OrbitingSurface({ className }: OrbitingSurfaceProps) {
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

    // The static layer follows the same side, so it is mirrored before any WebGL work.
    const mirror = (): void => {
      root.dataset.side = host.dataset.side ?? "bottom";
    };
    mirror();
    if (reduced || !canvas) {
      const observer = new MutationObserver(mirror);
      observer.observe(host, { attributes: true, attributeFilter: ["data-side"] });
      return () => observer.disconnect();
    }

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createOrbitView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createOrbitView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        let painted = "";
        const paint = (): void => {
          const ink = getComputedStyle(root).color;
          if (ink === painted) return;
          painted = ink;
          root.style.setProperty("--orbit-ink", ink);
          view.colors(readTokenColor(root, "--orbit-ink"));
        };
        // Layout sizes are zero while the popover is hidden, so this runs again on every change.
        const sync = (): void => {
          mirror();
          paint();
          if (host.offsetWidth) {
            view.shape({
              bleed: Math.max(0, (root.offsetWidth - host.offsetWidth) / 2),
              radius: parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0,
              side: host.dataset.side ?? "bottom",
              arrow: parseFloat(host.style.getPropertyValue("--popover-arrow")) || host.offsetWidth / 2,
              gap: parseFloat(host.style.getPropertyValue("--popover-gap")) || 32,
            });
          }
          view.open(host.dataset.state === "open");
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

        // The host places itself in an effect that runs after its attributes change.
        const later = (): void => void requestAnimationFrame(() => !disposed && sync());
        const attributes = new MutationObserver(sync);
        // Not "style": the open and close animation rewrites it every frame.
        attributes.observe(host, { attributes: true, attributeFilter: ["data-state", "data-side", "class"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(sync);
        resize.observe(host);
        host.addEventListener("toggle", later);
        window.addEventListener("scroll", later, true);
        window.addEventListener("resize", later);

        cleanup = () => {
          host.removeEventListener("pointermove", aim);
          host.removeEventListener("pointerleave", rest);
          attributes.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          host.removeEventListener("toggle", later);
          window.removeEventListener("scroll", later, true);
          window.removeEventListener("resize", later);
          view.dispose();
        };
        sync();
        later();
      })
      .catch((error: unknown) => {
        console.warn("[orbiting-surface] effect unavailable", error);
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
      className={cn("thesa-orbiting-surface", className)}
      data-gl-effect=""
      data-owns-pointer=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-orbiting-surface__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-orbiting-surface__canvas" aria-hidden="true" />}
    </span>
  );
}

export default OrbitingSurface;
