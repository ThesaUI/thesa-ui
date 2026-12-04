"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface GlyphMechanismProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Glyph Mechanism: an extruded gear and a layered bracket ring around the outside of an icon button.
 * The gear ratchets on hover and toggle, sinks on press and throws a few sparks on activation. It reads
 * the host through the DOM only: the closest ancestor with `data-state`, its `data-pressed`, `disabled`
 * and its pointer and focus events. Without WebGL, and under reduced motion, a static CSS ring shows.
 */
export function GlyphMechanism({ className }: GlyphMechanismProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [status, setStatus] = useState<Status>("pending");
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const sync = (): void => setReduced(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, []);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    const host = root?.parentElement?.closest<HTMLElement>("[data-state]");
    if (!root || !host) return;

    const attributes = ["data-state", "data-pressed", "disabled"];
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "off";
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
      .then(({ createGlyphMechanismView }) => {
        if (disposed) return;
        const raw = getComputedStyle(root).getPropertyValue("--motion-reveal").trim();
        const value = parseFloat(raw);
        const reveal = !Number.isFinite(value) ? 500 : raw.endsWith("ms") ? value : value * 1000;
        const view = createGlyphMechanismView(canvas, reveal, setStatus);

        let hovered = false;
        let focused = host.matches(":focus-visible");
        const apply = (): void => {
          mirror();
          view.apply({
            on: host.dataset.state === "on",
            hover: hovered || focused,
            pressed: host.hasAttribute("data-pressed"),
            disabled: host.matches(":disabled"),
          });
        };
        const paint = (): void => view.color(readTokenColor(root, "--foreground"));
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

        const attributeObserver = new MutationObserver(apply);
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        const hostStyle = new MutationObserver(paint);
        hostStyle.observe(host, { attributes: true, attributeFilter: ["class", "style"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);

        cleanup = () => {
          host.removeEventListener("pointerenter", onEnter);
          host.removeEventListener("pointerleave", onLeave);
          host.removeEventListener("focus", onFocus);
          host.removeEventListener("blur", onBlur);
          attributeObserver.disconnect();
          themes.disconnect();
          hostStyle.disconnect();
          scheme.removeEventListener("change", paint);
          view.dispose();
        };

        paint();
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[glyph-mechanism] effect unavailable", error);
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
      className={cn("thesa-glyph-mechanism", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-glyph-mechanism__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-glyph-mechanism__canvas" aria-hidden="true" />}
    </span>
  );
}

export default GlyphMechanism;
