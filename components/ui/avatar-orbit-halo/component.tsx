"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface OrbitHaloProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Orbit Halo: a tilted orbit, particle halo and depth rim around the outside of an avatar. It reads the
 * host through the DOM only: the closest ancestor with `data-state`, its `data-presence`,
 * `data-selected`, text color, pointer and focus events. The face itself is never covered. Without
 * WebGL and under reduced motion a static CSS ring shows instead.
 */
export function OrbitHalo({ className }: OrbitHaloProps) {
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
    const attributes = ["data-presence", "data-selected"];
    // The static layer follows the same attributes, so it is mirrored before any WebGL work.
    const mirror = (): void => {
      root.dataset.presence = host.dataset.presence ?? "none";
      root.toggleAttribute("data-selected", host.hasAttribute("data-selected"));
      root.style.setProperty("--orbit-halo-ink", getComputedStyle(host).color);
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
      .then(({ createOrbitHaloView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createOrbitHaloView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        let hovered = false;
        let focused = host.matches(":focus-visible");
        const apply = (): void => {
          mirror();
          view.apply({
            presence: host.dataset.presence ?? "none",
            selected: host.hasAttribute("data-selected"),
            active: hovered || focused,
          });
        };
        const paint = (): void => {
          mirror();
          view.colors(readTokenColor(root, "--orbit-halo-ink"));
        };
        // offset sizes ignore transforms, so an entrance animation does not distort the orbit.
        const shape = (): void => view.shape(host.offsetWidth / 2);
        const onEnter = (event: PointerEvent): void => {
          hovered = event.pointerType !== "touch";
          apply();
        };
        const onLeave = (): void => {
          hovered = false;
          apply();
        };
        const onFocus = (): void => {
          focused = host.matches(":focus-visible");
          apply();
        };
        const onBlur = (): void => {
          focused = false;
          apply();
        };
        host.addEventListener("pointerenter", onEnter);
        host.addEventListener("pointerleave", onLeave);
        host.addEventListener("focus", onFocus);
        host.addEventListener("blur", onBlur);
        const observer = new MutationObserver(apply);
        observer.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("pointerenter", onEnter);
          host.removeEventListener("pointerleave", onLeave);
          host.removeEventListener("focus", onFocus);
          host.removeEventListener("blur", onBlur);
          observer.disconnect();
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
        console.warn("[orbit-halo] effect unavailable", error);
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
      className={cn("thesa-orbit-halo", className)}
      data-gl-effect=""
      data-owns-ring=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-orbit-halo__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-orbit-halo__canvas" aria-hidden="true" />}
    </span>
  );
}

export default OrbitHalo;
