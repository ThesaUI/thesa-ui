"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type MediaFrameRatio = "16:9" | "4:3" | "1:1";

export interface MediaFrameProps extends HTMLAttributes<HTMLElement> {
  ratio?: MediaFrameRatio;
  caption?: string;
  meta?: string;
  loading?: boolean;
  interactive?: boolean;
  previewActive?: boolean;
  effect?: ReactNode;
  children?: ReactNode;
  ref?: Ref<HTMLElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

export function MediaFrame({
  ratio = "16:9",
  caption,
  meta,
  loading = false,
  interactive = true,
  previewActive = false,
  effect,
  children,
  className,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onFocus,
  onBlur,
  tabIndex,
  ref,
  ...rest
}: MediaFrameProps) {
  const hostRef = useRef<HTMLElement | null>(null);
  const glazeRef = useRef<HTMLSpanElement | null>(null);
  const borderShimmerRef = useRef<HTMLSpanElement | null>(null);
  const visualRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const captionRef = useRef<HTMLElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);

  const frameAnimRef = useRef<JSAnimation | null>(null);
  const glazeAnimRef = useRef<JSAnimation | null>(null);
  const borderAnimRef = useRef<JSAnimation | null>(null);
  const visualAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const captionAnimRef = useRef<JSAnimation | null>(null);
  const shimmerAnimRef = useRef<JSAnimation | null>(null);
  const pulseAnimRef = useRef<JSAnimation | null>(null);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [inView, setInView] = useState(true);

  const engaged = interactive && !loading && (hovered || focused || previewActive);

