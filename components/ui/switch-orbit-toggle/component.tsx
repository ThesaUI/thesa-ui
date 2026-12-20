"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface OrbitToggleProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Orbit Toggle: a lit 3D thumb, and an orbit around the outside of a switch that carries a satellite
 * from one side to the other on every change. It reads the host through the DOM only: the closest
 * ancestor with `data-state` (checked|unchecked), its `data-pressed` and `disabled`, and the color of
 * its `[data-switch-thumb]`. Without WebGL, and under reduced motion, a static CSS orbit shows instead.
 */
export function OrbitToggle({ className }: OrbitToggleProps) {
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
    const attributes = ["data-state", "data-pressed", "disabled"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "unchecked";
      root.toggleAttribute("data-disabled", host.matches(":disabled"));
    };
    mirror();
    if (reduced || !canvas) {
      const observer = new MutationObserver(mirror);
      observer.observe(host, { attributes: true, attributeFilter: attributes });
      // A fieldset can disable the control without touching its own attributes.
      for (let set = host.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) {
        observer.observe(set, { attributes: true, attributeFilter: ["disabled"] });
      }
      return () => observer.disconnect();
    }

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createOrbitToggleView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createOrbitToggleView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        const apply = (): void => {
          mirror();
          view.apply({
            checked: host.dataset.state === "checked",
            pressed: host.hasAttribute("data-pressed"),
            disabled: host.matches(":disabled"),
          });
        };
        // The host thumb's own color tints the 3D one, so themes and custom classes just work.
        const paint = (): void => {
          const thumb = host.querySelector("[data-switch-thumb]");
          root.style.setProperty(
            "--orbit-toggle-thumb",
            thumb ? getComputedStyle(thumb).backgroundColor : "var(--foreground)",
          );
          view.colors(readTokenColor(root, "--orbit-toggle-thumb"), readTokenColor(root, "--foreground"));
        };
        const shape = (): void => view.shape(host.offsetWidth, host.offsetHeight);

        const attributeObserver = new MutationObserver(() => {
          paint();
          apply();
        });
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        // A fieldset can disable the control without touching its own attributes.
        for (let set = host.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) {
          attributeObserver.observe(set, { attributes: true, attributeFilter: ["disabled"] });
        }
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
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
        console.warn("[orbit-toggle] effect unavailable", error);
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
      className={cn("thesa-orbit-toggle", className)}
      data-gl-effect=""
      data-owns-thumb=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-orbit-toggle__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-orbit-toggle__canvas" aria-hidden="true" />}
    </span>
  );
}

export default OrbitToggle;
