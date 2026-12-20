"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type StatusPillVariant =
  | "neutral"
  | "live"
  | "processing"
  | "success"
  | "warning"
  | "destructive";

export interface StatusPillProps extends HTMLAttributes<HTMLSpanElement> {
  ref?: Ref<HTMLSpanElement>;
  variant?: StatusPillVariant;
  processing?: boolean;
  index?: string;
  dismissible?: boolean;
  onDismiss?: () => void;
  dismissLabel?: string;
  effect?: ReactNode;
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

export function StatusPill({
  ref,
  variant = "neutral",
  processing = false,
  index,
  dismissible = false,
  onDismiss,
  dismissLabel = "Dismiss status",
  effect,
  className,
  children,
  onPointerEnter,
  onPointerLeave,
  ...rest
}: StatusPillProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const indicatorRef = useRef<SVGSVGElement | null>(null);
  const strokeRef = useRef<SVGPathElement | null>(null);
  const liveRingRef = useRef<SVGCircleElement | null>(null);
  const liveDotRef = useRef<SVGCircleElement | null>(null);
  const processingArcRef = useRef<SVGGElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);

  const hostEntranceRef = useRef<JSAnimation | null>(null);
  const hoverAnimRef = useRef<JSAnimation | null>(null);
  const dotPulseAnimRef = useRef<JSAnimation | null>(null);
  const indicatorAnimRef = useRef<JSAnimation | null>(null);
  const strokeAnimRef = useRef<JSAnimation | null>(null);
  const loopAnimsRef = useRef<JSAnimation[]>([]);
  const exitAnimRef = useRef<JSAnimation | null>(null);

  const [state, setState] = useState<"idle" | "exiting" | "dismissed">("idle");
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  const isProcessing = processing || variant === "processing";

