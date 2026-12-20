"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface LivingArtifactProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

/**
 * Living Artifact: gives a card thickness and a hidden edge light, plus material strata inside it from the top-right corner. Depth
 * edges show on the side away from the pointer, a light travels round the rim to the nearest corner,
 * and a press sends a wave outwards. It reads the host through the DOM only: the closest ancestor with
 * `data-state`, its `data-pressed`, and its pointer and focus events. It never receives pointer
 * events. Touch keeps the resting look; without WebGL and under reduced motion a static CSS layer
 * shows instead.
 */
export function LivingArtifact({ className }: LivingArtifactProps) {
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
    if (reduced || !root || !canvas || !host) return;

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createLivingArtifactView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createLivingArtifactView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        let hovered = false;
        let focused = false;
        const apply = (): void =>
          view.apply({ active: hovered || focused, pressed: host.hasAttribute("data-pressed") });
        // The card's text colour is the light: graphite on light themes, white on dark ones.
        let inked = "";
        const paint = (): void => {
          const color = getComputedStyle(host).color;
          // Tilt and press rewrite style every frame; only a new color needs work.
          if (color === inked) return;
          inked = color;
          root.style.setProperty("--living-artifact-ink", color);
          view.colors(readTokenColor(root, "--living-artifact-ink"));
        };
        const shape = (): void => {
          const bleed = (root.offsetWidth - host.offsetWidth) / 2;
          view.shape(bleed, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
        };
        const aim = (event: PointerEvent): void => {
          if (event.pointerType === "touch") return;
          const box = host.getBoundingClientRect();
          if (!box.width || !box.height) return;
          hovered = true;
          view.point(
            clamp(((event.clientX - box.left) / box.width) * 2 - 1),
            clamp(1 - ((event.clientY - box.top) / box.height) * 2),
          );
          apply();
        };
        const onLeave = (): void => {
          hovered = false;
          if (!focused) view.point(0, 0);
          apply();
        };
        const onFocus = (event: FocusEvent): void => {
          const target = event.target as HTMLElement;
          if (!target.matches(":focus-visible")) return;
          const box = host.getBoundingClientRect();
          const at = target.getBoundingClientRect();
          if (!box.width || !box.height) return;
          focused = true;
          view.point(
            clamp(((at.left + at.width / 2 - box.left) / box.width) * 2 - 1),
            clamp(1 - ((at.top + at.height / 2 - box.top) / box.height) * 2),
          );
          apply();
        };
        const onBlur = (event: FocusEvent): void => {
          if (host.contains(event.relatedTarget as Node | null)) return;
          focused = false;
          if (!hovered) view.point(0, 0);
          apply();
        };

        host.addEventListener("pointerenter", aim);
        host.addEventListener("pointermove", aim);
        host.addEventListener("pointerleave", onLeave);
        host.addEventListener("focusin", onFocus);
        host.addEventListener("focusout", onBlur);

        const attributes = new MutationObserver(apply);
        attributes.observe(host, { attributes: true, attributeFilter: ["data-state", "data-pressed"] });
        const hostStyle = new MutationObserver(paint);
        hostStyle.observe(host, { attributes: true, attributeFilter: ["class", "style", "data-variant"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(shape);
        resize.observe(host);

        cleanup = () => {
          host.removeEventListener("pointerenter", aim);
          host.removeEventListener("pointermove", aim);
          host.removeEventListener("pointerleave", onLeave);
          host.removeEventListener("focusin", onFocus);
          host.removeEventListener("focusout", onBlur);
          attributes.disconnect();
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
        console.warn("[living-artifact] effect unavailable", error);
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
      className={cn("thesa-living-artifact", className)}
      data-gl-effect=""
      data-owns-trace=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-living-artifact__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-living-artifact__canvas" aria-hidden="true" />}
    </span>
  );
}

export default LivingArtifact;
