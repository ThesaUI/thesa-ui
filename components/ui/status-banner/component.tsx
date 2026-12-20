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
import { animate, createDrawable, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type StatusBannerVariant = "neutral" | "success" | "warning" | "destructive";

export interface StatusBannerProps extends HTMLAttributes<HTMLDivElement> {
  variant?: StatusBannerVariant;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  dismissible?: boolean;
  onDismiss?: () => void;
  code?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function StatusGlyph({
  variant,
  svgRef,
}: {
  variant: StatusBannerVariant;
  svgRef: Ref<SVGSVGElement>;
}) {
  switch (variant) {
    case "success":
      return (
        <svg ref={svgRef} viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M3.25 8.5L6.5 11.75L12.75 4.75"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "warning":
      return (
        <svg ref={svgRef} viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M8 2.5L13.75 12.75H2.25L8 2.5Z"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 6.25V9"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 11.1H8.01"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "destructive":
      return (
        <svg ref={svgRef} viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M4.5 4.5L11.5 11.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M11.5 4.5L4.5 11.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
    case "neutral":
    default:
      return (
        <svg ref={svgRef} viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="5.5"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 7.5V10.75"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 5.25H8.01"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      );
  }
}

export function StatusBanner({
  variant = "neutral",
  title,
  description,
  action,
  dismissible = false,
  onDismiss,
  code,
  effect,
  className,
  role,
  ref,
  onMouseEnter,
  onMouseLeave,
  ...rest
}: StatusBannerProps) {
  const [state, setState] = useState<"open" | "exiting" | "dismissed">("open");
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const iconSvgRef = useRef<SVGSVGElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);
  const dismissBtnRef = useRef<HTMLButtonElement | null>(null);
  const dismissIconRef = useRef<SVGSVGElement | null>(null);

  const enteredRef = useRef(false);
  const enterAnimRef = useRef<JSAnimation | null>(null);
  const medallionAnimRef = useRef<JSAnimation | null>(null);
  const haloAnimRef = useRef<JSAnimation | null>(null);
  const drawAnimRef = useRef<JSAnimation | null>(null);
  const shimmerAnimRef = useRef<JSAnimation | null>(null);
  const hoverAnimRef = useRef<JSAnimation | null>(null);
  const dismissIconAnimRef = useRef<JSAnimation | null>(null);
  const dismissBtnAnimRef = useRef<JSAnimation | null>(null);
  const exitAnimRef = useRef<JSAnimation | null>(null);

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

  // Track viewport visibility & tab visibility to pause ambient shimmer & halo when hidden/offscreen
  useEffect(() => {
    const node = rootRef.current;
    if (typeof window === "undefined" || !node) return;

    const handleVisibility = () => {
      setDocVisible(!document.hidden);
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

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
      observer?.disconnect();
    };
  }, []);

  // Smooth slide-down entrance from top (translateY -10 -> 0 + opacity)
  useEffect(() => {
    if (state !== "open") return;
    const node = rootRef.current;
    if (!node) return;

    enterAnimRef.current?.cancel();
    enterAnimRef.current = null;

    if (prefersReducedMotion()) {
      node.style.opacity = "1";
      node.style.transform = "";
      enteredRef.current = true;
      return;
    }

    enteredRef.current = false;
    enterAnimRef.current = animate(node, {
      translateY: [-10, 0],
      opacity: [0, 1],
      duration: 320,
      ease: "out(3)",
      onComplete: () => {
        node.style.transform = "";
        enteredRef.current = true;
      },
    });

    return () => {
      enterAnimRef.current?.cancel();
      enterAnimRef.current = null;
    };
  }, [state]);

  // Medallion spring-in + crisp 1:1 SVG stroke draw on mount / variant change
  useEffect(() => {
    if (state !== "open") return;
    const medallion = medallionRef.current;
    const svg = iconSvgRef.current;

    medallionAnimRef.current?.cancel();
    drawAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      if (medallion) {
        medallion.style.opacity = "1";
        medallion.style.transform = "";
      }
      return;
    }

    if (medallion) {
      medallionAnimRef.current = animate(medallion, {
        scale: [0.75, 1],
        rotate: [-10, 0],
        opacity: [0, 1],
        ease: spring({ stiffness: 420, damping: 22, mass: 0.78 }),
        onComplete: () => {
          medallion.style.transform = "";
        },
      });
    }

    if (svg) {
      const shapes = svg.querySelectorAll("path, circle");
      if (shapes.length > 0) {
        const drawables = createDrawable(shapes);
        drawAnimRef.current = animate(drawables, {
          draw: ["0 0", "0 1"],
          duration: 360,
          delay: stagger(45, { start: 40 }),
          ease: "out(3)",
        });
      }
    }

    return () => {
      medallionAnimRef.current?.cancel();
      drawAnimRef.current?.cancel();
    };
  }, [variant, state]);

  // Ambient borderless full-surface diagonal glass shimmer sweep (on interval) + breathing medallion halo
  useEffect(() => {
    shimmerAnimRef.current?.cancel();
    shimmerAnimRef.current = null;
    haloAnimRef.current?.cancel();
    haloAnimRef.current = null;

    const shimmer = shimmerRef.current;
    const halo = haloRef.current;
    const shouldAnimate = state === "open" && inView && docVisible && !prefersReducedMotion();

    if (!shouldAnimate) {
      if (shimmer) {
        shimmer.style.transform = "translate3d(-135%, 0, 0)";
        shimmer.style.opacity = "0";
      }
      if (halo) {
        halo.style.transform = "scale(1)";
        halo.style.opacity = "0.45";
      }
      return;
    }

    if (halo) {
      haloAnimRef.current = animate(halo, {
        scale: [0.9, 1.15],
        opacity: [0.35, 0.78],
        duration: 2400,
        ease: "inOutSine",
        alternate: true,
        loop: true,
      });
    }

    let initialTimer: number | null = null;
    let intervalTimer: number | null = null;

    if (shimmer) {
      const runSweep = () => {
        if (document.hidden || !shimmer) return;
        shimmerAnimRef.current?.cancel();
        shimmer.style.opacity = "1";
        shimmerAnimRef.current = animate(shimmer, {
          translateX: ["-135%", "280%"],
          duration: 1550,
          ease: "inOut(2)",
          onComplete: () => {
            shimmer.style.opacity = "0";
          },
        });
      };

      initialTimer = window.setTimeout(runSweep, 420);
      intervalTimer = window.setInterval(runSweep, 4600);
    }

    return () => {
      if (initialTimer !== null) window.clearTimeout(initialTimer);
      if (intervalTimer !== null) window.clearInterval(intervalTimer);
      shimmerAnimRef.current?.cancel();
      shimmerAnimRef.current = null;
      haloAnimRef.current?.cancel();
      haloAnimRef.current = null;
    };
  }, [variant, state, inView, docVisible]);

  useEffect(() => {
    return () => {
      enterAnimRef.current?.cancel();
      medallionAnimRef.current?.cancel();
      haloAnimRef.current?.cancel();
      drawAnimRef.current?.cancel();
      shimmerAnimRef.current?.cancel();
      hoverAnimRef.current?.cancel();
      dismissIconAnimRef.current?.cancel();
      dismissBtnAnimRef.current?.cancel();
      exitAnimRef.current?.cancel();
    };
  }, []);

  const animateBannerHover = (elevated: boolean) => {
    const node = rootRef.current;
    if (state !== "open" || !enteredRef.current || prefersReducedMotion() || !node) return;
    hoverAnimRef.current?.cancel();
    hoverAnimRef.current = animate(node, {
      translateY: elevated ? -1 : 0,
      ease: spring({ stiffness: 420, damping: 26, mass: 0.8 }),
      onComplete: () => {
        if (!elevated) node.style.transform = "";
      },
    });
  };

  const animateDismissControl = (rotateDeg: number, scaleVal: number) => {
    if (prefersReducedMotion()) return;
    dismissIconAnimRef.current?.cancel();
    dismissBtnAnimRef.current?.cancel();
    if (dismissIconRef.current) {
      dismissIconAnimRef.current = animate(dismissIconRef.current, {
        rotate: rotateDeg,
        ease: spring({ stiffness: 440, damping: 24, mass: 0.75 }),
      });
    }
    if (dismissBtnRef.current) {
      const btn = dismissBtnRef.current;
      dismissBtnAnimRef.current = animate(btn, {
        scale: scaleVal,
        ease: spring({ stiffness: 480, damping: 24, mass: 0.7 }),
        onComplete: () => {
          if (scaleVal === 1) btn.style.transform = "";
        },
      });
    }
  };

  const handleDismiss = useCallback(() => {
    if (state !== "open") return;
    const node = rootRef.current;

    shimmerAnimRef.current?.cancel();
    shimmerAnimRef.current = null;
    haloAnimRef.current?.cancel();
    haloAnimRef.current = null;

    if (!node || prefersReducedMotion()) {
      setState("dismissed");
      onDismiss?.();
      return;
    }

    setState("exiting");
    enterAnimRef.current?.cancel();
    hoverAnimRef.current?.cancel();
    exitAnimRef.current?.cancel();
    exitAnimRef.current = animate(node, {
      translateY: [0, -8],
      scale: [1, 0.96],
      opacity: [1, 0],
      duration: 200,
      ease: "out(3)",
      onComplete: () => {
        setState("dismissed");
        onDismiss?.();
      },
    });
  }, [onDismiss, state]);

  if (state === "dismissed") {
    return null;
  }

  const resolvedRole = role ?? (variant === "destructive" ? "alert" : "status");
  const livePoliteness = variant === "destructive" ? "assertive" : "polite";

  return (
    <div
      ref={assignRef}
      role={resolvedRole}
      aria-live={livePoliteness}
      className={cn("thesa-status-banner", className)}
      data-variant={variant}
      data-state={state}
      data-dismissible={dismissible ? "true" : "false"}
      onMouseEnter={(event) => {
        animateBannerHover(true);
        onMouseEnter?.(event);
      }}
      onMouseLeave={(event) => {
        animateBannerHover(false);
        onMouseLeave?.(event);
      }}
      {...rest}
    >
      {effect ? (
        <span className="thesa-status-banner__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      {/* Borderless full-surface diagonal translucent glass shimmer sweep */}
      <span ref={shimmerRef} className="thesa-status-banner__shimmer" aria-hidden="true" />

      <div className="thesa-status-banner__inner">
        <span className="thesa-status-banner__medallion-wrap" aria-hidden="true">
          <span ref={haloRef} className="thesa-status-banner__medallion-halo" />
          <span ref={medallionRef} className="thesa-status-banner__medallion">
            <StatusGlyph key={variant} variant={variant} svgRef={iconSvgRef} />
          </span>
        </span>

        <div className="thesa-status-banner__body">
          <div className="thesa-status-banner__heading">
            <span className="thesa-status-banner__title">{title}</span>
            {code ? <span className="thesa-status-banner__code">{code}</span> : null}
          </div>
          {description ? (
            <div className="thesa-status-banner__description">{description}</div>
          ) : null}
        </div>

        {action ? <div className="thesa-status-banner__action">{action}</div> : null}

        {dismissible ? (
          <button
            ref={dismissBtnRef}
            type="button"
            className="thesa-status-banner__dismiss"
            aria-label="Dismiss status notice"
            onMouseEnter={() => animateDismissControl(90, 1.04)}
            onMouseLeave={() => animateDismissControl(0, 1)}
            onPointerDown={() => animateDismissControl(90, 0.88)}
            onPointerUp={() => animateDismissControl(90, 1.04)}
            onClick={handleDismiss}
          >
            <svg
              ref={dismissIconRef}
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}
      </div>
    </div>
  );
}

export default StatusBanner;