  const setMergedRef = useCallback(
    (node: HTMLSpanElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  // Track viewport visibility and document.hidden to pause continuous loops offscreen/hidden
  useEffect(() => {
    const host = hostRef.current;
    if (typeof window === "undefined" || !host) return;

    const handleVisibility = () => {
      setDocVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) setInView(entry.isIntersecting);
        },
        { threshold: 0 },
      );
      observer.observe(host);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // Spring pop-in entrance on mount
  useEffect(() => {
    const host = hostRef.current;
    if (!host || prefersReducedMotion()) return;

    hostEntranceRef.current?.cancel();
    hostEntranceRef.current = animate(host, {
      scale: [0.88, 1],
      opacity: [0, 1],
      ease: spring({ stiffness: 460, damping: 24, mass: 0.78 }),
    });

    return () => {
      hostEntranceRef.current?.cancel();
    };
  }, []);

  // Indicator entrance & SVG draw on variant change
  useEffect(() => {
    const icon = indicatorRef.current;
    const stroke = strokeRef.current;
    if (!icon || state !== "idle") return;

    indicatorAnimRef.current?.cancel();
    strokeAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      icon.style.transform = "";
      icon.style.opacity = "1";
      return;
    }

    indicatorAnimRef.current = animate(icon, {
      scale: [0.68, 1],
      opacity: [0, 1],
      ease: spring({ stiffness: 520, damping: 22, mass: 0.7 }),
    });

    if (stroke) {
      const drawable = createDrawable(stroke);
      strokeAnimRef.current = animate(drawable, {
        draw: ["0 0", "0 1"],
        duration: 300,
        ease: "outCubic",
      });
    }

    return () => {
      indicatorAnimRef.current?.cancel();
      strokeAnimRef.current?.cancel();
    };
  }, [variant, state]);

  // Continuous loops: live breathing dot + concentric ring, processing shimmer sweep + rotor
  useEffect(() => {
    for (const anim of loopAnimsRef.current) {
      anim.cancel();
    }
    loopAnimsRef.current = [];

    const ring = liveRingRef.current;
    const liveDot = liveDotRef.current;
    const procArc = processingArcRef.current;
    const shimmer = shimmerRef.current;

    const shouldRun = state === "idle" && inView && docVisible && !prefersReducedMotion();

    if (!shouldRun) {
      if (ring) {
        ring.style.opacity = "0";
        ring.style.transform = "scale(0.65)";
      }
      if (liveDot) {
        liveDot.style.opacity = "1";
        liveDot.style.transform = "scale(1)";
      }
      if (procArc) {
        procArc.style.transform = "rotate(0deg)";
      }
      if (shimmer) {
        shimmer.style.transform = "translate3d(-135%, 0, 0)";
      }
      return;
    }

    if (variant === "live") {
      if (ring) {
        loopAnimsRef.current.push(
          animate(ring, {
            scale: [0.65, 1.85],
            opacity: [0.68, 0],
            duration: 1650,
            ease: "out(3)",
            loop: true,
          }),
        );
      }
      if (liveDot) {
        loopAnimsRef.current.push(
          animate(liveDot, {
            scale: [0.86, 1.18, 0.86],
            opacity: [0.74, 1, 0.74],
            duration: 1650,
            ease: "inOut(2)",
            loop: true,
          }),
        );
      }
    }

    if (variant === "processing" && procArc) {
      loopAnimsRef.current.push(
        animate(procArc, {
          rotate: [0, 360],
          duration: 1350,
          ease: "linear",
          loop: true,
        }),
      );
    }

    if (isProcessing && shimmer) {
      loopAnimsRef.current.push(
        animate(shimmer, {
          translateX: ["-135%", "255%"],
          duration: 1850,
          delay: 240,
          ease: "inOut(2)",
          loop: true,
        }),
      );
    }

    return () => {
      for (const anim of loopAnimsRef.current) {
        anim.cancel();
      }
      loopAnimsRef.current = [];
    };
  }, [variant, isProcessing, state, inView, docVisible]);

  useEffect(() => {
    return () => {
      hostEntranceRef.current?.cancel();
      hoverAnimRef.current?.cancel();
      dotPulseAnimRef.current?.cancel();
      indicatorAnimRef.current?.cancel();
      strokeAnimRef.current?.cancel();
      for (const anim of loopAnimsRef.current) {
        anim.cancel();
      }
      loopAnimsRef.current = [];
      exitAnimRef.current?.cancel();
    };
  }, []);

  const handlePointerEnter = (e: PointerEvent<HTMLSpanElement>) => {
    if (state === "idle" && !prefersReducedMotion()) {
      const host = hostRef.current;
      const icon = indicatorRef.current;
      if (host) {
        hoverAnimRef.current?.cancel();
        hoverAnimRef.current = animate(host, {
          translateY: -1,
          duration: 200,
          ease: "outCubic",
        });
      }
      if (icon) {
        dotPulseAnimRef.current?.cancel();
        dotPulseAnimRef.current = animate(icon, {
          scale: [1, 1.24, 1],
          duration: 420,
          ease: spring({ stiffness: 520, damping: 16, mass: 0.65 }),
        });
      }
    }
    onPointerEnter?.(e);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLSpanElement>) => {
    if (state === "idle" && !prefersReducedMotion()) {
      const host = hostRef.current;
      if (host) {
        hoverAnimRef.current?.cancel();
        hoverAnimRef.current = animate(host, {
          translateY: 0,
          ease: spring({ stiffness: 480, damping: 24, mass: 0.75 }),
        });
      }
    }
    onPointerLeave?.(e);
  };

  const handleDismiss = () => {
    if (state !== "idle") return;
    const host = hostRef.current;

    if (!host || prefersReducedMotion()) {
      setState("dismissed");
      onDismiss?.();
      return;
    }

    setState("exiting");
    hoverAnimRef.current?.cancel();
    exitAnimRef.current?.cancel();
    exitAnimRef.current = animate(host, {
      scale: 0.8,
      opacity: 0,
      duration: 180,
      ease: "inCubic",
      onComplete: () => {
        setState("dismissed");
        onDismiss?.();
      },
    });
  };

  if (state === "dismissed") {
    return null;
  }

  return (
    <span
      ref={setMergedRef}
      data-variant={variant}
      data-processing={isProcessing ? "true" : "false"}
      data-state={state}
      data-dismissible={dismissible ? "true" : "false"}
      className={cn("thesa-status-pill", className)}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-status-pill__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      {isProcessing ? (
        <span className="thesa-status-pill__shimmer-clip" aria-hidden="true">
          <span ref={shimmerRef} className="thesa-status-pill__shimmer" />
        </span>
      ) : null}

      <span className="thesa-status-pill__inner">
        {index ? <span className="thesa-status-pill__index">{index}</span> : null}

        <svg
          ref={indicatorRef}
          className="thesa-status-pill__indicator"
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          {variant === "live" ? (
            <>
              <circle
                ref={liveRingRef}
                className="thesa-status-pill__live-ring"
                cx="7"
                cy="7"
                r="4"
                strokeWidth="1.5"
              />
              <circle
                ref={liveDotRef}
                className="thesa-status-pill__dot thesa-status-pill__dot--live"
                cx="7"
                cy="7"
                r="2.6"
              />
            </>
          ) : variant === "processing" ? (
            <>
              <circle
                className="thesa-status-pill__proc-track"
                cx="7"
                cy="7"
                r="4.2"
                strokeWidth="1.4"
              />
              <g ref={processingArcRef} className="thesa-status-pill__proc-rotor">
                <path
                  className="thesa-status-pill__stroke"
                  d="M7 2.8A4.2 4.2 0 0 1 11.2 7"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </g>
              <circle className="thesa-status-pill__dot" cx="7" cy="7" r="1.4" />
            </>
          ) : variant === "success" ? (
            <path
              ref={strokeRef}
              className="thesa-status-pill__stroke"
              d="M3.2 7.4L5.9 10L10.8 4.4"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : variant === "warning" ? (
            <>
              <path
                ref={strokeRef}
                className="thesa-status-pill__stroke"
                d="M7 3.6V7.6"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle className="thesa-status-pill__dot" cx="7" cy="10.3" r="0.95" />
            </>
          ) : variant === "destructive" ? (
            <path
              ref={strokeRef}
              className="thesa-status-pill__stroke"
              d="M4.3 4.3L9.7 9.7M9.7 4.3L4.3 9.7"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          ) : (
            <circle className="thesa-status-pill__dot" cx="7" cy="7" r="2.7" />
          )}
        </svg>

        <span className="thesa-status-pill__label">{children}</span>

        {dismissible ? (
          <button
            type="button"
            className="thesa-status-pill__dismiss"
            aria-label={dismissLabel}
            onClick={handleDismiss}
            disabled={state === "exiting"}
          >
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
              <path
                d="M3.4 3.4L8.6 8.6M8.6 3.4L3.4 8.6"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}
      </span>
    </span>
  );
}

export default StatusPill;
