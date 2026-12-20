"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type RingGaugeTone = "neutral" | "success" | "warning" | "destructive";
export type RingGaugeSize = "sm" | "md" | "lg";
export type RingGaugeVariant = "solid" | "starlight";

export interface RingGaugeProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  min?: number;
  max?: number;
  label?: string;
  unit?: string;
  tone?: RingGaugeTone;
  size?: RingGaugeSize;
  variant?: RingGaugeVariant;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const CENTER = 60;
const RADIUS = 46;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

const BURST_VECTORS: ReadonlyArray<readonly [number, number]> = [
  [-13, -11],
  [13, -10],
  [12, 12],
  [-12, 11],
];

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatReadout(n: number): string {
  if (!Number.isFinite(n)) return "0";
  return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
}

function tipPercentCoords(ratio: number): { leftPct: string; topPct: string } {
  const safe = Math.min(1, Math.max(0, ratio));
  const angle = -Math.PI / 2 + safe * Math.PI * 2;
  const x = CENTER + RADIUS * Math.cos(angle);
  const y = CENTER + RADIUS * Math.sin(angle);
  return {
    leftPct: `${((x / 120) * 100).toFixed(3)}%`,
    topPct: `${((y / 120) * 100).toFixed(3)}%`,
  };
}

export function RingGauge({
  value,
  min = 0,
  max = 100,
  label,
  unit = "%",
  tone = "neutral",
  size = "md",
  variant = "solid",
  effect,
  className,
  onPointerEnter,
  onPointerLeave,
  ref,
  ...rest
}: RingGaugeProps) {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 100;
  const clamped = Math.min(safeMax, Math.max(safeMin, Number.isFinite(value) ? value : safeMin));
  const ratio = (clamped - safeMin) / (safeMax - safeMin);

  const uid = useId().replace(/:/g, "");
  const gradId = `thesa-ring-grad-${uid}`;
  const labelId = useId();

  const [hovered, setHovered] = useState(false);
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);
  const [displayValue, setDisplayValue] = useState<number>(clamped);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const dialRef = useRef<HTMLDivElement | null>(null);
  const arcRef = useRef<SVGCircleElement | null>(null);
  const glowArcRef = useRef<SVGCircleElement | null>(null);
  const tipAnchorRef = useRef<HTMLSpanElement | null>(null);
  const tipAuraRef = useRef<HTMLSpanElement | null>(null);
  const headCoreRef = useRef<HTMLSpanElement | null>(null);
  const headFlareRef = useRef<SVGSVGElement | null>(null);
  const burstRingRef = useRef<HTMLSpanElement | null>(null);
  const burstSparksRef = useRef<HTMLSpanElement | null>(null);
  const readoutRef = useRef<HTMLDivElement | null>(null);

  const prevRatioRef = useRef<number>(ratio);
  const prevValueRef = useRef<number>(clamped);
  const hasMountedRef = useRef(false);
  const progressAnimRef = useRef<JSAnimation | null>(null);
  const readoutPopAnimRef = useRef<JSAnimation | null>(null);
  const burstAnimsRef = useRef<JSAnimation[]>([]);
  const ambientAnimsRef = useRef<JSAnimation[]>([]);
  const hoverAnimRef = useRef<JSAnimation | null>(null);

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref],
  );

  const applyArcRatio = useCallback((p: number) => {
    const safeP = Math.min(1, Math.max(0, p));
    const offset = CIRCUMFERENCE * (1 - safeP);
    const visible = safeP > 0.002 ? "1" : "0";
    const { leftPct, topPct } = tipPercentCoords(safeP);

    if (arcRef.current) {
      arcRef.current.style.strokeDashoffset = offset.toFixed(2);
      arcRef.current.style.opacity = visible;
    }
    if (glowArcRef.current) {
      glowArcRef.current.style.strokeDashoffset = offset.toFixed(2);
      glowArcRef.current.style.opacity = safeP > 0.002 ? "0.52" : "0";
    }
    if (tipAnchorRef.current) {
      tipAnchorRef.current.style.left = leftPct;
      tipAnchorRef.current.style.top = topPct;
      tipAnchorRef.current.style.opacity = visible;
    }
  }, []);

  const triggerArrivalBurst = useCallback(() => {
    if (prefersReducedMotion()) return;
    for (const a of burstAnimsRef.current) a.cancel();
    burstAnimsRef.current = [];

    const ring = burstRingRef.current;
    const sparksWrap = burstSparksRef.current;
    const core = headCoreRef.current;
    const aura = tipAuraRef.current;

    if (core) {
      burstAnimsRef.current.push(
        animate(core, {
          scale: [1, 1.5, 1],
          duration: 360,
          ease: "out(3)",
          onComplete: () => {
            core.style.transform = "";
          },
        }),
      );
    }

    if (aura) {
      burstAnimsRef.current.push(
        animate(aura, {
          scale: [1, 1.75, 1],
          opacity: [0.85, 1, 0.85],
          duration: 420,
          ease: "out(3)",
          onComplete: () => {
            aura.style.transform = "";
          },
        }),
      );
    }

    if (ring) {
      burstAnimsRef.current.push(
        animate(ring, {
          scale: [0.3, 2.45],
          opacity: [0.95, 0],
          duration: 460,
          ease: "out(3)",
        }),
      );
    }

    if (sparksWrap) {
      const sparks = sparksWrap.querySelectorAll(".thesa-ring-gauge__burst-spark");
      sparks.forEach((sparkEl, idx) => {
        const vec = BURST_VECTORS[idx] ?? [10, -10];
        burstAnimsRef.current.push(
          animate(sparkEl, {
            translateX: [0, vec[0]],
            translateY: [0, vec[1]],
            scale: [0.3, 1.15, 0],
            rotate: [0, idx % 2 === 0 ? 135 : -135],
            opacity: [1, 1, 0],
            duration: 480,
            ease: "out(3)",
          }),
        );
      });
    }
  }, []);

  // Track viewport & document visibility so ambient starlight breathing pauses when offscreen/hidden
  useEffect(() => {
    const node = rootRef.current;
    if (typeof window === "undefined" || !node) return;

    const handleVisibility = () => setDocVisible(!document.hidden);
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const first = entries[0];
          if (first) setInView(first.isIntersecting);
        },
        { threshold: 0.05 },
      );
      observer.observe(node);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // Gentle breathing & subtle rotation on the 4-point lens-flare star cross
  useEffect(() => {
    for (const a of ambientAnimsRef.current) a.cancel();
    ambientAnimsRef.current = [];

    const flare = headFlareRef.current;
    if (!flare) return;

    if (variant !== "starlight" || !inView || !docVisible || prefersReducedMotion()) {
      flare.style.transform = "";
      flare.style.opacity = "";
      return;
    }

    ambientAnimsRef.current.push(
      animate(flare, {
        scale: [0.9, 1.14, 0.9],
        rotate: [-14, 14, -14],
        opacity: [0.82, 1, 0.82],
        duration: 2800,
        loop: true,
        ease: "inOutSine",
      }),
    );

    return () => {
      for (const a of ambientAnimsRef.current) a.cancel();
      ambientAnimsRef.current = [];
    };
  }, [variant, inView, docVisible]);

  // Spring-interpolated radial arc, unclipped polar focal starlight head, readout count & arrival burst
  useEffect(() => {
    progressAnimRef.current?.cancel();
    progressAnimRef.current = null;
    readoutPopAnimRef.current?.cancel();
    readoutPopAnimRef.current = null;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      if (prefersReducedMotion()) {
        prevRatioRef.current = ratio;
        prevValueRef.current = clamped;
        applyArcRatio(ratio);
        setDisplayValue(clamped);
        return;
      }

      const mountTracker = { p: 0, v: safeMin };
      applyArcRatio(0);
      progressAnimRef.current = animate(mountTracker, {
        p: ratio,
        v: clamped,
        ease: spring({ stiffness: 220, damping: 24, mass: 0.9 }),
        onUpdate: () => {
          applyArcRatio(mountTracker.p);
          setDisplayValue(mountTracker.v);
        },
        onComplete: () => {
          prevRatioRef.current = ratio;
          prevValueRef.current = clamped;
          applyArcRatio(ratio);
          setDisplayValue(clamped);
        },
      });
      return () => {
        progressAnimRef.current?.cancel();
      };
    }

    const startRatio = prevRatioRef.current;
    const startVal = prevValueRef.current;
    prevRatioRef.current = ratio;
    prevValueRef.current = clamped;

    if (prefersReducedMotion()) {
      applyArcRatio(ratio);
      setDisplayValue(clamped);
      return;
    }

    const significantDelta = Math.abs(ratio - startRatio) >= 0.03;
    const tracker = { p: startRatio, v: startVal };
    progressAnimRef.current = animate(tracker, {
      p: ratio,
      v: clamped,
      ease: spring({ stiffness: 250, damping: 24, mass: 0.86 }),
      onUpdate: () => {
        applyArcRatio(tracker.p);
        setDisplayValue(tracker.v);
      },
      onComplete: () => {
        applyArcRatio(ratio);
        setDisplayValue(clamped);
        if (significantDelta && variant === "starlight" && ratio > 0.02) {
          triggerArrivalBurst();
        }
        const readout = readoutRef.current;
        if (readout && significantDelta) {
          readoutPopAnimRef.current = animate(readout, {
            scale: [1, 1.07, 1],
            duration: 280,
            ease: "out(3)",
            onComplete: () => {
              readout.style.transform = "";
            },
          });
        }
      },
    });

    return () => {
      progressAnimRef.current?.cancel();
      readoutPopAnimRef.current?.cancel();
    };
  }, [ratio, clamped, safeMin, variant, applyArcRatio, triggerArrivalBurst]);

  // Gentle hover scale bloom on dial
  useEffect(() => {
    const dial = dialRef.current;
    if (!dial) return;

    hoverAnimRef.current?.cancel();
    hoverAnimRef.current = null;

    if (prefersReducedMotion()) {
      dial.style.transform = "";
      return;
    }

    if (hovered) {
      hoverAnimRef.current = animate(dial, {
        scale: 1.035,
        ease: spring({ stiffness: 420, damping: 24, mass: 0.78 }),
      });
    } else {
      hoverAnimRef.current = animate(dial, {
        scale: 1,
        ease: spring({ stiffness: 380, damping: 26, mass: 0.82 }),
        onComplete: () => {
          dial.style.transform = "";
        },
      });
    }

    return () => {
      hoverAnimRef.current?.cancel();
    };
  }, [hovered]);

  useEffect(() => {
    return () => {
      progressAnimRef.current?.cancel();
      readoutPopAnimRef.current?.cancel();
      hoverAnimRef.current?.cancel();
      for (const a of burstAnimsRef.current) a.cancel();
      for (const a of ambientAnimsRef.current) a.cancel();
    };
  }, []);

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") setHovered(true);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    setHovered(false);
  };

  const initialTip = tipPercentCoords(ratio);
  const initialOffset = (CIRCUMFERENCE * (1 - ratio)).toFixed(2);
  const gaugeState = ratio <= 0 ? "empty" : ratio >= 1 ? "complete" : "active";
  const formattedValue = formatReadout(displayValue);
  const ariaValueText = `${formatReadout(clamped)}${unit}${label ? ` ${label}` : ""}`;

  return (
    <div
      ref={assignRef}
      className={cn("thesa-ring-gauge", className)}
      role="progressbar"
      aria-valuenow={Math.round(clamped * 10) / 10}
      aria-valuemin={safeMin}
      aria-valuemax={safeMax}
      aria-valuetext={ariaValueText}
      aria-labelledby={label ? labelId : undefined}
      aria-label={label ? undefined : "Progress gauge"}
      data-tone={tone}
      data-size={size}
      data-variant={variant}
      data-state={gaugeState}
      data-hovered={hovered ? "true" : "false"}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-ring-gauge__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div ref={dialRef} className="thesa-ring-gauge__dial">
        <svg
          className="thesa-ring-gauge__svg"
          viewBox="0 0 120 120"
          fill="none"
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" className="thesa-ring-gauge__stop-start" />
              <stop offset="55%" className="thesa-ring-gauge__stop-mid" />
              <stop offset="100%" className="thesa-ring-gauge__stop-end" />
            </linearGradient>
          </defs>

          <circle
            className="thesa-ring-gauge__track"
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            strokeWidth="9"
          />

          {variant === "starlight" ? (
            <circle
              ref={glowArcRef}
              className="thesa-ring-gauge__glow-arc"
              cx={CENTER}
              cy={CENTER}
              r={RADIUS}
              stroke={`url(#${gradId})`}
              strokeWidth="13"
              strokeLinecap="round"
              strokeDasharray={CIRCUMFERENCE.toFixed(2)}
              strokeDashoffset={initialOffset}
              transform={`rotate(-90 ${CENTER} ${CENTER})`}
              style={{ opacity: ratio > 0.002 ? 0.52 : 0 }}
            />
          ) : null}

          <circle
            ref={arcRef}
            className="thesa-ring-gauge__arc"
            cx={CENTER}
            cy={CENTER}
            r={RADIUS}
            stroke={variant === "starlight" ? `url(#${gradId})` : "var(--ring-gauge-stroke)"}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE.toFixed(2)}
            strokeDashoffset={initialOffset}
            transform={`rotate(-90 ${CENTER} ${CENTER})`}
            style={{ opacity: ratio > 0.002 ? 1 : 0 }}
          />
        </svg>

        {/* Unclipped focal starlight head & arrival burst stage locked mathematically to polar arc tip */}
        <span className="thesa-ring-gauge__tip-stage" aria-hidden="true">
          <span
            ref={tipAnchorRef}
            className="thesa-ring-gauge__tip-anchor"
            style={{
              left: initialTip.leftPct,
              top: initialTip.topPct,
              opacity: ratio > 0.002 ? 1 : 0,
            }}
          >
            <span ref={tipAuraRef} className="thesa-ring-gauge__tip-aura" />
            <span ref={headCoreRef} className="thesa-ring-gauge__head-core" />
            {variant === "starlight" ? (
              <>
                <svg
                  ref={headFlareRef}
                  className="thesa-ring-gauge__head-flare"
                  viewBox="0 0 16 16"
                  fill="none"
                >
                  <path
                    d="M8 0.5L9.35 6.65L15.5 8L9.35 9.35L8 15.5L6.65 9.35L0.5 8L6.65 6.65Z"
                    fill="currentColor"
                  />
                </svg>
                <span ref={burstRingRef} className="thesa-ring-gauge__burst-ring" />
                <span ref={burstSparksRef} className="thesa-ring-gauge__burst-sparks">
                  {BURST_VECTORS.map((_, idx) => (
                    <svg
                      key={idx}
                      className="thesa-ring-gauge__burst-spark"
                      width="7"
                      height="7"
                      viewBox="0 0 12 12"
                      fill="none"
                    >
                      <path
                        d="M6 0.5L7.3 4.7L11.5 6L7.3 7.3L6 11.5L4.7 7.3L0.5 6L4.7 4.7Z"
                        fill="currentColor"
                      />
                    </svg>
                  ))}
                </span>
              </>
            ) : null}
          </span>
        </span>

        <div ref={readoutRef} className="thesa-ring-gauge__center">
          <span className="thesa-ring-gauge__value">
            {formattedValue}
            {unit ? <span className="thesa-ring-gauge__unit">{unit}</span> : null}
          </span>
          {label && size !== "sm" ? (
            <span id={labelId} className="thesa-ring-gauge__label">
              {label}
            </span>
          ) : null}
        </div>
      </div>

      {label && size === "sm" ? (
        <span id={labelId} className="thesa-ring-gauge__caption">
          {label}
        </span>
      ) : null}
    </div>
  );
}

export default RingGauge;
