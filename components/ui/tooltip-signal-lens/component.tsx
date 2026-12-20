"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface SignalLensProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Signal Lens: a small optical lens forms beside the trigger, joined to the tooltip by a hairline, while
 * a brief refractive edge runs around the bubble. It reads the host through the DOM only: the closest
 * ancestor with `data-state` (open|closed), its `data-side`, and `--tooltip-arrow` / `--tooltip-gap`.
 * Without WebGL, and under reduced motion, a static CSS lens shows instead.
 */
export function SignalLens({ className }: SignalLensProps) {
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
      root.dataset.side = host.dataset.side ?? "top";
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
      .then(({ createSignalLensView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createSignalLensView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        let painted = "";
        const paint = (): void => {
          const shell = getComputedStyle(host).color;
          if (shell === painted) return;
          painted = shell;
          root.style.setProperty("--signal-lens-shell", shell);
          view.colors(readTokenColor(root, "--signal-lens-shell"));
        };
        // Layout sizes are zero while the popover is hidden, so this runs again on every change.
        const sync = (): void => {
          mirror();
          paint();
          if (host.offsetWidth) {
            view.shape({
              bleed: Math.max(0, (root.offsetWidth - host.offsetWidth) / 2),
              radius: parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0,
              side: host.dataset.side ?? "top",
              arrow: parseFloat(host.style.getPropertyValue("--tooltip-arrow")) || host.offsetWidth / 2,
              gap: parseFloat(host.style.getPropertyValue("--tooltip-gap")) || 24,
            });
          }
          view.open(host.dataset.state === "open");
        };

        const attributes = new MutationObserver(sync);
        // Not "style": the open and close animation rewrites it every frame. Position changes that matter
        // arrive with data-state, data-side or a resize.
        attributes.observe(host, { attributes: true, attributeFilter: ["data-state", "data-side", "class"] });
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
          attributes.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          host.removeEventListener("toggle", toggled);
          view.dispose();
        };
        sync();
      })
      .catch((error: unknown) => {
        console.warn("[signal-lens] effect unavailable", error);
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
      className={cn("thesa-signal-lens", className)}
      data-gl-effect=""
      data-owns-pointer=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-signal-lens__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-signal-lens__canvas" aria-hidden="true" />}
    </span>
  );
}

export default SignalLens;
