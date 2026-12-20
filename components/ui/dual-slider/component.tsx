"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function getPrecision(step: number): number {
  if (!Number.isFinite(step) || step <= 0) return 0;
  const text = String(step).toLowerCase();
  if (text.includes("e-")) {
    const exp = Number(text.split("e-")[1]);
    return Number.isFinite(exp) ? exp : 0;
  }
  const parts = text.split(".");
  return parts[1] ? parts[1].length : 0;
}

function snapValue(raw: number, min: number, max: number, step: number, precision: number): number {
  const clamped = clamp(raw, min, max);
  const steps = Math.round((clamped - min) / step);
  const snapped = clamp(min + steps * step, min, max);
  return Number(snapped.toFixed(precision));
}

function normalizeRange(
  input: [number, number],
  min: number,
  max: number,
  step: number,
  minGap: number,
  precision: number
): [number, number] {
  const rawLow = snapValue(Math.min(input[0], input[1]), min, max, step, precision);
  const rawHigh = snapValue(Math.max(input[0], input[1]), min, max, step, precision);
  if (rawHigh - rawLow >= minGap) {
    return [rawLow, rawHigh];
  }
  const pushedHigh = snapValue(rawLow + minGap, min, max, step, precision);
  if (pushedHigh <= max && pushedHigh - rawLow >= minGap) {
    return [rawLow, pushedHigh];
  }
  const pulledLow = snapValue(rawHigh - minGap, min, max, step, precision);
  return [Math.max(min, pulledLow), rawHigh];
}

export type DualSliderVariant = "shimmer" | "prism" | "solid";

export interface DualSliderProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  value?: [number, number];
  defaultValue?: [number, number];
  onValueChange?: (range: [number, number]) => void;
  min?: number;
  max?: number;
  step?: number;
  minGap?: number;
  label?: string;
  unit?: string;
  variant?: DualSliderVariant;
  disabled?: boolean;
  name?: string;
  effect?: ReactNode;
}

type ThumbId = "low" | "high";

