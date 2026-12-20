"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface EnergyCoreProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * Energy Core: a kinetic orbital light comet racing around the pill contour (twin counter-rotating
 * comets during loading), inward magnetic glow compression on press, and an expanding liquid
 * shockwave on click and success. Reads the host through the DOM only and never captures pointer
 * events. Without WebGL, and under reduced motion, a clean static specular layer shows instead.
 */
export function EnergyCore({ className }: EnergyCoreProps) {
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

    const attributes = ["data-state", "data-pressed", "disabled", "aria-disabled"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "idle";
      root.toggleAttribute("data-disabled", host.matches(":disabled"));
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
      .then(({ createEnergyCoreView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createEnergyCoreView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        let hovered = false;
        let focused = host.matches(":focus-visible");
        const apply = (): void => {
          mirror();
          view.apply({
            state: host.dataset.state ?? "idle",
            hover: hovered || focused,
            pressed: host.hasAttribute("data-pressed"),
            disabled: host.matches(":disabled"),
          });
        };

        // Outer comet/shockwave contrasts against the page; inner compression contrasts against the face.
        let paintedKey = "";
        const paint = (): void => {
          const hostStyle = getComputedStyle(host);
          const inner = hostStyle.color;
          const outer =
            host.dataset.variant === "destructive" ? hostStyle.color : hostStyle.backgroundColor;
          const key = `${outer}|${inner}`;
          if (key === paintedKey) return;
          paintedKey = key;
          root.style.setProperty("--energy-core-outer", outer);
          root.style.setProperty("--energy-core-shell", inner);
          view.colors(
            readTokenColor(root, "--energy-core-outer"),
            readTokenColor(root, "--energy-core-shell"),
          );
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
        const onEnter = (event: PointerEvent): void => {
          aim(event);
          hovered = event.pointerType !== "touch";
          apply();
        };
        const onLeave = (): void => {
          hovered = false;
          view.point(0, 0);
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
        const onKey = (event: KeyboardEvent): void => {
          if (event.key === " " || event.key === "Enter") view.point(0, 0);
        };

        host.addEventListener("pointerenter", onEnter);
        host.addEventListener("pointermove", aim);
        host.addEventListener("pointerdown", aim, true);
        host.addEventListener("pointerleave", onLeave);
        host.addEventListener("focus", onFocus);
        host.addEventListener("blur", onBlur);
        host.addEventListener("keydown", onKey, true);

        const attributeObserver = new MutationObserver((records) => {
          if (records.some((r) => r.attributeName === "disabled")) paint();
          apply();
        });
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        const hostStyle = new MutationObserver(paint);
        hostStyle.observe(host, { attributes: true, attributeFilter: ["class", "style", "data-variant"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("pointerenter", onEnter);
          host.removeEventListener("pointermove", aim);
          host.removeEventListener("pointerdown", aim, true);
          host.removeEventListener("pointerleave", onLeave);
          host.removeEventListener("focus", onFocus);
          host.removeEventListener("blur", onBlur);
          host.removeEventListener("keydown", onKey, true);
          attributeObserver.disconnect();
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
        console.warn("[energy-core] effect unavailable", error);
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
      className={cn("thesa-energy-core", className)}
      data-gl-effect=""
      data-owns-trace=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-energy-core__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-energy-core__canvas" aria-hidden="true" />}
    </span>
  );
}

export default EnergyCore;
