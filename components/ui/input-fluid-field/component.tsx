"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface FluidFieldProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Fluid Field: a liquid membrane around the outside of an input. Focus sends a wave around it, typing
 * adds a small pulse, an error pulls it taut and success traces it once. It reads the host through the
 * DOM only: the closest ancestor with `data-state`, its `data-focused`, `data-filled`,
 * `data-disabled` and `data-readonly`, and bubbling input events. Without WebGL, and under reduced
 * motion, a static CSS ring shows instead.
 */
export function FluidField({ className }: FluidFieldProps) {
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
    const attributes = ["data-state", "data-focused", "data-filled", "data-disabled", "data-readonly"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "idle";
      root.toggleAttribute("data-focused", host.hasAttribute("data-focused"));
      root.toggleAttribute("data-disabled", host.hasAttribute("data-disabled"));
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
      .then(({ createFluidFieldView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createFluidFieldView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        // --fluid-field-color follows the mirrored state, so it is read after mirroring.
        const paint = (): void => view.color(readTokenColor(root, "--fluid-field-color"));
        const apply = (): void => {
          mirror();
          paint();
          view.apply({
            state: host.dataset.state ?? "idle",
            focused: host.hasAttribute("data-focused"),
            filled: host.hasAttribute("data-filled"),
            disabled: host.hasAttribute("data-disabled"),
          });
        };
        const shape = (): void => {
          const bleed = parseFloat(getComputedStyle(root).getPropertyValue("--fluid-field-bleed")) || 14;
          view.shape(bleed, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
        };
        // Only the length is read, to place the pulse near the caret.
        const onInput = (event: Event): void => {
          const length = (event.target as HTMLInputElement).value.length;
          view.pulse(Math.min(0.95, (16 + length * 8) / Math.max(1, host.offsetWidth)));
        };
        // Pointer focus and hover aim the fluid contour softly toward the cursor.
        const onPointer = (event: PointerEvent): void => {
          if (event.type === "pointermove" && event.pointerType === "touch") return;
          const box = host.getBoundingClientRect();
          if (box.width) view.aim((event.clientX - box.left) / box.width);
        };

        host.addEventListener("input", onInput);
        host.addEventListener("pointerdown", onPointer);
        host.addEventListener("pointermove", onPointer);
        const attributeObserver = new MutationObserver(apply);
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("input", onInput);
          host.removeEventListener("pointerdown", onPointer);
          host.removeEventListener("pointermove", onPointer);
          attributeObserver.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          view.dispose();
        };

        shape();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[fluid-field] effect unavailable", error);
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
      className={cn("thesa-fluid-field", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-fluid-field__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-fluid-field__canvas" aria-hidden="true" />}
    </span>
  );
}

export default FluidField;
