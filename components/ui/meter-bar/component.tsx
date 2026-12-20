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
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type MeterBarTone = "neutral" | "success" | "warning" | "destructive";
export type MeterBarSize = "sm" | "md" | "lg";
export type MeterBarVariant = "solid" | "shimmer" | "prism" | "starlight";

export interface MeterBarProps extends HTMLAttributes<HTMLDivElement> {
  value: number;
  min?: number;
  max?: number;
  label?: string;
  unit?: string;
  showTicks?: boolean;
  tone?: MeterBarTone;
  size?: MeterBarSize;
  variant?: MeterBarVariant;
  /** Percentage checkpoints (0-100) that trigger a kinetic burst when crossed */
  milestones?: number[];
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const DEFAULT_MILESTONES = [25, 50, 75, 100] as const;

interface StarParticle {
  id: string;
  x: number;
  y: number;
  size: number;
  kind: "star" | "dot";
  opacity: number;
}

const STAR_LAYER_NEAR: readonly StarParticle[] = [
  { id: "n1", x: 5, y: 32, size: 7, kind: "star", opacity: 0.96 },
  { id: "n2", x: 14, y: 68, size: 2.5, kind: "dot", opacity: 0.82 },
  { id: "n3", x: 25, y: 26, size: 5.5, kind: "star", opacity: 0.9 },
  { id: "n4", x: 35, y: 72, size: 3, kind: "dot", opacity: 0.88 },
  { id: "n5", x: 46, y: 40, size: 7.5, kind: "star", opacity: 0.98 },
  { id: "n6", x: 57, y: 24, size: 2.5, kind: "dot", opacity: 0.78 },
  { id: "n7", x: 67, y: 66, size: 6, kind: "star", opacity: 0.92 },
  { id: "n8", x: 78, y: 30, size: 3, kind: "dot", opacity: 0.85 },
  { id: "n9", x: 89, y: 58, size: 6.5, kind: "star", opacity: 0.94 },
];

const STAR_LAYER_FAR: readonly StarParticle[] = [
  { id: "f1", x: 8, y: 58, size: 2, kind: "dot", opacity: 0.56 },
  { id: "f2", x: 19, y: 22, size: 2.5, kind: "dot", opacity: 0.64 },
  { id: "f3", x: 31, y: 54, size: 4.5, kind: "star", opacity: 0.66 },
  { id: "f4", x: 42, y: 76, size: 2, kind: "dot", opacity: 0.52 },
  { id: "f5", x: 53, y: 28, size: 2.5, kind: "dot", opacity: 0.62 },
  { id: "f6", x: 63, y: 60, size: 4.5, kind: "star", opacity: 0.68 },
  { id: "f7", x: 74, y: 22, size: 2, kind: "dot", opacity: 0.58 },
  { id: "f8", x: 85, y: 72, size: 2.5, kind: "dot", opacity: 0.6 },
  { id: "f9", x: 96, y: 44, size: 2, kind: "dot", opacity: 0.54 },
];

interface JetSpark {
  id: string;
  kind: "star" | "dot";
  size: number;
  startY: number;
  travelX: number;
  driftY: number;
  duration: number;
  delay: number;
}

/** Organic stardust & micro-stars continuously peeling right-to-left off the leading right focal core */
const HEAD_JET_SPARKS: readonly JetSpark[] = [
  { id: "j1", kind: "star", size: 7.5, startY: -1, travelX: -62, driftY: -4.2, duration: 960, delay: 0 },
  { id: "j2", kind: "dot", size: 2.5, startY: 1, travelX: -94, driftY: 3.4, duration: 1220, delay: 140 },
  { id: "j3", kind: "star", size: 5.5, startY: 2, travelX: -52, driftY: 3.6, duration: 880, delay: 290 },
  { id: "j4", kind: "dot", size: 3, startY: -1.5, travelX: -116, driftY: -2.8, duration: 1380, delay: 430 },
  { id: "j5", kind: "star", size: 6.5, startY: 0, travelX: -78, driftY: -1.2, duration: 1080, delay: 580 },
  { id: "j6", kind: "dot", size: 2, startY: 1.5, travelX: -134, driftY: 2.2, duration: 1500, delay: 720 },
  { id: "j7", kind: "star", size: 5, startY: -2, travelX: -46, driftY: -3.4, duration: 840, delay: 870 },
  { id: "j8", kind: "dot", size: 2.5, startY: 0.5, travelX: -102, driftY: -1.8, duration: 1280, delay: 1020 },
];

const BURST_VECTORS: ReadonlyArray<readonly [number, number]> = [
  [-18, -11],
  [-24, -4],
  [-22, 6],
  [-15, 11],
  [-6, -13],
  [-5, 13],
];

function formatNumber(n: number): string {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (!target) return;
  if (typeof target === "function") {
    target(node);
  } else {
    target.current = node;
  }
}

export function MeterBar({
  value,
  min = 0,
  max = 100,
  label,
  unit = "%",
  showTicks = true,
  tone = "neutral",
  size = "md",
  variant = "solid",
  milestones,
  effect,
  className,
  onPointerEnter,
  onPointerLeave,
  ref,
  ...rest
}: MeterBarProps) {
  const safeMin = Number.isFinite(min) ? min : 0;
  const safeMax = Number.isFinite(max) && max > safeMin ? max : safeMin + 100;
  const clamped = Math.min(safeMax, Math.max(safeMin, Number.isFinite(value) ? value : safeMin));
  const ratio = (clamped - safeMin) / (safeMax - safeMin);

  const normalizedMilestones = (milestones && milestones.length > 0 ? milestones : [...DEFAULT_MILESTONES])
    .map((m) => Math.min(100, Math.max(0, m)) / 100)
    .sort((a, b) => a - b);

  const calibrationPoints = [0, ...normalizedMilestones.filter((p) => p > 0 && p < 1), 1];

  const labelId = useId();
  const [hovered, setHovered] = useState(false);
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const clipRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const tipRailRef = useRef<HTMLSpanElement | null>(null);
  const gradientTrackRef = useRef<HTMLSpanElement | null>(null);
  const shineRef = useRef<HTMLSpanElement | null>(null);
  const starNearRef = useRef<HTMLSpanElement | null>(null);
  const starFarRef = useRef<HTMLSpanElement | null>(null);
  const headJetRef = useRef<HTMLSpanElement | null>(null);
  const wakeRef = useRef<HTMLSpanElement | null>(null);
  const headCoreRef = useRef<HTMLSpanElement | null>(null);
  const headFlareRef = useRef<SVGSVGElement | null>(null);
  const tipAuraRef = useRef<HTMLSpanElement | null>(null);
  const burstRingRef = useRef<HTMLSpanElement | null>(null);
  const burstSparksRef = useRef<HTMLSpanElement | null>(null);
  const readoutRef = useRef<HTMLSpanElement | null>(null);
  const dotRefs = useRef<Map<number, HTMLSpanElement>>(new Map());

  const prevRatioRef = useRef<number | null>(null);
  const fillAnimRef = useRef<JSAnimation | null>(null);
  const readoutAnimRef = useRef<JSAnimation | null>(null);
  const trackHoverAnimRef = useRef<JSAnimation | null>(null);
  const motionSurgeRefs = useRef<JSAnimation[]>([]);
  const burstAnimRefs = useRef<JSAnimation[]>([]);
  const loopAnimRefs = useRef<JSAnimation[]>([]);
  const dotAnimRefs = useRef<JSAnimation[]>([]);

  const isThreshold = ratio >= 0.8 || tone === "warning" || tone === "destructive";
  const meterState =
    ratio <= 0 ? "empty" : ratio >= 1 ? "full" : isThreshold ? "threshold" : "nominal";

  const formattedValue = `${formatNumber(clamped)}${unit}`;

  const applyFillPosition = useCallback((p: number) => {
    const safeP = Math.min(1, Math.max(0, p));
    const offsetPct = (safeP - 1) * 100;
    if (clipRef.current) {
      clipRef.current.style.transform = `translate3d(${offsetPct}%, 0, 0)`;
    }
    if (innerRef.current) {
      innerRef.current.style.transform = `translate3d(${-offsetPct}%, 0, 0)`;
    }
    // Unclipped tip rail is mathematically locked sub-pixel-for-sub-pixel to the leading right edge
    if (tipRailRef.current) {
      tipRailRef.current.style.transform = `translate3d(${offsetPct}%, 0, 0)`;
    }
  }, []);

  const triggerTipBurst = useCallback((intensity: "milestone" | "arrival") => {
    if (prefersReducedMotion()) return;
    const ring = burstRingRef.current;
    const sparksWrap = burstSparksRef.current;
    const aura = tipAuraRef.current;
    const core = headCoreRef.current;
    const flare = headFlareRef.current;

    for (const a of burstAnimRefs.current) a.cancel();
    burstAnimRefs.current = [];

    if (core) {
      burstAnimRefs.current.push(
        animate(core, {
          scale: intensity === "arrival" ? [1, 1.55, 1] : [1, 1.32, 1],
          duration: intensity === "arrival" ? 360 : 250,
          ease: "out(3)",
        }),
      );
    }

    if (flare) {
      burstAnimRefs.current.push(
        animate(flare, {
          scale: intensity === "arrival" ? [1, 1.62, 1] : [1, 1.38, 1],
          duration: intensity === "arrival" ? 380 : 260,
          ease: "out(3)",
        }),
      );
    }

    if (aura) {
      burstAnimRefs.current.push(
        animate(aura, {
          scale: intensity === "arrival" ? [1, 1.9, 1] : [1, 1.5, 1],
          opacity: intensity === "arrival" ? [0.85, 1, 0.76] : [0.75, 1, 0.72],
          duration: intensity === "arrival" ? 400 : 270,
          ease: "out(3)",
        }),
      );
    }

    if (ring) {
      burstAnimRefs.current.push(
        animate(ring, {
          scale: [0.3, intensity === "arrival" ? 2.55 : 1.85],
          opacity: [0.95, 0],
          duration: intensity === "arrival" ? 480 : 340,
          ease: "out(3)",
        }),
      );
    }

    if (sparksWrap) {
      const sparks = sparksWrap.querySelectorAll(".thesa-meter-bar__burst-spark");
      if (sparks.length > 0) {
        const scaleFactor = intensity === "arrival" ? 1.25 : 0.85;
        sparks.forEach((sparkEl, idx) => {
          const vec = BURST_VECTORS[idx] ?? [-16, 0];
          burstAnimRefs.current.push(
            animate(sparkEl, {
              translateX: [0, vec[0] * scaleFactor],
              translateY: [0, vec[1] * scaleFactor],
              scale: [0.35, 1.25, 0],
              rotate: [0, idx % 2 === 0 ? -150 : 150],
              opacity: [1, 1, 0],
              duration: intensity === "arrival" ? 500 : 350,
              ease: "out(3)",
            }),
          );
        });
      }
    }
  }, []);

  const triggerDotPop = useCallback((pointIndex: number) => {
    if (prefersReducedMotion()) return;
    const dot = dotRefs.current.get(pointIndex);
    if (!dot) return;
    const anim = animate(dot, {
      scale: [1, 2.4, 1],
      duration: 380,
      ease: "out(3)",
    });
    dotAnimRefs.current.push(anim);
  }, []);

  // Track viewport visibility & tab visibility to pause loops when offscreen/hidden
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
        { threshold: 0.05 },
      );
      observer.observe(node);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // Spring-damped fill glide, velocity-reactive starhead surge, milestone pulses & unclipped arrival burst
  useEffect(() => {
    fillAnimRef.current?.cancel();
    fillAnimRef.current = null;
    readoutAnimRef.current?.cancel();
    readoutAnimRef.current = null;
    for (const a of motionSurgeRefs.current) a.cancel();
    motionSurgeRefs.current = [];

    const hadPrev = prevRatioRef.current !== null;
    const fromRatio = prevRatioRef.current ?? 0;
    prevRatioRef.current = ratio;

    if (prefersReducedMotion()) {
      applyFillPosition(ratio);
      if (readoutRef.current) {
        readoutRef.current.style.transform = "";
      }
      return;
    }

    const crossedSet = new Set<number>();
    const movingUp = ratio > fromRatio;
    const movedSignificantly = Math.abs(ratio - fromRatio) >= 0.015;
    const state = { p: fromRatio };

    // Velocity-reactive starhead stretch & luminous wake surge while advancing
    if (hadPrev && movedSignificantly && variant !== "solid") {
      if (headCoreRef.current) {
        motionSurgeRefs.current.push(
          animate(headCoreRef.current, {
            scaleX: [1, movingUp ? 1.55 : 1.25, 1],
            scaleY: [1, movingUp ? 0.84 : 0.92, 1],
            duration: 380,
            ease: "out(3)",
          }),
        );
      }
      if (wakeRef.current) {
        motionSurgeRefs.current.push(
          animate(wakeRef.current, {
            opacity: [0.85, 1, 0.85],
            scaleX: [1, movingUp ? 1.28 : 0.9, 1],
            duration: 420,
            ease: "out(3)",
          }),
        );
      }
    }

    fillAnimRef.current = animate(state, {
      p: ratio,
      ease: spring({ stiffness: 230, damping: 24, mass: 0.95 }),
      onUpdate: () => {
        applyFillPosition(state.p);

        if (!hadPrev || !movedSignificantly) return;
        for (let i = 0; i < calibrationPoints.length; i += 1) {
          const cp = calibrationPoints[i];
          if (cp === undefined || cp === 0 || crossedSet.has(i)) continue;
          const crossedUp = movingUp && fromRatio < cp && state.p >= cp;
          const crossedDown = !movingUp && fromRatio > cp && state.p <= cp;
          if (crossedUp || crossedDown) {
            crossedSet.add(i);
            triggerDotPop(i);
            if (variant !== "solid") {
              triggerTipBurst("milestone");
            }
          }
        }
      },
      onComplete: () => {
        applyFillPosition(ratio);
        if (hadPrev && movedSignificantly && ratio > 0 && variant !== "solid") {
          triggerTipBurst("arrival");
        }
      },
    });

    const readout = readoutRef.current;
    if (readout && hadPrev) {
      readoutAnimRef.current = animate(readout, {
        scale: [0.92, 1.09, 1],
        duration: 300,
        ease: "out(3)",
        onComplete: () => {
          readout.style.transform = "";
        },
      });
    }

    return () => {
      fillAnimRef.current?.cancel();
      readoutAnimRef.current?.cancel();
      for (const a of motionSurgeRefs.current) a.cancel();
      motionSurgeRefs.current = [];
    };
  }, [ratio, variant, applyFillPosition, triggerDotPop, triggerTipBurst]);

