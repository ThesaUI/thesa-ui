"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type InputHTMLAttributes,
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

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    ref.current = value;
  }
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

export type RangeSliderCaliperMode = "auto" | "always" | "never";
export type RangeSliderVariant = "shimmer" | "prism" | "solid";

export interface RangeSliderProps
  extends Omit<
    InputHTMLAttributes<HTMLInputElement>,
    "type" | "value" | "defaultValue" | "min" | "max" | "step" | "size"
  > {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  min?: number;
  max?: number;
  step?: number;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  showTicks?: boolean;
  tickCount?: number;
  formatValue?: (value: number) => string;
  unit?: string;
  showCaliper?: RangeSliderCaliperMode;
  variant?: RangeSliderVariant;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

interface TickMark {
  ratio: number;
  major: boolean;
}

export function RangeSlider({
  id: idProp,
  label,
  hint,
  error,
  min = 0,
  max = 100,
  step = 1,
  value,
  defaultValue,
  onValueChange,
  showTicks = true,
  tickCount,
  formatValue,
  unit = "",
  showCaliper = "auto",
  variant = "shimmer",
  disabled,
  className,
  effect,
  onChange,
  onFocus,
  onBlur,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onPointerEnter,
  onPointerLeave,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: RangeSliderProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-rs-${autoId}`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const safeMax = max > min ? max : min + 1;
  const initialVal = clamp(defaultValue ?? min, min, safeMax);
  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = useState<number>(initialVal);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);
  const [railWidth, setRailWidth] = useState(0);
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputElRef = useRef<HTMLInputElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const clipRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const gradientTrackRef = useRef<HTMLSpanElement | null>(null);
  const shineRef = useRef<HTMLSpanElement | null>(null);
  const thumbPosRef = useRef<HTMLSpanElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const thumbHaloRef = useRef<HTMLSpanElement | null>(null);
  const thumbRingRef = useRef<HTMLSpanElement | null>(null);
  const caliperPosRef = useRef<HTMLSpanElement | null>(null);
  const caliperRef = useRef<HTMLSpanElement | null>(null);
  const caliperTiltRef = useRef<HTMLSpanElement | null>(null);

  const positionAnimRef = useRef<JSAnimation | null>(null);
  const thumbScaleAnimRef = useRef<JSAnimation | null>(null);
  const thumbHaloAnimRef = useRef<JSAnimation | null>(null);
  const thumbRingAnimRef = useRef<JSAnimation | null>(null);
  const caliperVisAnimRef = useRef<JSAnimation | null>(null);
  const caliperTiltAnimRef = useRef<JSAnimation | null>(null);
  const loopAnimRefs = useRef<JSAnimation[]>([]);

  const hasMountedPosRef = useRef(false);
  const hasMountedCaliperRef = useRef(false);
  const animatedRatioRef = useRef<number>((initialVal - min) / (safeMax - min));
  const prevRatioRef = useRef<number>((initialVal - min) / (safeMax - min));

  const currentValue = clamp(isControlled ? value : internalValue, min, safeMax);
  const ratio = (currentValue - min) / (safeMax - min);
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isThumbActive = !isDisabled && (isDragging || isHovered || isFocused);
  const caliperVisible =
    !isDisabled &&
    (showCaliper === "always" ||
      (showCaliper === "auto" && (isDragging || isHovered || isFocused)));

  const formattedValue = useMemo(() => {
    const base = formatValue ? formatValue(currentValue) : String(currentValue);
    return unit ? `${base}${unit}` : base;
  }, [currentValue, formatValue, unit]);

  const ticks = useMemo<TickMark[]>(() => {
    if (!showTicks) return [];
    let count: number;
    if (tickCount !== undefined && tickCount >= 2) {
      count = Math.min(41, Math.round(tickCount));
    } else {
      const steps = step > 0 ? Math.round((safeMax - min) / step) : 10;
      count = steps >= 2 && steps <= 20 ? steps + 1 : 11;
    }
    const items: TickMark[] = [];
    const lastIdx = count - 1;
    for (let i = 0; i < count; i += 1) {
      const r = lastIdx > 0 ? i / lastIdx : 0;
      const isEdge = i === 0 || i === lastIdx;
      const isQuarter =
        count >= 5 &&
        (i === Math.round(lastIdx / 2) ||
          i === Math.round(lastIdx / 4) ||
          i === Math.round((lastIdx * 3) / 4));
      items.push({ ratio: r, major: isEdge || isQuarter });
    }
    return items;
  }, [min, safeMax, showTicks, step, tickCount]);

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  const applyProgress = useCallback((p: number, width: number) => {
    const safeP = clamp(p, 0, 1);
    animatedRatioRef.current = safeP;

    const clip = clipRef.current;
    const inner = innerRef.current;
    if (clip) {
      clip.style.transform = `translate3d(${(safeP - 1) * 100}%, 0, 0)`;
    }
    if (inner) {
      inner.style.transform = `translate3d(${(1 - safeP) * 100}%, 0, 0)`;
    }

    const thumbPos = thumbPosRef.current;
    const caliperPos = caliperPosRef.current;
    const thumbX = safeP * width;
    const caliperX = Math.round(width > 56 ? clamp(thumbX, 28, width - 28) : thumbX);

    if (thumbPos) {
      thumbPos.style.transform = `translate3d(${thumbX}px, 0, 0)`;
    }
    if (caliperPos) {
      caliperPos.style.transform = `translate3d(${caliperX}px, 0, 0)`;
    }
  }, []);

  const triggerThumbPulse = useCallback(() => {
    if (prefersReducedMotion() || isDisabled) return;
    const ring = thumbRingRef.current;
    if (!ring) return;

    thumbRingAnimRef.current?.cancel();
    thumbRingAnimRef.current = animate(ring, {
      scale: [0.85, 2.05],
      opacity: [0.85, 0],
      duration: 460,
      ease: "out(3)",
    });
  }, [isDisabled]);

  // Measure rail width via ResizeObserver so thumb & pill move purely via translate3d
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

    return () => {
      ro.disconnect();
    };
  }, []);

  // Track viewport visibility & document visibility to pause continuous track loops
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

  // Sync <fieldset disabled> and <form> reset
  useEffect(() => {
    const input = inputElRef.current;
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
        setInternalValue(initialVal);
        onValueChange?.(initialVal);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [initialVal, isControlled, onValueChange]);

  // Synchronized GPU inverse-clip fill + thumb + floating value pill glide
  useEffect(() => {
    positionAnimRef.current?.cancel();
    positionAnimRef.current = null;

    const immediate = !hasMountedPosRef.current || isDragging || prefersReducedMotion();

    if (immediate) {
      applyProgress(ratio, railWidth);
      if (railWidth > 0) {
        hasMountedPosRef.current = true;
      }
      return;
    }

    const state = { p: animatedRatioRef.current };
    positionAnimRef.current = animate(state, {
      p: ratio,
      ease: spring({ stiffness: 280, damping: 26, mass: 0.9 }),
      onUpdate: () => {
        applyProgress(state.p, railWidth);
      },
      onComplete: () => {
        applyProgress(ratio, railWidth);
      },
    });

    return () => {
      positionAnimRef.current?.cancel();
      positionAnimRef.current = null;
    };
  }, [applyProgress, isDragging, railWidth, ratio]);

  // Continuous luminous prism gradient flow & angled shimmer sweep (pauses when offscreen/hidden)
  useEffect(() => {
    for (const anim of loopAnimRefs.current) anim.cancel();
    loopAnimRefs.current = [];

    const shouldLoop =
      variant !== "solid" &&
      ratio > 0 &&
      !isDisabled &&
      !isInvalid &&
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
          delay: 320,
          ease: "inOut(2)",
          loop: true,
        })
      );
    }

    return () => {
      for (const anim of loopAnimRefs.current) anim.cancel();
      loopAnimRefs.current = [];
    };
  }, [docVisible, inView, isDisabled, isInvalid, ratio, variant]);

  // Subtle inertia velocity tilt on the floating sculpted value pill + pulse ring on stepped move
  useEffect(() => {
    const prevRatio = prevRatioRef.current;
    prevRatioRef.current = ratio;

    const delta = ratio - prevRatio;
    if (Math.abs(delta) < 0.0005 || !hasMountedPosRef.current || prefersReducedMotion()) {
      return;
    }

    const tiltEl = caliperTiltRef.current;
    if (tiltEl) {
      const tiltDeg = clamp(-delta * 48, -12, 12);
      caliperTiltAnimRef.current?.cancel();
      caliperTiltAnimRef.current = animate(tiltEl, {
        rotate: [tiltDeg, 0],
        duration: 400,
        ease: spring({ stiffness: 360, damping: 18 }),
        onComplete: () => {
          tiltEl.style.transform = "";
        },
      });
    }

    if (!isDragging && Math.abs(delta) >= 0.04) {
      triggerThumbPulse();
    }

    return () => {
      caliperTiltAnimRef.current?.cancel();
      caliperTiltAnimRef.current = null;
    };
  }, [isDragging, ratio, triggerThumbPulse]);

  // Spring-expanded luminous thumb + soft concentric glow halo on hover, drag, or focus
  useEffect(() => {
    const thumb = thumbRef.current;
    const halo = thumbHaloRef.current;
    if (!thumb) return;

    thumbScaleAnimRef.current?.cancel();
    thumbScaleAnimRef.current = null;
    thumbHaloAnimRef.current?.cancel();
    thumbHaloAnimRef.current = null;

    const targetScale = isDisabled
      ? 1
      : isDragging
        ? 1.24
        : isHovered
          ? 1.16
          : isFocused
            ? 1.12
            : 1;

    const haloScale = isDisabled
      ? 0.7
      : isDragging
        ? 1.85
        : isHovered
          ? 1.5
          : isFocused
            ? 1.4
            : showCaliper === "always"
              ? 1.28
              : 0.75;

    const haloOpacity = isDisabled
      ? 0
      : isDragging
        ? 0.95
        : isHovered
          ? 0.72
          : isFocused
            ? 0.65
            : showCaliper === "always"
              ? 0.48
              : 0;

    if (prefersReducedMotion()) {
      thumb.style.transform = `scale(${targetScale})`;
      if (halo) {
        halo.style.transform = `scale(${haloScale})`;
        halo.style.opacity = String(haloOpacity);
      }
      return;
    }

    thumbScaleAnimRef.current = animate(thumb, {
      scale: targetScale,
      ease: spring({ stiffness: 520, damping: 22 }),
    });

    if (halo) {
      thumbHaloAnimRef.current = animate(halo, {
        scale: haloScale,
        opacity: haloOpacity,
        ease: spring({ stiffness: 380, damping: 24 }),
      });
    }

    return () => {
      thumbScaleAnimRef.current?.cancel();
      thumbHaloAnimRef.current?.cancel();
    };
  }, [isDisabled, isDragging, isFocused, isHovered, showCaliper]);

  // Floating sculpted value pill spring pop reveal/hide
  useEffect(() => {
    const caliper = caliperRef.current;
    if (!caliper) return;

    caliperVisAnimRef.current?.cancel();
    caliperVisAnimRef.current = null;

    if (!hasMountedCaliperRef.current || prefersReducedMotion()) {
      caliper.style.opacity = caliperVisible ? "1" : "0";
      caliper.style.transform = caliperVisible ? "none" : "translateY(6px) scale(0.86)";
      hasMountedCaliperRef.current = true;
      return;
    }

    caliperVisAnimRef.current = animate(caliper, {
      opacity: caliperVisible ? 1 : 0,
      translateY: caliperVisible ? 0 : 6,
      scale: caliperVisible ? 1 : 0.86,
      duration: caliperVisible ? 240 : 130,
      ease: caliperVisible ? spring({ stiffness: 480, damping: 24 }) : "out(2)",
      onComplete: () => {
        if (caliperVisible) {
          caliper.style.transform = "none";
        }
      },
    });

    return () => {
      caliperVisAnimRef.current?.cancel();
    };
  }, [caliperVisible]);

  useEffect(() => {
    return () => {
      positionAnimRef.current?.cancel();
      thumbScaleAnimRef.current?.cancel();
      thumbHaloAnimRef.current?.cancel();
      thumbRingAnimRef.current?.cancel();
      caliperVisAnimRef.current?.cancel();
      caliperTiltAnimRef.current?.cancel();
      for (const anim of loopAnimRefs.current) anim.cancel();
    };
  }, []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const parsed = Number(event.target.value);
    const next = Number.isNaN(parsed) ? min : clamp(parsed, min, safeMax);
    if (!isControlled) {
      setInternalValue(next);
    }
    onChange?.(event);
    onValueChange?.(next);
  };

  const handlePointerEnter = (event: PointerEvent<HTMLInputElement>) => {
    setIsHovered(true);
    onPointerEnter?.(event);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLInputElement>) => {
    setIsHovered(false);
    onPointerLeave?.(event);
  };

  const handlePointerDown = (event: PointerEvent<HTMLInputElement>) => {
    setIsDragging(true);
    triggerThumbPulse();
    onPointerDown?.(event);
  };

  const handlePointerUp = (event: PointerEvent<HTMLInputElement>) => {
    setIsDragging(false);
    onPointerUp?.(event);
  };

  const handlePointerCancel = (event: PointerEvent<HTMLInputElement>) => {
    setIsDragging(false);
    onPointerCancel?.(event);
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    triggerThumbPulse();
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    setIsDragging(false);
    onBlur?.(event);
  };

  const describedByParts: string[] = [];
  if (ariaDescribedBy) describedByParts.push(ariaDescribedBy);
  if (error) describedByParts.push(errorId);
  else if (hint) describedByParts.push(hintId);

  const state = isInvalid
    ? "invalid"
    : isDragging
      ? "dragging"
      : isFocused
        ? "focused"
        : isHovered
          ? "hovered"
          : "idle";

  return (
    <div
      ref={rootRef}
      className={cn("thesa-range-slider", className)}
      data-variant={variant}
      data-state={state}
      data-dragging={isDragging ? "true" : "false"}
      data-focused={isFocused ? "true" : "false"}
      data-thumb-active={isThumbActive ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-caliper={caliperVisible ? "open" : "closed"}
    >
      {label ? (
        <div className="thesa-range-slider__header">
          <label className="thesa-range-slider__label" htmlFor={inputId}>
            {label}
          </label>
          <span className="thesa-range-slider__readout" aria-hidden="true">
            {formattedValue}
          </span>
        </div>
      ) : null}

      <div className="thesa-range-slider__stage">
        {effect ? (
          <span className="thesa-range-slider__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div ref={railRef} className="thesa-range-slider__rail">
          <span className="thesa-range-slider__track" aria-hidden="true">
            <span className="thesa-range-slider__groove">
              <span ref={clipRef} className="thesa-range-slider__fill-clip">
                <span ref={innerRef} className="thesa-range-slider__fill-inner">
                  <span className="thesa-range-slider__fill-base" />
                  {variant === "prism" ? (
                    <span ref={gradientTrackRef} className="thesa-range-slider__gradient-flow" />
                  ) : null}
                  {variant === "shimmer" || variant === "prism" ? (
                    <span ref={shineRef} className="thesa-range-slider__shine" />
                  ) : null}
                </span>
              </span>
            </span>
          </span>

          <span ref={caliperPosRef} className="thesa-range-slider__caliper-pos" aria-hidden="true">
            <span className="thesa-range-slider__caliper-center">
              <span ref={caliperRef} className="thesa-range-slider__caliper">
                <span ref={caliperTiltRef} className="thesa-range-slider__caliper-pill">
                  <span className="thesa-range-slider__caliper-text">{formattedValue}</span>
                  <span className="thesa-range-slider__caliper-notch" />
                </span>
              </span>
            </span>
          </span>

          <span ref={thumbPosRef} className="thesa-range-slider__thumb-pos" aria-hidden="true">
            <span ref={thumbHaloRef} className="thesa-range-slider__thumb-halo" />
            <span ref={thumbRingRef} className="thesa-range-slider__thumb-ring" />
            <span ref={thumbRef} className="thesa-range-slider__thumb">
              <span className="thesa-range-slider__thumb-core" />
            </span>
          </span>

          <input
            {...rest}
            ref={setInputRef}
            id={inputId}
            type="range"
            min={min}
            max={safeMax}
            step={step}
            value={currentValue}
            disabled={disabled}
            className="thesa-range-slider__input"
            aria-valuetext={formattedValue}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
            onChange={handleChange}
            onPointerEnter={handlePointerEnter}
            onPointerLeave={handlePointerLeave}
            onPointerDown={handlePointerDown}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerCancel}
            onFocus={handleFocus}
            onBlur={handleBlur}
          />
        </div>

        {showTicks && ticks.length > 0 ? (
          <div className="thesa-range-slider__ticks" aria-hidden="true">
            {ticks.map((tick, idx) => (
              <span
                key={idx}
                className="thesa-range-slider__tick"
                data-major={tick.major ? "true" : "false"}
                data-active={tick.ratio <= ratio + 0.0001 ? "true" : "false"}
              />
            ))}
          </div>
        ) : null}
      </div>

      {error ? (
        <p id={errorId} className="thesa-range-slider__message thesa-range-slider__error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="thesa-range-slider__message thesa-range-slider__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default RangeSlider;
