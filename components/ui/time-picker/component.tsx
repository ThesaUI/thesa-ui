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

interface ParsedTime {
  hours24: number;
  minutes: number;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

function normalizeStep(step: number): number {
  if (!Number.isFinite(step) || step < 1) return 1;
  return Math.min(30, Math.max(1, Math.round(step)));
}

function snapMinutes(minutes: number, step: number): number {
  const wrapped = ((minutes % 60) + 60) % 60;
  if (step <= 1) return wrapped;
  const snapped = Math.round(wrapped / step) * step;
  return ((snapped % 60) + 60) % 60;
}

function parseTimeString(raw: string | undefined, step: number): ParsedTime {
  if (!raw || typeof raw !== "string") {
    return { hours24: 9, minutes: 30 };
  }
  const trimmed = raw.trim().toUpperCase();
  const match = /^(\d{1,2})\s*:\s*(\d{1,2})(?:\s*(AM|PM))?$/.exec(trimmed);
  if (!match) {
    return { hours24: 9, minutes: 30 };
  }
  let h = Number(match[1]);
  const m = Number(match[2]);
  const meridiem = match[3];

  if (!Number.isFinite(h) || !Number.isFinite(m)) {
    return { hours24: 9, minutes: 30 };
  }

  if (meridiem === "AM") {
    h = h % 12;
  } else if (meridiem === "PM") {
    h = (h % 12) + 12;
  } else {
    h = ((h % 24) + 24) % 24;
  }

  return {
    hours24: h,
    minutes: snapMinutes(m, step),
  };
}

function formatCanonical24(hours24: number, minutes: number): string {
  return `${pad2(((hours24 % 24) + 24) % 24)}:${pad2(((minutes % 60) + 60) % 60)}`;
}

function getDisplayHour(hours24: number, format: "12h" | "24h"): number {
  if (format === "24h") return hours24;
  const mod = hours24 % 12;
  return mod === 0 ? 12 : mod;
}

function getPeriod(hours24: number): "AM" | "PM" {
  return hours24 >= 12 ? "PM" : "AM";
}

export interface TimePickerProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  format?: "12h" | "24h";
  minuteStep?: number;
  label?: string;
  name?: string;
  disabled?: boolean;
  effect?: ReactNode;
}

interface ColumnRoll {
  display: string;
  ghost: string | null;
  dir: 1 | -1;
  rev: number;
}

type ButtonKey = "hInc" | "hDec" | "mInc" | "mDec";