export function DualSlider({
  ref,
  value,
  defaultValue,
  onValueChange,
  min = 0,
  max = 100,
  step = 1,
  minGap = 0,
  label,
  unit = "",
  variant = "shimmer",
  disabled = false,
  name,
  effect,
  className,
  id,
  ...rest
}: DualSliderProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;

  const safeMax = max > min ? max : min + 1;
  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const precision = getPrecision(safeStep);
  const safeGap = clamp(Number.isFinite(minGap) && minGap >= 0 ? minGap : 0, 0, safeMax - min);

  const fallbackDefault: [number, number] = defaultValue ?? [
    min + (safeMax - min) * 0.2,
    min + (safeMax - min) * 0.8,
  ];
  const initialRange = normalizeRange(fallbackDefault, min, safeMax, safeStep, safeGap, precision);
  const isControlled = value !== undefined;

  const [internalRange, setInternalRange] = useState<[number, number]>(initialRange);
  const [draggingThumb, setDraggingThumb] = useState<ThumbId | null>(null);
  const [hoveredThumb, setHoveredThumb] = useState<ThumbId | null>(null);
  const [focusedThumb, setFocusedThumb] = useState<ThumbId | null>(null);
  const [activeHoverRail, setActiveHoverRail] = useState<boolean>(false);
  const [flashTips, setFlashTips] = useState<boolean>(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);
  const [railWidth, setRailWidth] = useState<number>(0);
  const [inView, setInView] = useState<boolean>(true);
  const [docVisible, setDocVisible] = useState<boolean>(true);

  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const currentRange = normalizeRange(
    isControlled ? value : internalRange,
    min,
    safeMax,
    safeStep,
    safeGap,
    precision
  );
  const [lowVal, highVal] = currentRange;
  const span = safeMax - min;
  const lowRatio = (lowVal - min) / span;
  const highRatio = (highVal - min) / span;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const leftClipRef = useRef<HTMLSpanElement | null>(null);
  const rightClipRef = useRef<HTMLSpanElement | null>(null);
  const fillInnerRef = useRef<HTMLSpanElement | null>(null);
  const gradientTrackRef = useRef<HTMLSpanElement | null>(null);
  const shineRef = useRef<HTMLSpanElement | null>(null);

  const lowPosRef = useRef<HTMLButtonElement | null>(null);
  const highPosRef = useRef<HTMLButtonElement | null>(null);
  const lowThumbRef = useRef<HTMLSpanElement | null>(null);
  const highThumbRef = useRef<HTMLSpanElement | null>(null);
  const lowHaloRef = useRef<HTMLSpanElement | null>(null);
  const highHaloRef = useRef<HTMLSpanElement | null>(null);
  const lowRingRef = useRef<HTMLSpanElement | null>(null);
  const highRingRef = useRef<HTMLSpanElement | null>(null);

  const lowTipPosRef = useRef<HTMLSpanElement | null>(null);
  const highTipPosRef = useRef<HTMLSpanElement | null>(null);
  const lowTipRef = useRef<HTMLSpanElement | null>(null);
  const highTipRef = useRef<HTMLSpanElement | null>(null);
  const lowTiltRef = useRef<HTMLSpanElement | null>(null);
  const highTiltRef = useRef<HTMLSpanElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const posAnimRef = useRef<JSAnimation | null>(null);
  const thumbScaleAnimsRef = useRef<Record<ThumbId, JSAnimation | null>>({ low: null, high: null });
  const thumbHaloAnimsRef = useRef<Record<ThumbId, JSAnimation | null>>({ low: null, high: null });
  const thumbRingAnimsRef = useRef<Record<ThumbId, JSAnimation | null>>({ low: null, high: null });
  const tipVisAnimsRef = useRef<Record<ThumbId, JSAnimation | null>>({ low: null, high: null });
  const tipTiltAnimsRef = useRef<Record<ThumbId, JSAnimation | null>>({ low: null, high: null });
  const loopAnimRefs = useRef<JSAnimation[]>([]);

  const animatedRatiosRef = useRef<{ low: number; high: number }>({
    low: lowRatio,
    high: highRatio,
  });
  const prevRatiosRef = useRef<{ low: number; high: number }>({
    low: lowRatio,
    high: highRatio,
  });
  const hasMountedPosRef = useRef<boolean>(false);
  const hasMountedTipsRef = useRef<boolean>(false);
  const flashTimerRef = useRef<number | null>(null);
  const draggingThumbRef = useRef<ThumbId | null>(null);

  const formatNum = useCallback(
    (n: number) => {
      const formatted = precision > 0 ? n.toFixed(precision) : String(n);
      return unit ? `${formatted}${unit}` : formatted;
    },
    [precision, unit]
  );

  const lowText = formatNum(lowVal);
  const highText = formatNum(highVal);

  const showLowTip =
    !isDisabled &&
    (draggingThumb === "low" ||
      hoveredThumb === "low" ||
      focusedThumb === "low" ||
      activeHoverRail ||
      flashTips);
  const showHighTip =
    !isDisabled &&
    (draggingThumb === "high" ||
      hoveredThumb === "high" ||
      focusedThumb === "high" ||
      activeHoverRail ||
      flashTips);

  const applyGeometry = useCallback((lRatio: number, hRatio: number, width: number) => {
    const safeL = clamp(lRatio, 0, 1);
    const safeH = clamp(Math.max(safeL, hRatio), 0, 1);
    animatedRatiosRef.current = { low: safeL, high: safeH };

    if (leftClipRef.current) {
      leftClipRef.current.style.transform = `translate3d(${safeL * 100}%, 0, 0)`;
    }
    if (rightClipRef.current) {
      rightClipRef.current.style.transform = `translate3d(${(safeH - safeL - 1) * 100}%, 0, 0)`;
    }
    if (fillInnerRef.current) {
      fillInnerRef.current.style.transform = `translate3d(${(1 - safeH) * 100}%, 0, 0)`;
    }

    const lowX = Math.round(safeL * width);
    const highX = Math.round(safeH * width);

    if (lowPosRef.current) {
      lowPosRef.current.style.transform = `translate3d(${lowX}px, 0, 0)`;
    }
    if (highPosRef.current) {
      highPosRef.current.style.transform = `translate3d(${highX}px, 0, 0)`;
    }

    // Smart tooltip horizontal separation to avoid overlap when thumbs approach each other
    const edgePad = width > 80 ? 28 : 0;
    let tipLowX = clamp(lowX, edgePad, Math.max(edgePad, width - edgePad));
    let tipHighX = clamp(highX, edgePad, Math.max(edgePad, width - edgePad));
    const minTipDist = 54;
    if (width > minTipDist + edgePad * 2 && tipHighX - tipLowX < minTipDist) {
      const mid = (tipLowX + tipHighX) / 2;
      tipLowX = clamp(mid - minTipDist / 2, edgePad, width - edgePad - minTipDist);
      tipHighX = tipLowX + minTipDist;
    }

    if (lowTipPosRef.current) {
      lowTipPosRef.current.style.transform = `translate3d(${Math.round(tipLowX)}px, 0, 0)`;
    }
    if (highTipPosRef.current) {
      highTipPosRef.current.style.transform = `translate3d(${Math.round(tipHighX)}px, 0, 0)`;
    }
  }, []);

  const triggerThumbPulse = useCallback(
    (which: ThumbId) => {
      if (prefersReducedMotion() || isDisabled) return;
      const ring = which === "low" ? lowRingRef.current : highRingRef.current;
      if (!ring) return;
      thumbRingAnimsRef.current[which]?.cancel();
      thumbRingAnimsRef.current[which] = animate(ring, {
        scale: [0.85, 2.05],
        opacity: [0.85, 0],
        duration: 440,
        ease: "out(3)",
      });
    },
    [isDisabled]
  );

  // Measure rail width cleanly via ResizeObserver
  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const updateWidth = () => {
      setRailWidth(rail.getBoundingClientRect().width);
    };
    updateWidth();
    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(updateWidth);
    ro.observe(rail);
    return () => ro.disconnect();
  }, []);

  // Track viewport and document visibility to pause continuous track shimmer/prism loops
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

  // Sync <fieldset disabled> and native <form> reset
  useEffect(() => {
    const input = hiddenInputRef.current;
    if (!input) return;

    const syncDisabled = () => {
      setFieldsetDisabled(input.matches(":disabled"));
    };
    syncDisabled();

    const fieldset = input.closest("fieldset");
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const form = input.form;
    const handleReset = () => {
      if (!isControlled) {
        setInternalRange(initialRange);
      }
      onValueChange?.(initialRange);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [initialRange, isControlled, onValueChange]);

  // Synchronized GPU inverse-clip fill + both thumbs + dual tooltips
  useEffect(() => {
    posAnimRef.current?.cancel();
    posAnimRef.current = null;

    const immediate = !hasMountedPosRef.current || draggingThumb !== null || prefersReducedMotion();

    if (immediate) {
      applyGeometry(lowRatio, highRatio, railWidth);
      if (railWidth > 0) {
        hasMountedPosRef.current = true;
      }
      return;
    }

    const state = {
      low: animatedRatiosRef.current.low,
      high: animatedRatiosRef.current.high,
    };
    posAnimRef.current = animate(state, {
      low: lowRatio,
      high: highRatio,
      ease: spring({ stiffness: 285, damping: 26, mass: 0.9 }),
      onUpdate: () => {
        applyGeometry(state.low, state.high, railWidth);
      },
      onComplete: () => {
        applyGeometry(lowRatio, highRatio, railWidth);
      },
    });

    return () => {
      posAnimRef.current?.cancel();
      posAnimRef.current = null;
    };
  }, [applyGeometry, draggingThumb, highRatio, lowRatio, railWidth]);

  // Continuous shimmer / prism gradient loop strictly between min & max thumbs
  useEffect(() => {
    for (const anim of loopAnimRefs.current) anim.cancel();
    loopAnimRefs.current = [];

    const shouldLoop =
      variant !== "solid" &&
      highRatio > lowRatio &&
      !isDisabled &&
      inView &&
      docVisible &&
      !prefersReducedMotion();

    if (!shouldLoop) {
      if (gradientTrackRef.current) {
        gradientTrackRef.current.style.transform = "translate3d(0%, 0, 0)";
      }
      if (shineRef.current) {
        shineRef.current.style.transform = "translate3d(-130%, 0, 0)";
      }
      return;
    }

    if (variant === "prism" && gradientTrackRef.current) {
      loopAnimRefs.current.push(
        animate(gradientTrackRef.current, {
          translateX: ["-50%", "0%"],
          duration: 3200,
          ease: "linear",
          loop: true,
        })
      );
    }

    if ((variant === "shimmer" || variant === "prism") && shineRef.current) {
      loopAnimRefs.current.push(
        animate(shineRef.current, {
          translateX: ["-130%", "230%"],
          duration: variant === "prism" ? 2400 : 1850,
          delay: 300,
          ease: "inOut(2)",
          loop: true,
        })
      );
    }

    return () => {
      for (const anim of loopAnimRefs.current) anim.cancel();
      loopAnimRefs.current = [];
    };
  }, [docVisible, highRatio, inView, isDisabled, lowRatio, variant]);

  // Velocity inertia tilt & pulse on value change
  useEffect(() => {
    const prev = prevRatiosRef.current;
    prevRatiosRef.current = { low: lowRatio, high: highRatio };

    const dLow = lowRatio - prev.low;
    const dHigh = highRatio - prev.high;
    if (!hasMountedPosRef.current) return;

    if (Math.abs(dLow) > 0.0005 || Math.abs(dHigh) > 0.0005) {
      if (draggingThumb === null) {
        setFlashTips(true);
        if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
        flashTimerRef.current = window.setTimeout(() => {
          setFlashTips(false);
        }, 950);
      }
    }

    if (prefersReducedMotion()) return;

    const tiltThumb = (which: ThumbId, delta: number) => {
      if (Math.abs(delta) < 0.0005) return;
      const el = which === "low" ? lowTiltRef.current : highTiltRef.current;
      if (el) {
        const deg = clamp(-delta * 46, -12, 12);
        tipTiltAnimsRef.current[which]?.cancel();
        tipTiltAnimsRef.current[which] = animate(el, {
          rotate: [deg, 0],
          duration: 380,
          ease: spring({ stiffness: 360, damping: 18 }),
          onComplete: () => {
            el.style.transform = "";
          },
        });
      }
      if (draggingThumb === null && Math.abs(delta) >= 0.03) {
        triggerThumbPulse(which);
      }
    };

    tiltThumb("low", dLow);
    tiltThumb("high", dHigh);
  }, [draggingThumb, highRatio, lowRatio, triggerThumbPulse]);

  // Spring-expanded luminous thumbs + soft concentric halos
  useEffect(() => {
    const reduced = prefersReducedMotion();

    const syncThumbVisual = (which: ThumbId) => {
      const thumbEl = which === "low" ? lowThumbRef.current : highThumbRef.current;
      const haloEl = which === "low" ? lowHaloRef.current : highHaloRef.current;
      if (!thumbEl) return;

      const isDrag = draggingThumb === which;
      const isHover = hoveredThumb === which;
      const isFocus = focusedThumb === which;

      const targetScale = isDisabled
        ? 1
        : isDrag
          ? 1.24
          : isHover
            ? 1.15
            : isFocus
              ? 1.12
              : 1;
      const haloScale = isDisabled
        ? 0.7
        : isDrag
          ? 1.88
          : isHover
            ? 1.5
            : isFocus
              ? 1.4
              : 0.75;
      const haloOpacity = isDisabled
        ? 0
        : isDrag
          ? 0.92
          : isHover
            ? 0.7
            : isFocus
              ? 0.62
              : 0;

      thumbScaleAnimsRef.current[which]?.cancel();
      thumbHaloAnimsRef.current[which]?.cancel();

      if (reduced) {
        thumbEl.style.transform = targetScale === 1 ? "" : `scale(${targetScale})`;
        if (haloEl) {
          haloEl.style.transform = `scale(${haloScale})`;
          haloEl.style.opacity = String(haloOpacity);
        }
        return;
      }

      thumbScaleAnimsRef.current[which] = animate(thumbEl, {
        scale: targetScale,
        ease: spring({ stiffness: 520, damping: 22 }),
        onComplete: () => {
          if (targetScale === 1) thumbEl.style.transform = "";
        },
      });

      if (haloEl) {
        thumbHaloAnimsRef.current[which] = animate(haloEl, {
          scale: haloScale,
          opacity: haloOpacity,
          ease: spring({ stiffness: 380, damping: 24 }),
        });
      }
    };

    syncThumbVisual("low");
    syncThumbVisual("high");
  }, [draggingThumb, focusedThumb, hoveredThumb, isDisabled]);

  // Dual floating value tooltip spring reveal / hide
  useEffect(() => {
    const reduced = prefersReducedMotion();

    const syncTip = (which: ThumbId, visible: boolean) => {
      const tip = which === "low" ? lowTipRef.current : highTipRef.current;
      if (!tip) return;
      tipVisAnimsRef.current[which]?.cancel();

      if (!hasMountedTipsRef.current || reduced) {
        tip.style.opacity = visible ? "1" : "0";
        tip.style.transform = visible ? "" : "translateY(6px) scale(0.86)";
        return;
      }

      tipVisAnimsRef.current[which] = animate(tip, {
        opacity: visible ? 1 : 0,
        translateY: visible ? 0 : 6,
        scale: visible ? 1 : 0.86,
        duration: visible ? 230 : 130,
        ease: visible ? spring({ stiffness: 480, damping: 24 }) : "out(2)",
        onComplete: () => {
          if (visible) tip.style.transform = "";
        },
      });
    };

    syncTip("low", showLowTip);
    syncTip("high", showHighTip);
    hasMountedTipsRef.current = true;
  }, [showHighTip, showLowTip]);

  useEffect(() => {
    return () => {
      posAnimRef.current?.cancel();
      thumbScaleAnimsRef.current.low?.cancel();
      thumbScaleAnimsRef.current.high?.cancel();
      thumbHaloAnimsRef.current.low?.cancel();
      thumbHaloAnimsRef.current.high?.cancel();
      thumbRingAnimsRef.current.low?.cancel();
      thumbRingAnimsRef.current.high?.cancel();
      tipVisAnimsRef.current.low?.cancel();
      tipVisAnimsRef.current.high?.cancel();
      tipTiltAnimsRef.current.low?.cancel();
      tipTiltAnimsRef.current.high?.cancel();
      for (const anim of loopAnimRefs.current) anim.cancel();
      if (flashTimerRef.current !== null) window.clearTimeout(flashTimerRef.current);
    };
  }, []);

  const commitRange = useCallback(
    (nextLow: number, nextHigh: number) => {
      if (isDisabled) return;
      const clampedLow = snapValue(
        clamp(nextLow, min, nextHigh - safeGap),
        min,
        safeMax,
        safeStep,
        precision
      );
      const clampedHigh = snapValue(
        clamp(nextHigh, clampedLow + safeGap, safeMax),
        min,
        safeMax,
        safeStep,
        precision
      );
      if (clampedLow === lowVal && clampedHigh === highVal) return;
      const next: [number, number] = [clampedLow, clampedHigh];
      if (!isControlled) {
        setInternalRange(next);
      }
      onValueChange?.(next);
    },
    [highVal, isControlled, isDisabled, lowVal, min, onValueChange, precision, safeGap, safeMax, safeStep]
  );

  const valueFromClientX = useCallback(
    (clientX: number): number => {
      const rail = railRef.current;
      if (!rail) return lowVal;
      const rect = rail.getBoundingClientRect();
      if (rect.width <= 0) return lowVal;
      const r = clamp((clientX - rect.left) / rect.width, 0, 1);
      return snapValue(min + r * (safeMax - min), min, safeMax, safeStep, precision);
    },
    [lowVal, min, precision, safeMax, safeStep]
  );

  const handleRailPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (isDisabled || event.button !== 0) return;
    const rawVal = valueFromClientX(event.clientX);
    const distLow = Math.abs(rawVal - lowVal);
    const distHigh = Math.abs(rawVal - highVal);
    let chosen: ThumbId;
    if (distLow < distHigh) {
      chosen = "low";
    } else if (distHigh < distLow) {
      chosen = "high";
    } else {
      chosen = rawVal <= lowVal ? "low" : "high";
    }

    draggingThumbRef.current = chosen;
    setDraggingThumb(chosen);
    triggerThumbPulse(chosen);
    event.currentTarget.setPointerCapture(event.pointerId);

    if (chosen === "low") {
      commitRange(Math.min(rawVal, highVal - safeGap), highVal);
      lowPosRef.current?.focus();
    } else {
      commitRange(lowVal, Math.max(rawVal, lowVal + safeGap));
      highPosRef.current?.focus();
    }
  };

  const handleThumbPointerDown = (which: ThumbId, event: PointerEvent<HTMLButtonElement>) => {
    if (isDisabled || event.button !== 0) return;
    event.stopPropagation();
    draggingThumbRef.current = which;
    setDraggingThumb(which);
    triggerThumbPulse(which);
    railRef.current?.setPointerCapture(event.pointerId);
    event.currentTarget.focus();
  };

  const handleRailPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const active = draggingThumbRef.current;
    if (!active || isDisabled) return;
    const rawVal = valueFromClientX(event.clientX);
    if (active === "low") {
      commitRange(Math.min(rawVal, highVal - safeGap), highVal);
    } else {
      commitRange(lowVal, Math.max(rawVal, lowVal + safeGap));
    }
  };

  const endDrag = (event: PointerEvent<HTMLDivElement>) => {
    if (draggingThumbRef.current === null) return;
    draggingThumbRef.current = null;
    setDraggingThumb(null);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleThumbKeyDown = (which: ThumbId, event: KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled) return;
    const bigStep = safeStep * 10;
    const current = which === "low" ? lowVal : highVal;
    const lowerBound = which === "low" ? min : lowVal + safeGap;
    const upperBound = which === "low" ? highVal - safeGap : safeMax;

    let nextVal: number | null = null;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        event.preventDefault();
        nextVal = Math.min(upperBound, current + safeStep);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        event.preventDefault();
        nextVal = Math.max(lowerBound, current - safeStep);
        break;
      case "PageUp":
        event.preventDefault();
        nextVal = Math.min(upperBound, current + bigStep);
        break;
      case "PageDown":
        event.preventDefault();
        nextVal = Math.max(lowerBound, current - bigStep);
        break;
      case "Home":
        event.preventDefault();
        nextVal = lowerBound;
        break;
      case "End":
        event.preventDefault();
        nextVal = upperBound;
        break;
      default:
        return;
    }

    if (nextVal !== null) {
      if (which === "low") {
        commitRange(nextVal, highVal);
      } else {
        commitRange(lowVal, nextVal);
      }
    }
  };

  const stateAttr = isDisabled
    ? "disabled"
    : draggingThumb !== null
      ? "dragging"
      : focusedThumb !== null
        ? "focused"
        : activeHoverRail
          ? "hovered"
          : "idle";

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        if (typeof ref === "function") ref(node);
        else if (ref && typeof ref === "object") ref.current = node;
      }}
      id={controlId}
      className={cn("thesa-dual-slider", className)}
      data-variant={variant}
      data-state={stateAttr}
      data-dragging={draggingThumb ?? "none"}
      data-disabled={isDisabled ? "true" : undefined}
      {...rest}
    >
      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={String(lowVal)}
        disabled={disabled}
      />
      <input type="hidden" name={name} value={String(highVal)} disabled={disabled} />

      {label ? (
        <div className="thesa-dual-slider__header">
          <span id={labelId} className="thesa-dual-slider__label">
            {label}
          </span>
          <span className="thesa-dual-slider__readout" aria-hidden="true">
            {lowText} – {highText}
          </span>
        </div>
      ) : null}

      <div className="thesa-dual-slider__stage">
        {effect ? (
          <span className="thesa-dual-slider__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div
          ref={railRef}
          className="thesa-dual-slider__rail"
          onPointerEnter={() => setActiveHoverRail(true)}
          onPointerLeave={() => setActiveHoverRail(false)}
          onPointerDown={handleRailPointerDown}
          onPointerMove={handleRailPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span className="thesa-dual-slider__track" aria-hidden="true">
            <span className="thesa-dual-slider__groove">
              <span ref={leftClipRef} className="thesa-dual-slider__clip-left">
                <span ref={rightClipRef} className="thesa-dual-slider__clip-right">
                  <span ref={fillInnerRef} className="thesa-dual-slider__fill-inner">
                    <span className="thesa-dual-slider__fill-base" />
                    {variant === "prism" ? (
                      <span ref={gradientTrackRef} className="thesa-dual-slider__gradient-flow" />
                    ) : null}
                    {variant === "shimmer" || variant === "prism" ? (
                      <span ref={shineRef} className="thesa-dual-slider__shine" />
                    ) : null}
                  </span>
                </span>
              </span>
            </span>
          </span>

          {/* Floating Tooltip Pill — Min */}
          <span ref={lowTipPosRef} className="thesa-dual-slider__tip-pos" aria-hidden="true">
            <span className="thesa-dual-slider__tip-center">
              <span ref={lowTipRef} className="thesa-dual-slider__tip">
                <span ref={lowTiltRef} className="thesa-dual-slider__tip-pill">
                  <span className="thesa-dual-slider__tip-text">{lowText}</span>
                  <span className="thesa-dual-slider__tip-notch" />
                </span>
              </span>
            </span>
          </span>

          {/* Floating Tooltip Pill — Max */}
          <span ref={highTipPosRef} className="thesa-dual-slider__tip-pos" aria-hidden="true">
            <span className="thesa-dual-slider__tip-center">
              <span ref={highTipRef} className="thesa-dual-slider__tip">
                <span ref={highTiltRef} className="thesa-dual-slider__tip-pill">
                  <span className="thesa-dual-slider__tip-text">{highText}</span>
                  <span className="thesa-dual-slider__tip-notch" />
                </span>
              </span>
            </span>
          </span>

          {/* Min Thumb */}
          <button
            ref={lowPosRef}
            type="button"
            role="slider"
            disabled={isDisabled}
            tabIndex={isDisabled ? -1 : 0}
            aria-labelledby={label ? labelId : undefined}
            aria-label={label ? `${label} minimum` : "Minimum value"}
            aria-valuemin={min}
            aria-valuemax={highVal - safeGap}
            aria-valuenow={lowVal}
            aria-valuetext={lowText}
            className="thesa-dual-slider__thumb-pos"
            data-active={
              draggingThumb === "low" || hoveredThumb === "low" || focusedThumb === "low"
                ? "true"
                : "false"
            }
            data-dragging={draggingThumb === "low" ? "true" : "false"}
            onPointerDown={(e) => handleThumbPointerDown("low", e)}
            onPointerEnter={() => setHoveredThumb("low")}
            onPointerLeave={() => setHoveredThumb((prev) => (prev === "low" ? null : prev))}
            onFocus={() => {
              setFocusedThumb("low");
              triggerThumbPulse("low");
            }}
            onBlur={() => setFocusedThumb((prev) => (prev === "low" ? null : prev))}
            onKeyDown={(e) => handleThumbKeyDown("low", e)}
          >
            <span ref={lowHaloRef} className="thesa-dual-slider__thumb-halo" aria-hidden="true" />
            <span ref={lowRingRef} className="thesa-dual-slider__thumb-ring" aria-hidden="true" />
            <span ref={lowThumbRef} className="thesa-dual-slider__thumb" aria-hidden="true">
              <span className="thesa-dual-slider__thumb-core" />
            </span>
          </button>

          {/* Max Thumb */}
          <button
            ref={highPosRef}
            type="button"
            role="slider"
            disabled={isDisabled}
            tabIndex={isDisabled ? -1 : 0}
            aria-labelledby={label ? labelId : undefined}
            aria-label={label ? `${label} maximum` : "Maximum value"}
            aria-valuemin={lowVal + safeGap}
            aria-valuemax={safeMax}
            aria-valuenow={highVal}
            aria-valuetext={highText}
            className="thesa-dual-slider__thumb-pos"
            data-active={
              draggingThumb === "high" || hoveredThumb === "high" || focusedThumb === "high"
                ? "true"
                : "false"
            }
            data-dragging={draggingThumb === "high" ? "true" : "false"}
            onPointerDown={(e) => handleThumbPointerDown("high", e)}
            onPointerEnter={() => setHoveredThumb("high")}
            onPointerLeave={() => setHoveredThumb((prev) => (prev === "high" ? null : prev))}
            onFocus={() => {
              setFocusedThumb("high");
              triggerThumbPulse("high");
            }}
            onBlur={() => setFocusedThumb((prev) => (prev === "high" ? null : prev))}
            onKeyDown={(e) => handleThumbKeyDown("high", e)}
          >
            <span ref={highHaloRef} className="thesa-dual-slider__thumb-halo" aria-hidden="true" />
            <span ref={highRingRef} className="thesa-dual-slider__thumb-ring" aria-hidden="true" />
            <span ref={highThumbRef} className="thesa-dual-slider__thumb" aria-hidden="true">
              <span className="thesa-dual-slider__thumb-core" />
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}

export default DualSlider;
