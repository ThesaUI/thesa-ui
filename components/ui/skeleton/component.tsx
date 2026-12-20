"use client";

import { useEffect, useRef, useState, type HTMLAttributes, type ReactNode } from "react";
import { animate, cubicBezier, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type SkeletonState = "loading" | "loaded" | "error";
export type SkeletonShape = "text" | "image" | "avatar" | "card";

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  /** Silhouette preset. Defaults to "text". */
  shape?: SkeletonShape;
  /** Number of text lines for the "text" preset (1 to 6). Defaults to 3. */
  lines?: number;
  /** Request progress. Defaults to "loading". */
  state?: SkeletonState;
  /** Announced once to screen readers while loading. Defaults to "Loading content". */
  label?: string;
  /** Content of the explicit error state, for example a message and a retry button. */
  error?: ReactNode;
  /** Decorative layer rendered behind the silhouette; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

/** Durations and easing come from the THESA motion tokens on the element. */
function motionTokens(el: Element) {
  const style = getComputedStyle(el);
  const ms = (name: string, fallback: number): number => {
    const raw = style.getPropertyValue(name).trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) return fallback;
    return raw.endsWith("ms") ? value : value * 1000;
  };
  const points = /cubic-bezier\(([^)]+)\)/.exec(style.getPropertyValue("--ease-out"))?.[1]?.split(",").map(Number);
  return {
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

function kinds(shape: SkeletonShape, lines: number): string[] {
  if (shape === "image") return ["image"];
  if (shape === "avatar") return ["avatar", "line", "line"];
  if (shape === "card") return ["image", "avatar", "line", "line"];
  return Array.from({ length: Math.max(1, Math.min(6, Math.round(lines))) }, () => "line");
}

/**
 * A placeholder with the shape of the content to come. Shapes assemble, a calm light crosses them while
 * loading, and they retract as `children` appear in the same grid cell, so nothing below moves. The
 * "error" state stops the light and hands over to `error`. Pass `effect`, such as `<VolumetricScan />`.
 */
export function Skeleton({
  shape = "text",
  lines = 3,
  state = "loading",
  label = "Loading content",
  error,
  effect,
  className,
  children,
  ...props
}: SkeletonProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const last = useRef<SkeletonState | null>(null);
  // The live region is filled after mount so the first loading message is announced.
  const [announce, setAnnounce] = useState("");
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setAnnounce(state === "loading" ? label : state === "loaded" ? "Content loaded" : "");
  }, [state, label]);

  // Pause the luminous shimmer wave when offscreen, tab-hidden, or under reduced motion.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || state !== "loading" || reducedMotion()) {
      setPaused(false);
      return;
    }
    let visible = true;
    const sync = () => setPaused(!visible || document.hidden);
    const watcher =
      typeof IntersectionObserver === "undefined"
        ? null
        : new IntersectionObserver(([entry]) => {
            visible = Boolean(entry?.isIntersecting);
            sync();
          });
    watcher?.observe(host);
    document.addEventListener("visibilitychange", sync);
    sync();
    return () => {
      document.removeEventListener("visibilitychange", sync);
      watcher?.disconnect();
    };
  }, [state]);

  useEffect(() => {
    const host = hostRef.current;
    const previous = last.current;
    last.current = state;
    if (!host || previous === state || reducedMotion()) return;
    const t = motionTokens(host);
    const shapes = Array.from(host.querySelectorAll<HTMLElement>("[data-skeleton-shape]"));
    const running: JSAnimation[] = [];
    if (state === "loading") {
      running.push(
        animate(shapes, {
          translateY: [6, 0],
          scale: [0.97, 1],
          opacity: [0, 1],
          duration: t.reveal * 0.7,
          delay: stagger(45),
          ease: t.easeOut,
        }),
      );
    } else if (state === "loaded" && previous === "loading") {
      running.push(
        animate(shapes, { scale: [1, 0.94], opacity: [1, 0], duration: t.panel, delay: stagger(30), ease: t.easeOut }),
      );
      if (contentRef.current) {
        running.push(
          animate(contentRef.current, {
            translateY: [6, 0],
            opacity: [0, 1],
            duration: t.reveal,
            delay: t.panel * 0.6,
            ease: t.easeOut,
          }),
        );
      }
    }
    return () => {
      for (const animation of running) animation.revert();
      // A strict-mode replay must run the choreography again.
      last.current = previous;
    };
  }, [state, shape, lines]);

  return (
    <div
      {...props}
      ref={hostRef}
      className={cn("thesa-skeleton", className)}
      data-state={state}
      data-shape={shape}
      data-paused={paused ? "true" : undefined}
      aria-busy={state === "loading" || undefined}
    >
      {effect ? (
        <span className="thesa-skeleton__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <div className="thesa-skeleton__shapes" aria-hidden="true">
        {kinds(shape, lines).map((kind, index) => (
          <span key={index} className="thesa-skeleton__shape" data-skeleton-shape="" data-kind={kind} />
        ))}
      </div>
      {state === "loaded" ? (
        <div ref={contentRef} className="thesa-skeleton__content">
          {children}
        </div>
      ) : null}
      {state === "error" ? (
        <div className="thesa-skeleton__error" role="alert">
          {error ?? "This content could not be loaded."}
        </div>
      ) : null}
      <span className="thesa-skeleton__sr" role="status">
        {announce}
      </span>
    </div>
  );
}

export default Skeleton;
