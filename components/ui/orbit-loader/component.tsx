"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type OrbitLoaderVariant = "orbit" | "dots" | "bars" | "starlight";
export type OrbitLoaderSize = "sm" | "md" | "lg";
export type OrbitLoaderTone = "neutral" | "success" | "warning" | "destructive";

export interface OrbitLoaderProps extends HTMLAttributes<HTMLDivElement> {
  variant?: OrbitLoaderVariant;
  size?: OrbitLoaderSize;
  label?: string;
  tone?: OrbitLoaderTone;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const STAGE_PX: Record<OrbitLoaderSize, number> = {
  sm: 24,
  md: 36,
  lg: 48,
};

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function buildFourPointStar(cx: number, cy: number, outer: number): string {
  const inner = outer * 0.24;
  return [
    `M ${cx} ${cy - outer}`,
    `Q ${cx + inner * 0.35} ${cy - inner * 0.35} ${cx + outer} ${cy}`,
    `Q ${cx + inner * 0.35} ${cy + inner * 0.35} ${cx} ${cy + outer}`,
    `Q ${cx - inner * 0.35} ${cy + inner * 0.35} ${cx - outer} ${cy}`,
    `Q ${cx - inner * 0.35} ${cy - inner * 0.35} ${cx} ${cy - outer}`,
    "Z",
  ].join(" ");
}

export function OrbitLoader({
  variant = "orbit",
  size = "md",
  label,
  tone = "neutral",
  effect,
  className,
  ref,
  ...rest
}: OrbitLoaderProps) {
  const uid = useId().replace(/:/g, "");
  const gradId = `ol-trail-${uid}`;

  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);
  const [reduced, setReduced] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);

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

  // Track viewport intersection, tab visibility, and reduced motion preference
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

  const isRunning = inView && docVisible && !reduced;

  // Run GPU-only Anime.js animations per variant; cleanly cancel and settle on pause or unmount
  useEffect(() => {
    const svg = svgRef.current;
    for (const anim of animsRef.current) {
      anim.cancel();
    }
    animsRef.current = [];

    if (!svg) return;

    const resetStatic = () => {
      const animatedNodes = svg.querySelectorAll<SVGElement>(
        "[data-ol-orbit], [data-ol-halo], [data-ol-dot], [data-ol-star-orbit], [data-ol-star]"
      );
      for (const el of animatedNodes) {
        el.style.transform = "";
        el.style.opacity = "";
      }
      const bars = svg.querySelectorAll<SVGLineElement>("[data-ol-bar]");
      bars.forEach((bar) => {
        bar.style.strokeDasharray = "";
        bar.style.strokeDashoffset = "";
        bar.style.opacity = "";
      });
    };

    if (!isRunning) {
      resetStatic();
      return;
    }

    if (variant === "orbit") {
      const orbitGroup = svg.querySelector<SVGGElement>("[data-ol-orbit]");
      const cometHalo = svg.querySelector<SVGCircleElement>("[data-ol-halo]");

      if (orbitGroup) {
        animsRef.current.push(
          animate(orbitGroup, {
            rotate: [0, 360],
            duration: 1080,
            ease: "linear",
            loop: true,
          })
        );
      }

      if (cometHalo) {
        animsRef.current.push(
          animate(cometHalo, {
            scale: [0.82, 1.24, 0.82],
            opacity: [0.38, 0.88, 0.38],
            duration: 1080,
            ease: "inOut(2)",
            loop: true,
          })
        );
      }
    } else if (variant === "dots") {
      const dots = Array.from(svg.querySelectorAll<SVGCircleElement>("[data-ol-dot]"));
      if (dots.length > 0) {
        animsRef.current.push(
          animate(dots, {
            translateY: [0, -5.5, 0],
            scale: [0.86, 1.16, 0.86],
            opacity: [0.4, 1, 0.4],
            delay: stagger(130),
            duration: 760,
            ease: "inOut(2)",
            loop: true,
          })
        );
      }
    } else if (variant === "bars") {
      const bars = Array.from(svg.querySelectorAll<SVGLineElement>("[data-ol-bar]"));
      if (bars.length > 0) {
        const drawables = createDrawable(bars);
        animsRef.current.push(
          animate(drawables, {
            draw: ["0.34 0.66", "0.06 0.94", "0.34 0.66"],
            opacity: [0.42, 1, 0.42],
            delay: stagger(115),
            duration: 840,
            ease: "inOut(2)",
            loop: true,
          })
        );
      }
    } else if (variant === "starlight") {
      const starOrbit = svg.querySelector<SVGGElement>("[data-ol-star-orbit]");
      const stars = Array.from(svg.querySelectorAll<SVGPathElement>("[data-ol-star]"));

      if (starOrbit) {
        animsRef.current.push(
          animate(starOrbit, {
            rotate: [0, 360],
            duration: 5800,
            ease: "linear",
            loop: true,
          })
        );
      }

      if (stars.length > 0) {
        animsRef.current.push(
          animate(stars, {
            scale: [0.58, 1.18, 0.58],
            rotate: [0, 45, 0],
            opacity: [0.36, 1, 0.36],
            delay: stagger(230),
            duration: 1320,
            ease: "inOut(2)",
            loop: true,
          })
        );
      }
    }

    return () => {
      for (const anim of animsRef.current) {
        anim.cancel();
      }
      animsRef.current = [];
    };
  }, [variant, isRunning]);

  const stagePx = STAGE_PX[size];
  const accessibleLabel = label ?? "Loading";

  return (
    <div
      ref={assignRef}
      role="status"
      aria-live="polite"
      aria-label={accessibleLabel}
      className={cn("thesa-orbit-loader", className)}
      data-variant={variant}
      data-size={size}
      data-tone={tone}
      data-state={isRunning ? "running" : "paused"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-orbit-loader__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-orbit-loader__stage" aria-hidden="true">
        <span className="thesa-orbit-loader__ambient" />
        <svg
          ref={svgRef}
          className="thesa-orbit-loader__svg"
          viewBox="0 0 36 36"
          width={stagePx}
          height={stagePx}
          fill="none"
        >
          {variant === "orbit" ? (
            <>
              <defs>
                <linearGradient id={gradId} x1="18" y1="5" x2="31" y2="18" gradientUnits="userSpaceOnUse">
                  <stop offset="0%" stopColor="currentColor" stopOpacity="0" />
                  <stop offset="55%" stopColor="currentColor" stopOpacity="0.45" />
                  <stop offset="100%" stopColor="currentColor" stopOpacity="1" />
                </linearGradient>
              </defs>
              <circle
                className="thesa-orbit-loader__track"
                cx="18"
                cy="18"
                r="13"
                strokeWidth="2.2"
              />
              <g className="thesa-orbit-loader__orbit-group" data-ol-orbit="">
                <path
                  d="M 18 5 A 13 13 0 0 1 31 18"
                  stroke={`url(#${gradId})`}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
                <circle
                  className="thesa-orbit-loader__comet-halo"
                  data-ol-halo=""
                  cx="31"
                  cy="18"
                  r="4.5"
                />
                <circle
                  className="thesa-orbit-loader__comet"
                  cx="31"
                  cy="18"
                  r="2.5"
                />
              </g>
            </>
          ) : null}

          {variant === "dots" ? (
            <>
              <circle className="thesa-orbit-loader__dot" data-ol-dot="" cx="8" cy="18" r="3.1" />
              <circle className="thesa-orbit-loader__dot" data-ol-dot="" cx="18" cy="18" r="3.1" />
              <circle className="thesa-orbit-loader__dot" data-ol-dot="" cx="28" cy="18" r="3.1" />
            </>
          ) : null}

          {variant === "bars" ? (
            <>
              <line
                className="thesa-orbit-loader__bar"
                data-ol-bar=""
                x1="7.5"
                y1={isRunning ? "7" : "12"}
                x2="7.5"
                y2={isRunning ? "29" : "24"}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line
                className="thesa-orbit-loader__bar"
                data-ol-bar=""
                x1="14.5"
                y1={isRunning ? "7" : "8"}
                x2="14.5"
                y2={isRunning ? "29" : "28"}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line
                className="thesa-orbit-loader__bar"
                data-ol-bar=""
                x1="21.5"
                y1={isRunning ? "7" : "10"}
                x2="21.5"
                y2={isRunning ? "29" : "26"}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
              <line
                className="thesa-orbit-loader__bar"
                data-ol-bar=""
                x1="28.5"
                y1={isRunning ? "7" : "13"}
                x2="28.5"
                y2={isRunning ? "29" : "23"}
                strokeWidth="3.2"
                strokeLinecap="round"
              />
            </>
          ) : null}

          {variant === "starlight" ? (
            <g className="thesa-orbit-loader__star-orbit" data-ol-star-orbit="">
              <path
                className="thesa-orbit-loader__star thesa-orbit-loader__star--a"
                data-ol-star=""
                d={buildFourPointStar(18, 9.2, 5.4)}
              />
              <path
                className="thesa-orbit-loader__star thesa-orbit-loader__star--b"
                data-ol-star=""
                d={buildFourPointStar(26.2, 23.2, 4.3)}
              />
              <path
                className="thesa-orbit-loader__star thesa-orbit-loader__star--c"
                data-ol-star=""
                d={buildFourPointStar(9.8, 23.2, 3.8)}
              />
            </g>
          ) : null}
        </svg>
      </span>

      {label ? (
        <span className="thesa-orbit-loader__label">{label}</span>
      ) : (
        <span className="thesa-orbit-loader__sr">{accessibleLabel}</span>
      )}
    </div>
  );
}

export default OrbitLoader;
