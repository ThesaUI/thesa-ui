"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type PulseSkeletonPreset = "card" | "list" | "profile" | "text";

export interface PulseSkeletonProps extends HTMLAttributes<HTMLDivElement> {
  preset?: PulseSkeletonPreset;
  lines?: number;
  animated?: boolean;
  label?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const LINE_WIDTHS = ["96%", "84%", "68%", "92%", "76%", "88%", "60%", "80%"] as const;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clampLines(lines: number): number {
  if (!Number.isFinite(lines)) return 3;
  return Math.max(1, Math.min(8, Math.round(lines)));
}

function SkeletonBlock({
  className,
  width,
}: {
  className?: string;
  width?: string;
}) {
  return (
    <span
      className={cn("thesa-pulse-skeleton__block", className)}
      style={width ? { width } : undefined}
      aria-hidden="true"
    >
      <span className="thesa-pulse-skeleton__shimmer" data-ps-shimmer="" />
    </span>
  );
}

export function PulseSkeleton({
  preset = "card",
  lines = 3,
  animated = true,
  label = "Loading content",
  effect,
  className,
  ref,
  ...rest
}: PulseSkeletonProps) {
  const safeLines = clampLines(lines);
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);
  const [reduced, setReduced] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const shimmerAnimRef = useRef<JSAnimation | null>(null);

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref]
  );

  // Track viewport visibility, document visibility, and reduced motion preference
  useEffect(() => {
    const node = rootRef.current;
    if (typeof window === "undefined" || !node) return;

    const handleVisibility = () => {
      setDocVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

    const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
    const updateReduced = () => {
      setReduced(prefersReducedMotion());
    };
    updateReduced();
    mediaQuery.addEventListener("change", updateReduced);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const first = entries[0];
          if (first) setInView(first.isIntersecting);
        },
        { threshold: 0.05 }
      );
      observer.observe(node);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      mediaQuery.removeEventListener("change", updateReduced);
      observer?.disconnect();
    };
  }, []);

  const isRunning = animated && inView && docVisible && !reduced;

  // Coordinated pearlescent shimmer wave gliding across all blocks via Anime.js GPU translateX
  useEffect(() => {
    const node = rootRef.current;
    shimmerAnimRef.current?.cancel();
    shimmerAnimRef.current = null;

    if (!node) return;

    const shimmers = Array.from(
      node.querySelectorAll<HTMLSpanElement>("[data-ps-shimmer]")
    );
    if (shimmers.length === 0) return;

    if (!isRunning) {
      for (const el of shimmers) {
        el.style.opacity = "0";
        el.style.transform = "";
      }
      return;
    }

    for (const el of shimmers) {
      el.style.opacity = "1";
    }

    shimmerAnimRef.current = animate(shimmers, {
      translateX: ["-140%", "240%"],
      duration: 1550,
      delay: stagger(65),
      loop: true,
      loopDelay: 260,
      ease: "inOut(2)",
    });

    return () => {
      shimmerAnimRef.current?.cancel();
      shimmerAnimRef.current = null;
    };
  }, [isRunning, preset, safeLines]);

  const lineIndices = Array.from({ length: safeLines }, (_, idx) => idx);

  return (
    <div
      ref={assignRef}
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={cn("thesa-pulse-skeleton", className)}
      data-preset={preset}
      data-animated={animated ? "true" : "false"}
      data-state={isRunning ? "loading" : "static"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-pulse-skeleton__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-pulse-skeleton__sr">{label}</span>

      <div className="thesa-pulse-skeleton__surface" aria-hidden="true">
        {preset === "card" ? (
          <div className="thesa-pulse-skeleton__card">
            <SkeletonBlock className="thesa-pulse-skeleton__media" />
            <div className="thesa-pulse-skeleton__meta-row">
              <SkeletonBlock className="thesa-pulse-skeleton__pill" width="68px" />
              <SkeletonBlock className="thesa-pulse-skeleton__pill" width="44px" />
            </div>
            <SkeletonBlock className="thesa-pulse-skeleton__title" width="74%" />
            <div className="thesa-pulse-skeleton__lines">
              {lineIndices.map((idx) => (
                <SkeletonBlock
                  key={idx}
                  className="thesa-pulse-skeleton__line"
                  width={LINE_WIDTHS[idx % LINE_WIDTHS.length]}
                />
              ))}
            </div>
            <div className="thesa-pulse-skeleton__footer-row">
              <SkeletonBlock className="thesa-pulse-skeleton__chip" width="84px" />
              <SkeletonBlock className="thesa-pulse-skeleton__chip" width="58px" />
            </div>
          </div>
        ) : null}

        {preset === "list" ? (
          <div className="thesa-pulse-skeleton__list">
            {lineIndices.map((idx) => (
              <div key={idx} className="thesa-pulse-skeleton__list-row">
                <SkeletonBlock className="thesa-pulse-skeleton__avatar-sm" />
                <div className="thesa-pulse-skeleton__list-copy">
                  <SkeletonBlock
                    className="thesa-pulse-skeleton__line-strong"
                    width={idx % 2 === 0 ? "62%" : "54%"}
                  />
                  <SkeletonBlock
                    className="thesa-pulse-skeleton__line"
                    width={LINE_WIDTHS[(idx + 1) % LINE_WIDTHS.length]}
                  />
                </div>
                <SkeletonBlock className="thesa-pulse-skeleton__pill" width="52px" />
              </div>
            ))}
          </div>
        ) : null}

        {preset === "profile" ? (
          <div className="thesa-pulse-skeleton__profile">
            <div className="thesa-pulse-skeleton__profile-head">
              <SkeletonBlock className="thesa-pulse-skeleton__avatar-lg" />
              <div className="thesa-pulse-skeleton__profile-id">
                <SkeletonBlock className="thesa-pulse-skeleton__title" width="64%" />
                <SkeletonBlock className="thesa-pulse-skeleton__line" width="44%" />
              </div>
              <SkeletonBlock className="thesa-pulse-skeleton__chip" width="68px" />
            </div>
            <div className="thesa-pulse-skeleton__lines">
              {lineIndices.map((idx) => (
                <SkeletonBlock
                  key={idx}
                  className="thesa-pulse-skeleton__line"
                  width={LINE_WIDTHS[idx % LINE_WIDTHS.length]}
                />
              ))}
            </div>
          </div>
        ) : null}

        {preset === "text" ? (
          <div className="thesa-pulse-skeleton__text">
            <SkeletonBlock className="thesa-pulse-skeleton__title" width="56%" />
            <div className="thesa-pulse-skeleton__lines">
              {lineIndices.map((idx) => (
                <SkeletonBlock
                  key={idx}
                  className="thesa-pulse-skeleton__line"
                  width={LINE_WIDTHS[idx % LINE_WIDTHS.length]}
                />
              ))}
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default PulseSkeleton;