  const setMergedRef = useCallback(
    (node: HTMLElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  // Pause loading shimmer when offscreen
  useEffect(() => {
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Pearlescent loading skeleton sweep (pauses offscreen and on document.hidden)
  useEffect(() => {
    const shimmer = shimmerRef.current;
    const stopShimmer = () => {
      shimmerAnimRef.current?.cancel();
      shimmerAnimRef.current = null;
    };

    const startShimmer = () => {
      stopShimmer();
      if (!shimmer || !loading) return;

      if (!inView || document.hidden || prefersReducedMotion()) {
        shimmer.style.opacity = "0";
        shimmer.style.transform = "";
        return;
      }

      shimmer.style.opacity = "1";
      shimmerAnimRef.current = animate(shimmer, {
        translateX: ["-115%", "115%"],
        duration: 1550,
        loop: true,
        loopDelay: 220,
        ease: "inOutSine",
      });
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopShimmer();
      } else {
        startShimmer();
      }
    };

    startShimmer();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      stopShimmer();
    };
  }, [loading, inView]);

  // Interactive hover/focus: frame lift (-2px), spotlight glaze, border shimmer, visual zoom (1.04), sheen sweep, caption spring lift
  useEffect(() => {
    const host = hostRef.current;
    const glaze = glazeRef.current;
    const borderShimmer = borderShimmerRef.current;
    const visual = visualRef.current;
    const sheen = sheenRef.current;
    const cap = captionRef.current;

    frameAnimRef.current?.cancel();
    frameAnimRef.current = null;
    glazeAnimRef.current?.cancel();
    glazeAnimRef.current = null;
    borderAnimRef.current?.cancel();
    borderAnimRef.current = null;
    visualAnimRef.current?.cancel();
    visualAnimRef.current = null;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = null;
    captionAnimRef.current?.cancel();
    captionAnimRef.current = null;

    if (prefersReducedMotion()) {
      if (host) host.style.transform = "";
      if (glaze) glaze.style.opacity = engaged ? "1" : "0";
      if (borderShimmer) borderShimmer.style.opacity = engaged ? "1" : "0";
      if (visual) visual.style.transform = "";
      if (sheen) {
        sheen.style.opacity = "0";
        sheen.style.transform = "";
      }
      if (cap) {
        cap.style.transform = "";
        cap.style.opacity = "1";
      }
      return;
    }

    if (host) {
      if (engaged) {
        if (previewActive && !hovered) {
          host.style.setProperty("--glaze-x", "32%");
          host.style.setProperty("--glaze-y", "22%");
        }
        frameAnimRef.current = animate(host, {
          translateY: -2,
          ease: spring({ stiffness: 400, damping: 26, mass: 0.8 }),
        });
      } else {
        frameAnimRef.current = animate(host, {
          translateY: 0,
          ease: spring({ stiffness: 360, damping: 28, mass: 0.85 }),
          onComplete: () => {
            host.style.transform = "";
          },
        });
      }
    }

    if (glaze) {
      glazeAnimRef.current = animate(glaze, {
        opacity: engaged ? 1 : 0,
        duration: engaged ? 220 : 260,
        ease: "out(2)",
      });
    }

    if (borderShimmer) {
      borderAnimRef.current = animate(borderShimmer, {
        opacity: engaged ? 1 : 0,
        duration: engaged ? 220 : 260,
        ease: "out(2)",
      });
    }

    if (visual) {
      if (engaged) {
        visualAnimRef.current = animate(visual, {
          scale: 1.04,
          duration: 380,
          ease: "outCubic",
        });
      } else {
        visualAnimRef.current = animate(visual, {
          scale: 1,
          duration: 300,
          ease: "outCubic",
          onComplete: () => {
            visual.style.transform = "";
          },
        });
      }
    }

    if (sheen) {
      if (engaged) {
        sheenAnimRef.current = animate(sheen, {
          translateX: ["-125%", "140%"],
          opacity: [0, 0.92, 0],
          duration: 800,
          ease: "outCubic",
          onComplete: () => {
            sheen.style.opacity = "0";
            sheen.style.transform = "";
          },
        });
      } else {
        sheen.style.opacity = "0";
        sheen.style.transform = "";
      }
    }

    if (cap) {
      if (engaged) {
        captionAnimRef.current = animate(cap, {
          translateY: -4,
          scale: 1.02,
          opacity: 1,
          ease: spring({ stiffness: 420, damping: 24, mass: 0.76 }),
        });
      } else {
        captionAnimRef.current = animate(cap, {
          translateY: 0,
          scale: 1,
          opacity: 0.9,
          duration: 240,
          ease: "outCubic",
          onComplete: () => {
            cap.style.transform = "";
          },
        });
      }
    }

    return () => {
      frameAnimRef.current?.cancel();
      glazeAnimRef.current?.cancel();
      borderAnimRef.current?.cancel();
      visualAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      captionAnimRef.current?.cancel();
    };
  }, [engaged, hovered, previewActive]);

  useEffect(() => {
    return () => {
      pulseAnimRef.current?.cancel();
    };
  }, []);

  const updateGlazeCoords = (event: PointerEvent<HTMLElement>) => {
    const host = hostRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.min(100, Math.max(0, ((event.clientX - rect.left) / rect.width) * 100));
    const yPct = Math.min(100, Math.max(0, ((event.clientY - rect.top) / rect.height) * 100));
    host.style.setProperty("--glaze-x", `${xPct.toFixed(1)}%`);
    host.style.setProperty("--glaze-y", `${yPct.toFixed(1)}%`);
  };

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    if (interactive) {
      updateGlazeCoords(event);
      setHovered(true);
    }
    onPointerEnter?.(event);
  };

  const handlePointerMove = (event: PointerEvent<HTMLElement>) => {
    if (interactive && !loading) {
      updateGlazeCoords(event);
    }
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLElement>) => {
    setHovered(false);
    onPointerLeave?.(event);
  };

  const handlePointerDown = (event: PointerEvent<HTMLElement>) => {
    onPointerDown?.(event);
    if (!interactive || loading || prefersReducedMotion()) return;
    const host = hostRef.current;
    if (!host) return;
    pulseAnimRef.current?.cancel();
    pulseAnimRef.current = animate(host, {
      scale: [1, 0.986],
      duration: 110,
      ease: "out(2)",
    });
  };

  const handlePointerUp = (event: PointerEvent<HTMLElement>) => {
    onPointerUp?.(event);
    if (!interactive || loading || prefersReducedMotion()) return;
    const host = hostRef.current;
    if (!host) return;
    pulseAnimRef.current?.cancel();
    pulseAnimRef.current = animate(host, {
      scale: 1,
      ease: spring({ stiffness: 480, damping: 22, mass: 0.72 }),
    });
  };

  const handleFocus = (event: FocusEvent<HTMLElement>) => {
    if (interactive) setFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    setFocused(false);
    onBlur?.(event);
  };

  const stateValue = loading ? "loading" : engaged ? "active" : "idle";

  return (
    <figure
      ref={setMergedRef}
      data-ratio={ratio}
      data-loading={loading ? "true" : "false"}
      data-interactive={interactive ? "true" : "false"}
      data-state={stateValue}
      tabIndex={interactive && tabIndex === undefined ? 0 : tabIndex}
      aria-busy={loading || undefined}
      className={cn("thesa-media-frame", className)}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onFocus={handleFocus}
      onBlur={handleBlur}
      {...rest}
    >
      {effect ? (
        <span className="thesa-media-frame__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span ref={glazeRef} className="thesa-media-frame__glaze" aria-hidden="true" />
      <span
        ref={borderShimmerRef}
        className="thesa-media-frame__border-shimmer"
        aria-hidden="true"
      />

      <div className="thesa-media-frame__viewport">
        {loading ? (
          <div className="thesa-media-frame__skeleton" role="status" aria-label="Loading media">
            <span ref={shimmerRef} className="thesa-media-frame__shimmer" aria-hidden="true" />
            <span className="thesa-media-frame__skeleton-pill" aria-hidden="true" />
          </div>
        ) : (
          <>
            <div ref={visualRef} className="thesa-media-frame__visual">
              {children}
            </div>
            <span ref={sheenRef} className="thesa-media-frame__sheen" aria-hidden="true" />
            {caption || meta ? (
              <figcaption ref={captionRef} className="thesa-media-frame__caption">
                {caption ? (
                  <span className="thesa-media-frame__caption-title">{caption}</span>
                ) : null}
                {meta ? <span className="thesa-media-frame__caption-meta">{meta}</span> : null}
              </figcaption>
            ) : null}
          </>
        )}
      </div>
    </figure>
  );
}

export default MediaFrame;
