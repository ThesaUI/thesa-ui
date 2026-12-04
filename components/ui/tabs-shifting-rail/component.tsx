"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface ShiftingRailProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Shifting Rail: a strip of liquid metal under the selected tab that squeezes while it travels and
 * splashes outwards as it lands, with a raised light behind the active label. It reads the host through
 * the DOM only: the closest `[data-tabs-rail]` ancestor, its `data-active`, and the selected tab.
 * Without WebGL, and under reduced motion, a static CSS strip shows instead.
 */
export function ShiftingRail({ className }: ShiftingRailProps) {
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
    const host = root?.parentElement?.closest<HTMLElement>("[data-tabs-rail]");
    if (!root || !host) return;

    let view: import("./scene").ShiftingRailView | null = null;
    let disposed = false;
    // The static layer and the scene share one measurement of the selected tab.
    const measure = (travel: boolean): void => {
      const tab = host.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
      if (!tab) return;
      const box = tab.getBoundingClientRect();
      const frame = root.getBoundingClientRect();
      // Preview shells may zoom the page; the canvas works in layout pixels.
      const zoom = frame.width / root.offsetWidth || 1;
      const left = (box.left - frame.left) / zoom;
      const width = box.width / zoom;
      const top = (box.top - frame.top) / zoom;
      const height = box.height / zoom;
      root.style.setProperty("--rail-x", `${left}px`);
      root.style.setProperty("--rail-w", `${width}px`);
      view?.target({ left, width, top, height }, travel);
    };

    const selection = new MutationObserver(() => measure(true));
    selection.observe(host, { attributes: true, attributeFilter: ["data-active"] });
    const settle = (): void => measure(false);
    let first = true;
    // The first callback only repeats the initial measurement and must not cut a travel short.
    const resize = new ResizeObserver(() => {
      if (first) first = false;
      else settle();
    });
    resize.observe(host);
    host.addEventListener("scroll", settle, true);
    measure(false);

    let unpaint = (): void => {};
    if (!reduced && canvas) {
      void import("./scene")
        .then(({ createShiftingRailView }) => {
          if (disposed) return;
          const raw = getComputedStyle(root).getPropertyValue("--motion-reveal").trim();
          const value = parseFloat(raw);
          const reveal = Number.isFinite(value) ? (raw.endsWith("ms") ? value : value * 1000) : 500;
          view = createShiftingRailView(canvas, reveal, setStatus);
          const paint = (): void => {
            view?.colors(readTokenColor(root, "--foreground"), readTokenColor(root, "--background"));
          };
          const themes = new MutationObserver(paint);
          themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
          const scheme = window.matchMedia("(prefers-color-scheme: dark)");
          scheme.addEventListener("change", paint);
          unpaint = () => {
            themes.disconnect();
            scheme.removeEventListener("change", paint);
          };
          paint();
          measure(false);
        })
        .catch((error: unknown) => {
          console.warn("[shifting-rail] effect unavailable", error);
          if (!disposed) setStatus("fallback");
        });
    }

    return () => {
      disposed = true;
      selection.disconnect();
      resize.disconnect();
      host.removeEventListener("scroll", settle, true);
      unpaint();
      view?.dispose();
    };
  }, [reduced]);

  return (
    <span
      ref={rootRef}
      className={cn("thesa-shifting-rail", className)}
      data-gl-effect=""
      data-owns-indicator=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-shifting-rail__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-shifting-rail__canvas" aria-hidden="true" />}
    </span>
  );
}

export default ShiftingRail;