  // Continuous horizontal shine, gradient flow, and organic right-to-left starlight wake emitted from the right focal core
  useEffect(() => {
    for (const anim of loopAnimRefs.current) anim.cancel();
    loopAnimRefs.current = [];

    const shouldLoop =
      variant !== "solid" && ratio > 0 && inView && docVisible && !prefersReducedMotion();

    if (!shouldLoop) {
      if (shineRef.current) shineRef.current.style.transform = "translate3d(-130%, 0, 0)";
      if (gradientTrackRef.current) gradientTrackRef.current.style.transform = "translate3d(0%, 0, 0)";
      if (starNearRef.current) starNearRef.current.style.transform = "translate3d(0%, 0, 0)";
      if (starFarRef.current) starFarRef.current.style.transform = "translate3d(0%, 0, 0)";
      if (headFlareRef.current) headFlareRef.current.style.transform = "rotate(0deg) scale(1)";
      return;
    }

    if ((variant === "prism" || variant === "starlight") && gradientTrackRef.current) {
      loopAnimRefs.current.push(
        animate(gradientTrackRef.current, {
          translateX: variant === "starlight" ? ["0%", "-50%"] : ["-50%", "0%"],
          duration: variant === "prism" ? 3200 : 3600,
          ease: "linear",
          loop: true,
        }),
      );
    }

    if (variant === "shimmer" && shineRef.current) {
      loopAnimRefs.current.push(
        animate(shineRef.current, {
          translateX: ["-130%", "230%"],
          duration: 1900,
          delay: 320,
          ease: "inOut(2)",
          loop: true,
        }),
      );
    }

    if (variant === "starlight") {
      // Delicate razor-thin starlight pulse sweeping right -> left from the head without washing out stars
      if (shineRef.current) {
        loopAnimRefs.current.push(
          animate(shineRef.current, {
            translateX: ["220%", "-130%"],
            duration: 2400,
            delay: 400,
            ease: "out(2)",
            loop: true,
          }),
        );
      }

      // Near & far starlight slipstream flowing RIGHT -> LEFT (0% -> -50%) at distinct parallax speeds
      if (starNearRef.current) {
        loopAnimRefs.current.push(
          animate(starNearRef.current, {
            translateX: ["0%", "-50%"],
            duration: 2900,
            ease: "linear",
            loop: true,
          }),
        );

        const starNodes = starNearRef.current.querySelectorAll(".thesa-meter-bar__star-glyph");
        if (starNodes.length > 0) {
          loopAnimRefs.current.push(
            animate(starNodes, {
              scale: [0.68, 1.24, 0.68],
              opacity: [0.5, 1, 0.5],
              duration: 1450,
              delay: stagger(130),
              ease: "inOut(2)",
              loop: true,
            }),
          );
        }
      }

      if (starFarRef.current) {
        loopAnimRefs.current.push(
          animate(starFarRef.current, {
            translateX: ["0%", "-50%"],
            duration: 5400,
            ease: "linear",
            loop: true,
          }),
        );
      }

      // 8-particle organic stardust & micro-star jet peeling directly off the right focal dot
      if (headJetRef.current) {
        const jetEls = headJetRef.current.querySelectorAll(".thesa-meter-bar__jet-particle");
        jetEls.forEach((el, idx) => {
          const cfg = HEAD_JET_SPARKS[idx];
          if (!cfg) return;
          loopAnimRefs.current.push(
            animate(el, {
              translateX: [0, cfg.travelX],
              translateY: [cfg.startY, cfg.driftY],
              scale: [0.45, 1.15, 0.72, 0.1],
              rotate: cfg.kind === "star" ? [0, idx % 2 === 0 ? -150 : 120] : 0,
              opacity: [0, 1, 0.76, 0],
              duration: cfg.duration,
              delay: cfg.delay,
              ease: "out(2)",
              loop: true,
            }),
          );
        });
      }

      // Breathing 4-point lens-flare star cross + ambient aura pulse on the unclipped right head dot
      if (headFlareRef.current) {
        loopAnimRefs.current.push(
          animate(headFlareRef.current, {
            rotate: [-12, 12, -12],
            scale: [0.88, 1.16, 0.88],
            opacity: [0.82, 1, 0.82],
            duration: 2400,
            ease: "inOut(2)",
            loop: true,
          }),
        );
      }

      if (tipAuraRef.current) {
        loopAnimRefs.current.push(
          animate(tipAuraRef.current, {
            scale: [0.9, 1.18, 0.9],
            opacity: [0.68, 0.94, 0.68],
            duration: 2000,
            ease: "inOut(2)",
            loop: true,
          }),
        );
      }
    }

    return () => {
      for (const anim of loopAnimRefs.current) anim.cancel();
      loopAnimRefs.current = [];
    };
  }, [variant, ratio, inView, docVisible]);

