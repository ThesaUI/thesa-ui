"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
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

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function getStepPrecision(step: number): number {
  if (!Number.isFinite(step) || step === 0) return 0;
  const text = String(step).toLowerCase();
  if (text.includes("e-")) {
    const exp = Number(text.split("e-")[1]);
    return Number.isFinite(exp) ? exp : 0;
  }
  const parts = text.split(".");
  return parts[1] ? parts[1].length : 0;
}

function clampAndRound(value: number, min: number, max: number, precision: number): number {
  const clamped = Math.min(max, Math.max(min, value));
  if (!Number.isFinite(clamped)) return 0;
  return Number(clamped.toFixed(precision));
}

function formatNumericValue(value: number, precision: number): string {
  return precision > 0 ? value.toFixed(precision) : String(value);
}

export interface StepperInputProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  value?: number;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  label?: string;
  onValueChange?: (value: number) => void;
  name?: string;
  disabled?: boolean;
  effect?: ReactNode;
}

interface RollState {
  value: number;
  ghost: string | null;
  dir: 1 | -1;
  rev: number;
}

export function StepperInput({
  ref,
  value,
  defaultValue = 0,
  min = -Infinity,
  max = Infinity,
  step = 1,
  unit,
  label,
  onValueChange,
  name,
  disabled = false,
  effect,
  className,
  id,
  ...rest
}: StepperInputProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;

  const safeStep = Number.isFinite(step) && step > 0 ? step : 1;
  const precision = getStepPrecision(safeStep);
  const initialValue = clampAndRound(defaultValue, min, max, precision);

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<number>(initialValue);
  const currentValue = isControlled
    ? clampAndRound(value, min, max, precision)
    : internalValue;

  const [rollState, setRollState] = useState<RollState>({
    value: currentValue,
    ghost: null,
    dir: 1,
    rev: 0,
  });

  if (rollState.value !== currentValue) {
    setRollState({
      value: currentValue,
      ghost: formatNumericValue(rollState.value, precision),
      dir: currentValue > rollState.value ? 1 : -1,
      rev: rollState.rev + 1,
    });
  }

  const [boundaryState, setBoundaryState] = useState<"min" | "max" | null>(null);
  const [pulsingKey, setPulsingKey] = useState<"dec" | "inc" | null>(null);

  const frameRef = useRef<HTMLDivElement | null>(null);
  const decBtnRef = useRef<HTMLButtonElement | null>(null);
  const incBtnRef = useRef<HTMLButtonElement | null>(null);
  const decRingRef = useRef<HTMLSpanElement | null>(null);
  const incRingRef = useRef<HTMLSpanElement | null>(null);
  const currentValueRef = useRef<HTMLSpanElement | null>(null);
  const ghostValueRef = useRef<HTMLSpanElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const rollAnimRef = useRef<JSAnimation | null>(null);
  const ghostAnimRef = useRef<JSAnimation | null>(null);
  const shakeAnimRef = useRef<JSAnimation | null>(null);
  const decAnimRef = useRef<JSAnimation | null>(null);
  const incAnimRef = useRef<JSAnimation | null>(null);
  const decRingAnimRef = useRef<JSAnimation | null>(null);
  const incRingAnimRef = useRef<JSAnimation | null>(null);
  const hoveredKeyRef = useRef<{ dec: boolean; inc: boolean }>({ dec: false, inc: false });
  const boundaryTimerRef = useRef<number | null>(null);
  const ghostTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const lastHandledRevRef = useRef<number>(0);

  const atMin = Number.isFinite(min) && currentValue <= min;
  const atMax = Number.isFinite(max) && currentValue >= max;
  const formattedCurrent = formatNumericValue(currentValue, precision);

  const cancelAnimations = useCallback(() => {
    rollAnimRef.current?.cancel();
    rollAnimRef.current = null;
    ghostAnimRef.current?.cancel();
    ghostAnimRef.current = null;
    shakeAnimRef.current?.cancel();
    shakeAnimRef.current = null;
    decAnimRef.current?.cancel();
    decAnimRef.current = null;
    incAnimRef.current?.cancel();
    incAnimRef.current = null;
    decRingAnimRef.current?.cancel();
    decRingAnimRef.current = null;
    incRingAnimRef.current?.cancel();
    incRingAnimRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelAnimations();
      if (boundaryTimerRef.current !== null) {
        window.clearTimeout(boundaryTimerRef.current);
      }
      if (ghostTimerRef.current !== null) {
        window.clearTimeout(ghostTimerRef.current);
      }
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
    };
  }, [cancelAnimations]);

  // Participate in native HTML <form> reset
  useEffect(() => {
    const input = hiddenInputRef.current;
    const form = input?.form;
    if (!form) return;

    const handleReset = () => {
      const resetVal = clampAndRound(defaultValue, min, max, precision);
      if (!isControlled) {
        setInternalValue(resetVal);
      }
      onValueChange?.(resetVal);
    };

    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, [defaultValue, isControlled, max, min, onValueChange, precision]);

  const triggerKeyPulse = useCallback(
    (which: "dec" | "inc", includeScalePulse: boolean) => {
      if (disabled) return;
      setPulsingKey(which);
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setPulsingKey(null);
      }, 280);

      if (prefersReducedMotion()) return;

      const ring = which === "dec" ? decRingRef.current : incRingRef.current;
      const ringAnimSlot = which === "dec" ? decRingAnimRef : incRingAnimRef;
      if (ring) {
        ringAnimSlot.current?.cancel();
        ringAnimSlot.current = animate(ring, {
          scale: [0.88, 1.32],
          opacity: [0.9, 0],
          duration: 380,
          ease: "out(3)",
        });
      }

      if (includeScalePulse) {
        const btn = which === "dec" ? decBtnRef.current : incBtnRef.current;
        const btnAnimSlot = which === "dec" ? decAnimRef : incAnimRef;
        if (btn) {
          btnAnimSlot.current?.cancel();
          btnAnimSlot.current = animate(btn, {
            scale: [0.92, 1.05, 1],
            duration: 280,
            ease: spring({ stiffness: 520, damping: 22, mass: 0.78 }),
            onComplete: () => {
              btn.style.transform = "";
            },
          });
        }
      }
    },
    [disabled],
  );

  // Synchronous zero-flicker vertical slot-machine odometer digit roll
  useIsomorphicLayoutEffect(() => {
    if (rollState.rev === 0 || rollState.rev === lastHandledRevRef.current) return;
    lastHandledRevRef.current = rollState.rev;

    if (ghostTimerRef.current !== null) {
      window.clearTimeout(ghostTimerRef.current);
      ghostTimerRef.current = null;
    }

    if (prefersReducedMotion()) {
      setRollState((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
      return;
    }

    const dir = rollState.dir;
    rollAnimRef.current?.cancel();
    if (currentValueRef.current) {
      const el = currentValueRef.current;
      rollAnimRef.current = animate(el, {
        translateY: [dir > 0 ? 20 : -20, 0],
        scale: [0.88, 1],
        opacity: [0.05, 1],
        ease: spring({ stiffness: 500, damping: 28, mass: 0.8 }),
        onComplete: () => {
          el.style.transform = "";
          el.style.opacity = "";
        },
      });
    }

    ghostAnimRef.current?.cancel();
    if (ghostValueRef.current) {
      ghostAnimRef.current = animate(ghostValueRef.current, {
        translateY: [0, dir > 0 ? -20 : 20],
        scale: [1, 0.86],
        opacity: [0.65, 0],
        duration: 185,
        ease: "out(3)",
      });
    }

    // Emit luminous key pulse on the matching +/- button
    triggerKeyPulse(dir > 0 ? "inc" : "dec", true);

    ghostTimerRef.current = window.setTimeout(() => {
      setRollState((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
    }, 210);
  }, [rollState.dir, rollState.rev, triggerKeyPulse]);

  const animateKey = useCallback(
    (which: "dec" | "inc", phase: "enter" | "leave" | "down" | "up") => {
      if (prefersReducedMotion()) return;
      const el = which === "dec" ? decBtnRef.current : incBtnRef.current;
      if (!el) return;
      const animSlot = which === "dec" ? decAnimRef : incAnimRef;
      const isBound = which === "dec" ? atMin : atMax;

      animSlot.current?.cancel();
      animSlot.current = null;

      if (disabled) return;

      if (phase === "enter") {
        hoveredKeyRef.current[which] = true;
        if (isBound) return;
        animSlot.current = animate(el, {
          translateY: -1,
          scale: 1.04,
          ease: spring({ stiffness: 500, damping: 26, mass: 0.8 }),
        });
      } else if (phase === "leave") {
        hoveredKeyRef.current[which] = false;
        animSlot.current = animate(el, {
          translateY: 0,
          scale: 1,
          ease: spring({ stiffness: 480, damping: 28, mass: 0.85 }),
          onComplete: () => {
            el.style.transform = "";
          },
        });
      } else if (phase === "down") {
        animSlot.current = animate(el, {
          translateY: 0.5,
          scale: 0.89,
          duration: 68,
          ease: "outQuad",
        });
      } else {
        const lift = hoveredKeyRef.current[which] && !isBound;
        animSlot.current = animate(el, {
          translateY: lift ? -1 : 0,
          scale: lift ? 1.04 : 1,
          ease: spring({ stiffness: 540, damping: 22, mass: 0.78 }),
          onComplete: () => {
            if (!lift) {
              el.style.transform = "";
            }
          },
        });
      }
    },
    [atMax, atMin, disabled],
  );

  const triggerBoundaryResistance = useCallback((edge: "min" | "max") => {
    setBoundaryState(edge);
    if (boundaryTimerRef.current !== null) {
      window.clearTimeout(boundaryTimerRef.current);
    }
    boundaryTimerRef.current = window.setTimeout(() => {
      setBoundaryState(null);
    }, 380);

    if (prefersReducedMotion() || !frameRef.current) return;

    const frameEl = frameRef.current;
    const dir = edge === "max" ? 1 : -1;
    shakeAnimRef.current?.cancel();
    shakeAnimRef.current = animate(frameEl, {
      translateX: [0, dir * 7, -dir * 5, dir * 3, -dir * 1, 0],
      duration: 360,
      ease: "out(2)",
      onComplete: () => {
        frameEl.style.transform = "";
      },
    });

    const ring = edge === "min" ? decRingRef.current : incRingRef.current;
    const ringSlot = edge === "min" ? decRingAnimRef : incRingAnimRef;
    if (ring) {
      ringSlot.current?.cancel();
      ringSlot.current = animate(ring, {
        scale: [0.9, 1.35],
        opacity: [0.85, 0],
        duration: 340,
        ease: "out(3)",
      });
    }
  }, []);

  const commitValue = useCallback(
    (rawNext: number, attemptedDirection?: -1 | 1) => {
      if (disabled) return;
      const next = clampAndRound(rawNext, min, max, precision);
      if (next === currentValue) {
        if (attemptedDirection === -1 && atMin) {
          triggerBoundaryResistance("min");
        } else if (attemptedDirection === 1 && atMax) {
          triggerBoundaryResistance("max");
        }
        return;
      }
      if (!isControlled) {
        setInternalValue(next);
      }
      onValueChange?.(next);
    },
    [
      atMax,
      atMin,
      currentValue,
      disabled,
      isControlled,
      max,
      min,
      onValueChange,
      precision,
      triggerBoundaryResistance,
    ],
  );

  const handleStep = useCallback(
    (direction: -1 | 1, multiplier = 1) => {
      if (disabled) return;
      if (direction === -1 && atMin) {
        triggerBoundaryResistance("min");
        return;
      }
      if (direction === 1 && atMax) {
        triggerBoundaryResistance("max");
        return;
      }
      triggerKeyPulse(direction > 0 ? "inc" : "dec", false);
      commitValue(currentValue + direction * safeStep * multiplier, direction);
    },
    [
      atMax,
      atMin,
      commitValue,
      currentValue,
      disabled,
      safeStep,
      triggerBoundaryResistance,
      triggerKeyPulse,
    ],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (disabled) return;
      const mult = event.shiftKey ? 10 : 1;

      switch (event.key) {
        case "ArrowUp": {
          event.preventDefault();
          handleStep(1, mult);
          break;
        }
        case "ArrowDown": {
          event.preventDefault();
          handleStep(-1, mult);
          break;
        }
        case "PageUp": {
          event.preventDefault();
          handleStep(1, 10);
          break;
        }
        case "PageDown": {
          event.preventDefault();
          handleStep(-1, 10);
          break;
        }
        case "Home": {
          if (Number.isFinite(min)) {
            event.preventDefault();
            commitValue(min, -1);
          }
          break;
        }
        case "End": {
          if (Number.isFinite(max)) {
            event.preventDefault();
            commitValue(max, 1);
          }
          break;
        }
        default:
          break;
      }
    },
    [commitValue, disabled, handleStep, max, min],
  );

  const handleButtonPointerDown = (
    which: "dec" | "inc",
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (event.button === 0) {
      animateKey(which, "down");
    }
  };

  const stateAttr = disabled ? "disabled" : boundaryState ? "boundary" : "idle";
  const valueText = unit ? `${formattedCurrent} ${unit}` : formattedCurrent;

  return (
    <div
      ref={ref}
      id={controlId}
      className={cn("thesa-stepper-input", className)}
      data-state={stateAttr}
      data-boundary={boundaryState ?? undefined}
      data-at-min={atMin ? "true" : "false"}
      data-at-max={atMax ? "true" : "false"}
      data-value={formattedCurrent}
      data-disabled={disabled ? "true" : undefined}
      {...rest}
    >
      {effect ? (
        <span className="thesa-stepper-input__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={formattedCurrent}
        disabled={disabled}
      />

      {label ? (
        <span id={labelId} className="thesa-stepper-input__label">
          {label}
        </span>
      ) : null}

      <div ref={frameRef} className="thesa-stepper-input__frame">
        <button
          ref={decBtnRef}
          type="button"
          className="thesa-stepper-input__btn thesa-stepper-input__btn--dec"
          data-pulsing={pulsingKey === "dec" ? "true" : "false"}
          onClick={() => handleStep(-1)}
          onPointerEnter={() => animateKey("dec", "enter")}
          onPointerLeave={() => animateKey("dec", "leave")}
          onPointerDown={(e) => handleButtonPointerDown("dec", e)}
          onPointerUp={() => animateKey("dec", "up")}
          onPointerCancel={() => animateKey("dec", "leave")}
          disabled={disabled}
          aria-disabled={disabled || atMin ? "true" : undefined}
          aria-label={label ? `Decrease ${label}` : "Decrease value"}
          tabIndex={disabled ? -1 : 0}
        >
          <span
            ref={decRingRef}
            className="thesa-stepper-input__btn-ring"
            aria-hidden="true"
          />
          <svg
            className="thesa-stepper-input__icon"
            viewBox="0 0 14 14"
            width="14"
            height="14"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3.25 7H10.75"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <div
          role="spinbutton"
          tabIndex={disabled ? -1 : 0}
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : "Numeric value"}
          aria-valuenow={currentValue}
          aria-valuemin={Number.isFinite(min) ? min : undefined}
          aria-valuemax={Number.isFinite(max) ? max : undefined}
          aria-valuetext={valueText}
          aria-disabled={disabled ? "true" : undefined}
          className="thesa-stepper-input__readout"
          onKeyDown={handleKeyDown}
        >
          <span className="thesa-stepper-input__slot" aria-live="polite" aria-atomic="true">
            {rollState.ghost !== null ? (
              <span
                ref={ghostValueRef}
                className="thesa-stepper-input__digit thesa-stepper-input__digit--ghost"
                aria-hidden="true"
              >
                {rollState.ghost}
              </span>
            ) : null}
            <span ref={currentValueRef} className="thesa-stepper-input__digit">
              {formattedCurrent}
            </span>
          </span>
          {unit ? <span className="thesa-stepper-input__unit">{unit}</span> : null}
        </div>

        <button
          ref={incBtnRef}
          type="button"
          className="thesa-stepper-input__btn thesa-stepper-input__btn--inc"
          data-pulsing={pulsingKey === "inc" ? "true" : "false"}
          onClick={() => handleStep(1)}
          onPointerEnter={() => animateKey("inc", "enter")}
          onPointerLeave={() => animateKey("inc", "leave")}
          onPointerDown={(e) => handleButtonPointerDown("inc", e)}
          onPointerUp={() => animateKey("inc", "up")}
          onPointerCancel={() => animateKey("inc", "leave")}
          disabled={disabled}
          aria-disabled={disabled || atMax ? "true" : undefined}
          aria-label={label ? `Increase ${label}` : "Increase value"}
          tabIndex={disabled ? -1 : 0}
        >
          <span
            ref={incRingRef}
            className="thesa-stepper-input__btn-ring"
            aria-hidden="true"
          />
          <svg
            className="thesa-stepper-input__icon"
            viewBox="0 0 14 14"
            width="14"
            height="14"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M7 3.25V10.75M3.25 7H10.75"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>
    </div>
  );
}

export default StepperInput;
