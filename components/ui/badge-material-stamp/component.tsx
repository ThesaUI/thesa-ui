"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface MaterialStampProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Material Stamp: gives a badge a bevelled depth edge just outside its outline. When it stamps in or
 * changes status, a perforated frame closes in and ink flecks fly; then, and on a count change or a pointer entering, a
 * foil bands cross the face. It reads the host through the DOM only: the closest
 * ancestor with `data-state`, its `data-count` and its text color. Frames are drawn only during those
 * transitions. Without WebGL and under reduced motion a static CSS edge shows instead.
 */
export function MaterialStamp({ className }: MaterialStampProps) {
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
    // The text color tints both the canvas and the static fallback.
    const ink = (): void => root.style.setProperty("--material-stamp-ink", getComputedStyle(host).color);
    ink();
    const attributesOnly = new MutationObserver(ink);
    attributesOnly.observe(host, { attributes: true, attributeFilter: ["data-state", "class", "style"] });
    const themesOnly = new MutationObserver(ink);
    themesOnly.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
    const stopInk = (): void => {
      attributesOnly.disconnect();
      themesOnly.disconnect();
    };
    if (reduced || !canvas) return stopInk;

    let disposed = false;
    let cleanup = (): void => {};

    void import("./scene")
      .then(({ createMaterialStampView }) => {
        if (disposed) return;
        const style = getComputedStyle(root);
        const ms = (name: string, fallback: number): number => {
          const raw = style.getPropertyValue(name).trim();
          const value = parseFloat(raw);
          if (!Number.isFinite(value)) return fallback;
          return raw.endsWith("ms") ? value : value * 1000;
        };
        const view = createMaterialStampView(
          canvas,
          { panel: ms("--motion-panel", 180), reveal: ms("--motion-reveal", 500) },
          setStatus,
        );

        const paint = (): void => {
          ink();
          view.colors(readTokenColor(root, "--material-stamp-ink"));
        };
        const shape = (): void => {
          // offset sizes ignore transforms, so the stamp-in scale does not distort the outline.
          const bleed = (root.offsetWidth - host.offsetWidth) / 2;
          view.shape(bleed, parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0);
        };
        const onEnter = (event: PointerEvent): void => {
          if (event.pointerType !== "touch") view.glint();
        };

        const attributes = new MutationObserver((records) => {
          if (records.some((record) => record.attributeName === "data-state")) {
            paint();
            view.stamp();
          }
          view.glint();
        });
        attributes.observe(host, { attributes: true, attributeFilter: ["data-state", "data-count"] });
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        // The stamp-in animation rewrites style every frame, so only a new color repaints.
        let inked = getComputedStyle(host).color;
        const hostStyle = new MutationObserver(() => {
          const next = getComputedStyle(host).color;
          if (next === inked) return;
          inked = next;
          paint();
        });
        hostStyle.observe(host, { attributes: true, attributeFilter: ["class", "style"] });
        const resize = new ResizeObserver(shape);
        resize.observe(host);
        host.addEventListener("pointerenter", onEnter);

        cleanup = () => {
          attributes.disconnect();
          themes.disconnect();
          hostStyle.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          host.removeEventListener("pointerenter", onEnter);
          view.dispose();
        };

        paint();
        shape();
        view.stamp();
        view.glint();
      })
      .catch((error: unknown) => {
        console.warn("[material-stamp] effect unavailable", error);
        if (!disposed) setStatus("fallback");
      });

    return () => {
      disposed = true;
      stopInk();
      cleanup();
    };
  }, [reduced]);

  return (
    <span
      ref={rootRef}
      className={cn("thesa-material-stamp", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-material-stamp__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-material-stamp__canvas" aria-hidden="true" />}
    </span>
  );
}

export default MaterialStamp;