  // Gentle hover lift on track + readout pill pop
  useEffect(() => {
    const track = trackRef.current;
    const readout = readoutRef.current;
    if (prefersReducedMotion()) {
      if (track) track.style.transform = "";
      if (readout) readout.style.transform = "";
      return;
    }

    if (track) {
      trackHoverAnimRef.current?.cancel();
      trackHoverAnimRef.current = animate(track, {
        translateY: hovered ? -1 : 0,
        scale: hovered ? 1.008 : 1,
        duration: 180,
        ease: "out(3)",
        onComplete: () => {
          if (!hovered) {
            track.style.transform = "";
          }
        },
      });
    }

    if (readout) {
      readoutAnimRef.current?.cancel();
      readoutAnimRef.current = animate(readout, {
        scale: hovered ? 1.06 : 1,
        translateY: hovered ? -1 : 0,
        ease: spring({ stiffness: 460, damping: 24, mass: 0.7 }),
        onComplete: () => {
          if (!hovered) {
            readout.style.transform = "";
          }
        },
      });
    }

    return () => {
      trackHoverAnimRef.current?.cancel();
    };
  }, [hovered]);

  useEffect(() => {
    return () => {
      fillAnimRef.current?.cancel();
      readoutAnimRef.current?.cancel();
      trackHoverAnimRef.current?.cancel();
      for (const a of motionSurgeRefs.current) a.cancel();
      for (const a of burstAnimRefs.current) a.cancel();
      for (const a of loopAnimRefs.current) a.cancel();
      for (const a of dotAnimRefs.current) a.cancel();
    };
  }, []);