export function TimePicker({
  ref,
  value,
  defaultValue = "09:30",
  onValueChange,
  format = "12h",
  minuteStep = 1,
  label,
  name,
  disabled = false,
  effect,
  className,
  id,
  ...rest
}: TimePickerProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;

  const safeStep = normalizeStep(minuteStep);
  const initialParsed = parseTimeString(defaultValue, safeStep);
  const isControlled = value !== undefined;

  const [internalTime, setInternalTime] = useState<ParsedTime>(initialParsed);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);
  const isDisabled = Boolean(disabled) || fieldsetDisabled;

  const currentTime = isControlled ? parseTimeString(value, safeStep) : internalTime;
  const displayHourNum = getDisplayHour(currentTime.hours24, format);
  const displayHourText = pad2(displayHourNum);
  const displayMinuteText = pad2(currentTime.minutes);
  const currentPeriod = getPeriod(currentTime.hours24);
  const canonicalValue = formatCanonical24(currentTime.hours24, currentTime.minutes);

  const [hourRoll, setHourRoll] = useState<ColumnRoll>({
    display: displayHourText,
    ghost: null,
    dir: 1,
    rev: 0,
  });

  const [minuteRoll, setMinuteRoll] = useState<ColumnRoll>({
    display: displayMinuteText,
    ghost: null,
    dir: 1,
    rev: 0,
  });

  const hourRollDirRef = useRef<1 | -1>(1);
  const minuteRollDirRef = useRef<1 | -1>(1);

  if (hourRoll.display !== displayHourText) {
    const prevNum = Number(hourRoll.display);
    const nextNum = Number(displayHourText);
    const inferredDir: 1 | -1 =
      nextNum === prevNum
        ? hourRollDirRef.current
        : nextNum > prevNum
          ? 1
          : -1;
    setHourRoll({
      display: displayHourText,
      ghost: hourRoll.display,
      dir: hourRollDirRef.current || inferredDir,
      rev: hourRoll.rev + 1,
    });
  }

  if (minuteRoll.display !== displayMinuteText) {
    const prevNum = Number(minuteRoll.display);
    const nextNum = Number(displayMinuteText);
    const inferredDir: 1 | -1 =
      nextNum === prevNum
        ? minuteRollDirRef.current
        : nextNum > prevNum
          ? 1
          : -1;
    setMinuteRoll({
      display: displayMinuteText,
      ghost: minuteRoll.display,
      dir: minuteRollDirRef.current || inferredDir,
      rev: minuteRoll.rev + 1,
    });
  }

  const [pulsingKey, setPulsingKey] = useState<ButtonKey | null>(null);

  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const hourCurrentRef = useRef<HTMLSpanElement | null>(null);
  const hourGhostRef = useRef<HTMLSpanElement | null>(null);
  const minCurrentRef = useRef<HTMLSpanElement | null>(null);
  const minGhostRef = useRef<HTMLSpanElement | null>(null);

  const btnRefs = useRef<Record<ButtonKey, HTMLButtonElement | null>>({
    hInc: null,
    hDec: null,
    mInc: null,
    mDec: null,
  });
  const ringRefs = useRef<Record<ButtonKey, HTMLSpanElement | null>>({
    hInc: null,
    hDec: null,
    mInc: null,
    mDec: null,
  });

  const periodTrackRef = useRef<HTMLDivElement | null>(null);
  const periodPillRef = useRef<HTMLSpanElement | null>(null);
  const amBtnRef = useRef<HTMLButtonElement | null>(null);
  const pmBtnRef = useRef<HTMLButtonElement | null>(null);

  const hourAnimRef = useRef<JSAnimation | null>(null);
  const hourGhostAnimRef = useRef<JSAnimation | null>(null);
  const minAnimRef = useRef<JSAnimation | null>(null);
  const minGhostAnimRef = useRef<JSAnimation | null>(null);
  const btnAnimsRef = useRef<Partial<Record<ButtonKey, JSAnimation>>>({});
  const ringAnimsRef = useRef<Partial<Record<ButtonKey, JSAnimation>>>({});
  const periodPillAnimRef = useRef<JSAnimation | null>(null);

  const lastHourRevRef = useRef<number>(0);
  const lastMinRevRef = useRef<number>(0);
  const hourGhostTimerRef = useRef<number | null>(null);
  const minGhostTimerRef = useRef<number | null>(null);
  const pulseTimerRef = useRef<number | null>(null);
  const periodInitRef = useRef<boolean>(false);

  const cancelAllAnimations = useCallback(() => {
    hourAnimRef.current?.cancel();
    hourGhostAnimRef.current?.cancel();
    minAnimRef.current?.cancel();
    minGhostAnimRef.current?.cancel();
    periodPillAnimRef.current?.cancel();
    const btnAnims = btnAnimsRef.current;
    (Object.keys(btnAnims) as ButtonKey[]).forEach((k) => {
      btnAnims[k]?.cancel();
    });
    const ringAnims = ringAnimsRef.current;
    (Object.keys(ringAnims) as ButtonKey[]).forEach((k) => {
      ringAnims[k]?.cancel();
    });
  }, []);

  useEffect(() => {
    return () => {
      cancelAllAnimations();
      if (hourGhostTimerRef.current !== null) window.clearTimeout(hourGhostTimerRef.current);
      if (minGhostTimerRef.current !== null) window.clearTimeout(minGhostTimerRef.current);
      if (pulseTimerRef.current !== null) window.clearTimeout(pulseTimerRef.current);
    };
  }, [cancelAllAnimations]);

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
      const resetParsed = parseTimeString(defaultValue, safeStep);
      if (!isControlled) {
        setInternalTime(resetParsed);
      }
      onValueChange?.(formatCanonical24(resetParsed.hours24, resetParsed.minutes));
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, isControlled, onValueChange, safeStep]);

  const triggerButtonPulse = useCallback(
    (key: ButtonKey, scalePop: boolean) => {
      if (isDisabled) return;
      setPulsingKey(key);
      if (pulseTimerRef.current !== null) {
        window.clearTimeout(pulseTimerRef.current);
      }
      pulseTimerRef.current = window.setTimeout(() => {
        setPulsingKey(null);
      }, 260);

      if (prefersReducedMotion()) return;

      const ring = ringRefs.current[key];
      if (ring) {
        ringAnimsRef.current[key]?.cancel();
        ringAnimsRef.current[key] = animate(ring, {
          scale: [0.85, 1.38],
          opacity: [0.85, 0],
          duration: 360,
          ease: "out(3)",
        });
      }

      if (scalePop) {
        const btn = btnRefs.current[key];
        if (btn) {
          btnAnimsRef.current[key]?.cancel();
          btnAnimsRef.current[key] = animate(btn, {
            scale: [0.91, 1.06, 1],
            duration: 260,
            ease: spring({ stiffness: 520, damping: 22, mass: 0.78 }),
            onComplete: () => {
              btn.style.transform = "";
            },
          });
        }
      }
    },
    [isDisabled]
  );

  // Synchronous vertical odometer slot-roll for Hours
  useIsomorphicLayoutEffect(() => {
    if (hourRoll.rev === 0 || hourRoll.rev === lastHourRevRef.current) return;
    lastHourRevRef.current = hourRoll.rev;

    if (hourGhostTimerRef.current !== null) {
      window.clearTimeout(hourGhostTimerRef.current);
      hourGhostTimerRef.current = null;
    }

    if (prefersReducedMotion()) {
      setHourRoll((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
      return;
    }

    const dir = hourRoll.dir;
    hourAnimRef.current?.cancel();
    if (hourCurrentRef.current) {
      const el = hourCurrentRef.current;
      hourAnimRef.current = animate(el, {
        translateY: [dir > 0 ? 18 : -18, 0],
        scale: [0.88, 1],
        opacity: [0.08, 1],
        ease: spring({ stiffness: 490, damping: 27, mass: 0.8 }),
        onComplete: () => {
          el.style.transform = "";
          el.style.opacity = "";
        },
      });
    }

    hourGhostAnimRef.current?.cancel();
    if (hourGhostRef.current) {
      hourGhostAnimRef.current = animate(hourGhostRef.current, {
        translateY: [0, dir > 0 ? -18 : 18],
        scale: [1, 0.86],
        opacity: [0.6, 0],
        duration: 180,
        ease: "out(3)",
      });
    }

    hourGhostTimerRef.current = window.setTimeout(() => {
      setHourRoll((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
    }, 200);
  }, [hourRoll.dir, hourRoll.rev]);

  // Synchronous vertical odometer slot-roll for Minutes
  useIsomorphicLayoutEffect(() => {
    if (minuteRoll.rev === 0 || minuteRoll.rev === lastMinRevRef.current) return;
    lastMinRevRef.current = minuteRoll.rev;

    if (minGhostTimerRef.current !== null) {
      window.clearTimeout(minGhostTimerRef.current);
      minGhostTimerRef.current = null;
    }

    if (prefersReducedMotion()) {
      setMinuteRoll((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
      return;
    }

    const dir = minuteRoll.dir;
    minAnimRef.current?.cancel();
    if (minCurrentRef.current) {
      const el = minCurrentRef.current;
      minAnimRef.current = animate(el, {
        translateY: [dir > 0 ? 18 : -18, 0],
        scale: [0.88, 1],
        opacity: [0.08, 1],
        ease: spring({ stiffness: 490, damping: 27, mass: 0.8 }),
        onComplete: () => {
          el.style.transform = "";
          el.style.opacity = "";
        },
      });
    }

    minGhostAnimRef.current?.cancel();
    if (minGhostRef.current) {
      minGhostAnimRef.current = animate(minGhostRef.current, {
        translateY: [0, dir > 0 ? -18 : 18],
        scale: [1, 0.86],
        opacity: [0.6, 0],
        duration: 180,
        ease: "out(3)",
      });
    }

    minGhostTimerRef.current = window.setTimeout(() => {
      setMinuteRoll((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
    }, 200);
  }, [minuteRoll.dir, minuteRoll.rev]);

  // Shared-layout spring-gliding AM/PM capsule (exact integer width & translateX, zero scaleX warp)
  const syncPeriodPill = useCallback(
    (shouldAnimate: boolean) => {
      if (format !== "12h") return;
      const pill = periodPillRef.current;
      const targetBtn = currentPeriod === "AM" ? amBtnRef.current : pmBtnRef.current;
      if (!pill || !targetBtn) return;

      const targetX = Math.round(targetBtn.offsetLeft);
      const targetW = Math.round(targetBtn.offsetWidth);
      const targetH = Math.round(targetBtn.offsetHeight);

      periodPillAnimRef.current?.cancel();
      periodPillAnimRef.current = null;

      pill.style.width = `${targetW}px`;
      pill.style.height = `${targetH}px`;

      if (!shouldAnimate || !periodInitRef.current || prefersReducedMotion()) {
        pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
        pill.style.opacity = "1";
        periodInitRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      periodPillAnimRef.current = animate(pill, {
        translateX: targetX,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.84 }),
        onComplete: () => {
          pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
    },
    [currentPeriod, format]
  );

  useIsomorphicLayoutEffect(() => {
    syncPeriodPill(true);
  }, [syncPeriodPill]);

  useEffect(() => {
    if (format !== "12h") {
      periodInitRef.current = false;
      return;
    }
    const track = periodTrackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      syncPeriodPill(false);
    });
    ro.observe(track);
    return () => ro.disconnect();
  }, [format, syncPeriodPill]);

  const commitTime = useCallback(
    (nextHours24: number, nextMinutes: number) => {
      if (isDisabled) return;
      const normalizedH = ((nextHours24 % 24) + 24) % 24;
      const normalizedM = snapMinutes(nextMinutes, safeStep);
      const next: ParsedTime = { hours24: normalizedH, minutes: normalizedM };
      if (!isControlled) {
        setInternalTime(next);
      }
      onValueChange?.(formatCanonical24(normalizedH, normalizedM));
    },
    [isControlled, isDisabled, onValueChange, safeStep]
  );

  const stepHour = useCallback(
    (delta: number) => {
      if (isDisabled) return;
      const dir: 1 | -1 = delta >= 0 ? 1 : -1;
      hourRollDirRef.current = dir;
      triggerButtonPulse(dir > 0 ? "hInc" : "hDec", true);

      if (format === "12h") {
        const isPm = currentTime.hours24 >= 12;
        const base12 = currentTime.hours24 % 12;
        const next12 = ((base12 + delta) % 12 + 12) % 12;
        commitTime(next12 + (isPm ? 12 : 0), currentTime.minutes);
      } else {
        commitTime(currentTime.hours24 + delta, currentTime.minutes);
      }
    },
    [commitTime, currentTime.hours24, currentTime.minutes, format, isDisabled, triggerButtonPulse]
  );

  const stepMinute = useCallback(
    (deltaSteps: number) => {
      if (isDisabled) return;
      const dir: 1 | -1 = deltaSteps >= 0 ? 1 : -1;
      minuteRollDirRef.current = dir;
      triggerButtonPulse(dir > 0 ? "mInc" : "mDec", true);
      commitTime(currentTime.hours24, currentTime.minutes + deltaSteps * safeStep);
    },
    [commitTime, currentTime.hours24, currentTime.minutes, isDisabled, safeStep, triggerButtonPulse]
  );

  const setPeriod = useCallback(
    (nextPeriod: "AM" | "PM") => {
      if (isDisabled || currentPeriod === nextPeriod) return;
      const nextH =
        nextPeriod === "PM"
          ? (currentTime.hours24 % 12) + 12
          : currentTime.hours24 % 12;
      commitTime(nextH, currentTime.minutes);
    },
    [commitTime, currentPeriod, currentTime.hours24, currentTime.minutes, isDisabled]
  );

  const animatePress = useCallback(
    (key: ButtonKey, phase: "down" | "up" | "leave") => {
      if (isDisabled || prefersReducedMotion()) return;
      const btn = btnRefs.current[key];
      if (!btn) return;
      btnAnimsRef.current[key]?.cancel();
      if (phase === "down") {
        btnAnimsRef.current[key] = animate(btn, {
          scale: 0.9,
          duration: 65,
          ease: "outQuad",
        });
      } else {
        btnAnimsRef.current[key] = animate(btn, {
          scale: 1,
          ease: spring({ stiffness: 520, damping: 24, mass: 0.8 }),
          onComplete: () => {
            btn.style.transform = "";
          },
        });
      }
    },
    [isDisabled]
  );

  const handleHourKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    const mult = event.shiftKey ? 3 : 1;
    switch (event.key) {
      case "ArrowUp":
        event.preventDefault();
        stepHour(mult);
        break;
      case "ArrowDown":
        event.preventDefault();
        stepHour(-mult);
        break;
      case "PageUp":
        event.preventDefault();
        stepHour(3);
        break;
      case "PageDown":
        event.preventDefault();
        stepHour(-3);
        break;
      case "Home":
        event.preventDefault();
        hourRollDirRef.current = -1;
        commitTime(format === "12h" ? (currentPeriod === "PM" ? 13 : 1) : 0, currentTime.minutes);
        break;
      case "End":
        event.preventDefault();
        hourRollDirRef.current = 1;
        commitTime(format === "12h" ? (currentPeriod === "PM" ? 12 : 0) : 23, currentTime.minutes);
        break;
      default:
        break;
    }
  };

  const handleMinuteKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    const mult = event.shiftKey ? 5 : 1;
    switch (event.key) {
      case "ArrowUp":
        event.preventDefault();
        stepMinute(mult);
        break;
      case "ArrowDown":
        event.preventDefault();
        stepMinute(-mult);
        break;
      case "PageUp":
        event.preventDefault();
        stepMinute(5);
        break;
      case "PageDown":
        event.preventDefault();
        stepMinute(-5);
        break;
      case "Home":
        event.preventDefault();
        minuteRollDirRef.current = -1;
        commitTime(currentTime.hours24, 0);
        break;
      case "End":
        event.preventDefault();
        minuteRollDirRef.current = 1;
        commitTime(currentTime.hours24, 60 - safeStep);
        break;
      default:
        break;
    }
  };

  const handlePointerDown = (key: ButtonKey, event: PointerEvent<HTMLButtonElement>) => {
    if (event.button === 0) {
      animatePress(key, "down");
    }
  };

  const renderStepButton = (
    key: ButtonKey,
    direction: "inc" | "dec",
    ariaLabel: string,
    onStep: () => void
  ) => (
    <button
      ref={(node) => {
        btnRefs.current[key] = node;
      }}
      type="button"
      className="thesa-time-picker__btn"
      data-dir={direction}
      data-pulsing={pulsingKey === key ? "true" : "false"}
      disabled={isDisabled}
      aria-label={ariaLabel}
      onClick={onStep}
      onPointerDown={(e) => handlePointerDown(key, e)}
      onPointerUp={() => animatePress(key, "up")}
      onPointerLeave={() => animatePress(key, "leave")}
      onPointerCancel={() => animatePress(key, "leave")}
    >
      <span
        ref={(node) => {
          ringRefs.current[key] = node;
        }}
        className="thesa-time-picker__btn-ring"
        aria-hidden="true"
      />
      <svg
        className="thesa-time-picker__icon"
        viewBox="0 0 14 14"
        width="14"
        height="14"
        fill="none"
        aria-hidden="true"
      >
        {direction === "inc" ? (
          <path
            d="M3.5 8.5L7 5L10.5 8.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        ) : (
          <path
            d="M3.5 5.5L7 9L10.5 5.5"
            stroke="currentColor"
            strokeWidth="1.65"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}
      </svg>
    </button>
  );

  return (
    <div
      ref={ref}
      id={controlId}
      className={cn("thesa-time-picker", className)}
      data-state={isDisabled ? "disabled" : "idle"}
      data-format={format}
      data-period={format === "12h" ? currentPeriod : undefined}
      data-value={canonicalValue}
      data-disabled={isDisabled ? "true" : undefined}
      {...rest}
    >
      {effect ? (
        <span className="thesa-time-picker__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={canonicalValue}
        disabled={disabled}
      />

      {label ? (
        <div className="thesa-time-picker__header">
          <span id={labelId} className="thesa-time-picker__label">
            {label}
          </span>
          <span className="thesa-time-picker__badge" aria-hidden="true">
            {format === "12h"
              ? `${displayHourText}:${displayMinuteText} ${currentPeriod}`
              : `${displayHourText}:${displayMinuteText}`}
          </span>
        </div>
      ) : null}

      <div
        className="thesa-time-picker__capsule"
        role="group"
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : "Time selector"}
      >
        {/* Hours Column */}
        <div className="thesa-time-picker__column">
          {renderStepButton("hInc", "inc", "Increase hour", () => stepHour(1))}

          <div
            role="spinbutton"
            tabIndex={isDisabled ? -1 : 0}
            aria-label="Hours"
            aria-valuenow={displayHourNum}
            aria-valuemin={format === "12h" ? 1 : 0}
            aria-valuemax={format === "12h" ? 12 : 23}
            aria-valuetext={`${displayHourText} hours`}
            aria-disabled={isDisabled ? "true" : undefined}
            className="thesa-time-picker__readout"
            onKeyDown={handleHourKeyDown}
          >
            <span className="thesa-time-picker__slot" aria-live="polite" aria-atomic="true">
              {hourRoll.ghost !== null ? (
                <span
                  ref={hourGhostRef}
                  className="thesa-time-picker__digit thesa-time-picker__digit--ghost"
                  aria-hidden="true"
                >
                  {hourRoll.ghost}
                </span>
              ) : null}
              <span ref={hourCurrentRef} className="thesa-time-picker__digit">
                {displayHourText}
              </span>
            </span>
          </div>

          {renderStepButton("hDec", "dec", "Decrease hour", () => stepHour(-1))}
        </div>

        {/* Colon Dots */}
        <div className="thesa-time-picker__colon" aria-hidden="true">
          <span className="thesa-time-picker__dot" />
          <span className="thesa-time-picker__dot" />
        </div>

        {/* Minutes Column */}
        <div className="thesa-time-picker__column">
          {renderStepButton("mInc", "inc", "Increase minute", () => stepMinute(1))}

          <div
            role="spinbutton"
            tabIndex={isDisabled ? -1 : 0}
            aria-label="Minutes"
            aria-valuenow={currentTime.minutes}
            aria-valuemin={0}
            aria-valuemax={59}
            aria-valuetext={`${displayMinuteText} minutes`}
            aria-disabled={isDisabled ? "true" : undefined}
            className="thesa-time-picker__readout"
            onKeyDown={handleMinuteKeyDown}
          >
            <span className="thesa-time-picker__slot" aria-live="polite" aria-atomic="true">
              {minuteRoll.ghost !== null ? (
                <span
                  ref={minGhostRef}
                  className="thesa-time-picker__digit thesa-time-picker__digit--ghost"
                  aria-hidden="true"
                >
                  {minuteRoll.ghost}
                </span>
              ) : null}
              <span ref={minCurrentRef} className="thesa-time-picker__digit">
                {displayMinuteText}
              </span>
            </span>
          </div>

          {renderStepButton("mDec", "dec", "Decrease minute", () => stepMinute(-1))}
        </div>

        {/* Shared-Layout Spring-Gliding AM/PM Capsule */}
        {format === "12h" ? (
          <div
            ref={periodTrackRef}
            className="thesa-time-picker__period"
            role="radiogroup"
            aria-label="Period"
          >
            <span ref={periodPillRef} className="thesa-time-picker__period-pill" aria-hidden="true" />
            <button
              ref={amBtnRef}
              type="button"
              role="radio"
              aria-checked={currentPeriod === "AM"}
              disabled={isDisabled}
              className="thesa-time-picker__period-btn"
              data-active={currentPeriod === "AM" ? "true" : "false"}
              onClick={() => setPeriod("AM")}
            >
              AM
            </button>
            <button
              ref={pmBtnRef}
              type="button"
              role="radio"
              aria-checked={currentPeriod === "PM"}
              disabled={isDisabled}
              className="thesa-time-picker__period-btn"
              data-active={currentPeriod === "PM" ? "true" : "false"}
              onClick={() => setPeriod("PM")}
            >
              PM
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default TimePicker;
