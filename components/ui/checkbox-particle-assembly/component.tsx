"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { readTokenColor } from "@/lib/thesa-gl";
import "./styles.css";

export interface ParticleAssemblyProps {
  /** Additional class names merged onto the effect root. */
  className?: string;
}

type Status = "pending" | "ready" | "lost" | "fallback";

/**
 * Particle Assembly: geometric fragments converge into a frame around a checkbox when it is checked,
 * gather into side bars when it is mixed and disperse when it is cleared. It reads the host through the
 * DOM only: the closest ancestor with `data-state`, its `data-disabled`, and pointer events on the
 * surrounding label. Without WebGL, and under reduced motion, a static CSS layer shows instead.
 */
export function ParticleAssembly({ className }: ParticleAssemblyProps) {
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
    const attributes = ["data-state", "data-disabled"];
    const isDisabled = (): boolean =>
      host.hasAttribute("data-disabled") || host.querySelector("input")?.matches(":disabled") === true;
    const mirror = (): void => {
      root.dataset.state = host.dataset.state ?? "unchecked";
      root.toggleAttribute("data-disabled", isDisabled());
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
      .then(({ createAssemblyView }) => {
        if (disposed) return;
        const raw = getComputedStyle(root).getPropertyValue("--motion-reveal").trim();
        const parsed = parseFloat(raw);
        const reveal = !Number.isFinite(parsed) ? 500 : raw.endsWith("ms") ? parsed : parsed * 1000;
        const view = createAssemblyView(canvas, { reveal }, setStatus);

        let hovered = false;
        const apply = (): void => {
          mirror();
          view.apply({
            state: host.dataset.state ?? "unchecked",
            hover: hovered && host.dataset.state === "unchecked",
            disabled: isDisabled(),
          });
        };
        const paint = (): void => view.color(readTokenColor(root, "--foreground"));
        // The whole label is the hit area, so it is what hovering means.
        const area = host.closest("label") ?? host;
        const onEnter = (event: Event): void => {
          hovered = (event as PointerEvent).pointerType !== "touch";
          apply();
        };
        const onLeave = (): void => {
          hovered = false;
          apply();
        };
        area.addEventListener("pointerenter", onEnter);
        area.addEventListener("pointerleave", onLeave);

        const attributeObserver = new MutationObserver(apply);
        attributeObserver.observe(host, { attributes: true, attributeFilter: attributes });
        // A fieldset can disable the control without touching its own attributes.
        for (let set = host.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) {
          attributeObserver.observe(set, { attributes: true, attributeFilter: ["disabled"] });
        }
        const themes = new MutationObserver(paint);
        themes.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });
        const scheme = window.matchMedia("(prefers-color-scheme: dark)");
        scheme.addEventListener("change", paint);
        const resize = new ResizeObserver(() => view.shape(host.offsetWidth / 2));
        resize.observe(host);

        cleanup = () => {
          area.removeEventListener("pointerenter", onEnter);
          area.removeEventListener("pointerleave", onLeave);
          attributeObserver.disconnect();
          themes.disconnect();
          scheme.removeEventListener("change", paint);
          resize.disconnect();
          view.dispose();
        };

        paint();
        view.shape(host.offsetWidth / 2);
        apply();
      })
      .catch((error: unknown) => {
        console.warn("[particle-assembly] effect unavailable", error);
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
      className={cn("thesa-particle-assembly", className)}
      data-gl-effect=""
      data-status={reduced ? "fallback" : status}
    >
      <span className="thesa-particle-assembly__fallback" data-gl-fallback="" />
      {reduced ? null : <canvas ref={canvasRef} className="thesa-particle-assembly__canvas" aria-hidden="true" />}
    </span>
  );
}

export default ParticleAssembly;