  const renderParticleTile = (particles: readonly StarParticle[], prefix: string) =>
    particles.map((pt) =>
      pt.kind === "star" ? (
        <svg
          key={`${prefix}-${pt.id}`}
          className="thesa-meter-bar__star-glyph"
          viewBox="0 0 12 12"
          width={pt.size}
          height={pt.size}
          style={{
            left: `${pt.x}%`,
            top: `${pt.y}%`,
            opacity: pt.opacity,
          }}
          aria-hidden="true"
        >
          <path
            d="M6 0.4 L7.1 4.9 L11.6 6 L7.1 7.1 L6 11.6 L4.9 7.1 L0.4 6 L4.9 4.9 Z"
            fill="currentColor"
          />
        </svg>
      ) : (
        <span
          key={`${prefix}-${pt.id}`}
          className="thesa-meter-bar__star-dot"
          style={{
            left: `${pt.x}%`,
            top: `${pt.y}%`,
            width: `${pt.size}px`,
            height: `${pt.size}px`,
            opacity: pt.opacity,
          }}
          aria-hidden="true"
        />
      ),
    );

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      className={cn("thesa-meter-bar", className)}
      data-tone={tone}
      data-size={size}
      data-variant={variant}
      data-state={meterState}
      data-hovered={hovered ? "true" : "false"}
      data-ticks={showTicks ? "true" : "false"}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        setHovered(false);
      }}
      {...rest}
    >
      {effect ? (
        <span className="thesa-meter-bar__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <meter
        className="thesa-meter-bar__native"
        min={safeMin}
        max={safeMax}
        value={clamped}
        aria-labelledby={label ? labelId : undefined}
        aria-label={!label ? "Meter reading" : undefined}
        aria-valuetext={formattedValue}
      >
        {formattedValue}
      </meter>

      <div className="thesa-meter-bar__inner">
        <div className="thesa-meter-bar__header">
          {label ? (
            <span id={labelId} className="thesa-meter-bar__label">
              {label}
            </span>
          ) : (
            <span className="thesa-meter-bar__label thesa-meter-bar__label--placeholder">
              Level
            </span>
          )}
          <span ref={readoutRef} className="thesa-meter-bar__readout" aria-hidden="true">
            {formattedValue}
          </span>
        </div>

        <div ref={trackRef} className="thesa-meter-bar__track" aria-hidden="true">
          {/* Layer 1: Clipped interior fill, gradient, starfield, luminous filament wake & stardust jet */}
          <span className="thesa-meter-bar__groove">
            <span ref={clipRef} className="thesa-meter-bar__fill-clip">
              <span ref={innerRef} className="thesa-meter-bar__fill-inner">
                <span className="thesa-meter-bar__fill-base" />

                {variant === "prism" || variant === "starlight" ? (
                  <span ref={gradientTrackRef} className="thesa-meter-bar__gradient-flow" />
                ) : null}

                {variant === "starlight" ? (
                  <span className="thesa-meter-bar__star-field">
                    <span ref={starFarRef} className="thesa-meter-bar__star-stream">
                      <span className="thesa-meter-bar__star-tile">
                        {renderParticleTile(STAR_LAYER_FAR, "far-a")}
                      </span>
                      <span className="thesa-meter-bar__star-tile">
                        {renderParticleTile(STAR_LAYER_FAR, "far-b")}
                      </span>
                    </span>
                    <span ref={starNearRef} className="thesa-meter-bar__star-stream">
                      <span className="thesa-meter-bar__star-tile">
                        {renderParticleTile(STAR_LAYER_NEAR, "near-a")}
                      </span>
                      <span className="thesa-meter-bar__star-tile">
                        {renderParticleTile(STAR_LAYER_NEAR, "near-b")}
                      </span>
                    </span>
                  </span>
                ) : null}

                {variant === "shimmer" || variant === "starlight" ? (
                  <span ref={shineRef} className="thesa-meter-bar__shine" />
                ) : null}
              </span>

              {/* Tapered luminous comet filament & soft wake plume concentrated behind right head */}
              {variant === "starlight" && ratio > 0 ? (
                <span ref={wakeRef} className="thesa-meter-bar__wake">
                  <span className="thesa-meter-bar__wake-filament" />
                </span>
              ) : null}

              {/* Continuous 8-particle stardust jet peeling directly right-to-left inside the fill */}
              {variant === "starlight" && ratio > 0 ? (
                <span className="thesa-meter-bar__jet-origin">
                  <span ref={headJetRef} className="thesa-meter-bar__head-jet">
                    {HEAD_JET_SPARKS.map((sp) =>
                      sp.kind === "star" ? (
                        <svg
                          key={sp.id}
                          className="thesa-meter-bar__jet-particle"
                          viewBox="0 0 12 12"
                          width={sp.size}
                          height={sp.size}
                        >
                          <path
                            d="M6 0.4 L7.1 4.9 L11.6 6 L7.1 7.1 L6 11.6 L4.9 7.1 L0.4 6 L4.9 4.9 Z"
                            fill="currentColor"
                          />
                        </svg>
                      ) : (
                        <span
                          key={sp.id}
                          className="thesa-meter-bar__jet-particle thesa-meter-bar__jet-particle--dot"
                          style={{ width: `${sp.size}px`, height: `${sp.size}px` }}
                        />
                      ),
                    )}
                  </span>
                </span>
              ) : null}
            </span>
          </span>

          {/* Layer 2: UNCLIPPED tip rail synchronized pixel-for-pixel with fill edge so lens-flare, aura & bursts shine freely */}
          {variant !== "solid" && ratio > 0 ? (
            <span className="thesa-meter-bar__tip-stage">
              <span ref={tipRailRef} className="thesa-meter-bar__tip-rail">
                <span className="thesa-meter-bar__tip-anchor">
                  <span ref={tipAuraRef} className="thesa-meter-bar__tip-aura" />

                  {variant === "starlight" ? (
                    <>
                      <span ref={headCoreRef} className="thesa-meter-bar__head-core" />
                      <svg
                        ref={headFlareRef}
                        className="thesa-meter-bar__head-flare"
                        viewBox="0 0 24 24"
                        width="20"
                        height="20"
                      >
                        <path
                          d="M12 0.8 L13.4 10.6 L23.2 12 L13.4 13.4 L12 23.2 L10.6 13.4 L0.8 12 L10.6 10.6 Z"
                          fill="currentColor"
                        />
                      </svg>
                    </>
                  ) : null}

                  <span ref={burstRingRef} className="thesa-meter-bar__burst-ring" />
                  <span ref={burstSparksRef} className="thesa-meter-bar__burst-sparks">
                    {BURST_VECTORS.map((_, idx) => (
                      <svg
                        key={idx}
                        className="thesa-meter-bar__burst-spark"
                        viewBox="0 0 12 12"
                        width={idx % 2 === 0 ? 7.5 : 5.5}
                        height={idx % 2 === 0 ? 7.5 : 5.5}
                      >
                        <path
                          d="M6 0.4 L7.1 4.9 L11.6 6 L7.1 7.1 L6 11.6 L4.9 7.1 L0.4 6 L4.9 4.9 Z"
                          fill="currentColor"
                        />
                      </svg>
                    ))}
                  </span>
                </span>
              </span>
            </span>
          ) : null}
        </div>

        {showTicks ? (
          <div className="thesa-meter-bar__calibration" aria-hidden="true">
            <div className="thesa-meter-bar__dots">
              {calibrationPoints.map((point, idx) => (
                <span
                  key={`${point}-${idx}`}
                  ref={(node) => {
                    if (node) {
                      dotRefs.current.set(idx, node);
                    } else {
                      dotRefs.current.delete(idx);
                    }
                  }}
                  className="thesa-meter-bar__dot"
                  data-passed={ratio >= point && ratio > 0 ? "true" : "false"}
                />
              ))}
            </div>
            <div className="thesa-meter-bar__scale-labels">
              <span>{formatNumber(safeMin)}</span>
              <span>{formatNumber((safeMin + safeMax) / 2)}</span>
              <span>{formatNumber(safeMax)}</span>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default MeterBar;
