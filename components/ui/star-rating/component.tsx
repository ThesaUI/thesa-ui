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
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clampRating(value: number, max: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.min(max, Math.max(0, Math.round(value)));
}

interface SparkParticle {
  id: string;
  tone: "gold" | "amber" | "prism";
  size: number;
  dx: number;
  dy: number;
  spin: number;
  duration: number;
  delay: number;
}

const STAR_SPARKLES: readonly SparkParticle[] = [
  { id: "sp1", tone: "gold", size: 9, dx: -17, dy: -15, spin: -130, duration: 460, delay: 0 },
  { id: "sp2", tone: "amber", size: 8, dx: 18, dy: -13, spin: 140, duration: 440, delay: 20 },
  { id: "sp3", tone: "prism", size: 7, dx: -14, dy: 16, spin: -115, duration: 430, delay: 28 },
  { id: "sp4", tone: "gold", size: 8, dx: 15, dy: 15, spin: 125, duration: 450, delay: 14 },
];

export interface StarRatingProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  value?: number;
  defaultValue?: number;
  onValueChange?: (value: number) => void;
  max?: number;
  label?: string;
  showValue?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  name?: string;
  effect?: ReactNode;
}

interface ValueRollState {
  value: number;
  ghost: string | null;
  dir: 1 | -1;
  rev: number;
}

export function StarRating({
  ref,
  value,
  defaultValue = 0,
  onValueChange,
  max = 5,
  label,
  showValue = true,
  readOnly = false,
  disabled = false,
  name,
  effect,
  className,
  id,
  ...rest
}: StarRatingProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;

  const safeMax = Math.min(10, Math.max(1, Math.round(Number.isFinite(max) ? max : 5)));
  const initialVal = clampRating(defaultValue, safeMax);
  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = useState<number>(initialVal);
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [burstIndex, setBurstIndex] = useState<number | null>(null);
  const [burstRev, setBurstRev] = useState<number>(0);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);

  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isInteractive = !isDisabled && !readOnly;
  const currentValue = clampRating(isControlled ? value : internalValue, safeMax);
  const displayValue = hoveredStar !== null && isInteractive ? hoveredStar : currentValue;

  const [rollState, setRollState] = useState<ValueRollState>({
    value: currentValue,
    ghost: null,
    dir: 1,
    rev: 0,
  });

  if (rollState.value !== currentValue) {
    setRollState({
      value: currentValue,
      ghost: String(rollState.value),
      dir: currentValue >= rollState.value ? 1 : -1,
      rev: rollState.rev + 1,
    });
  }

  const starBtnRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const starSvgRefs = useRef<Array<SVGSVGElement | null>>([]);
  const sparkleWrapRef = useRef<HTMLSpanElement | null>(null);
  const sparkleRingRef = useRef<HTMLSpanElement | null>(null);
  const currentDigitRef = useRef<HTMLSpanElement | null>(null);
  const ghostDigitRef = useRef<HTMLSpanElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const waveAnimRef = useRef<JSAnimation | null>(null);
  const popAnimRef = useRef<JSAnimation | null>(null);
  const burstAnimsRef = useRef<JSAnimation[]>([]);
  const rollAnimRef = useRef<JSAnimation | null>(null);
  const ghostAnimRef = useRef<JSAnimation | null>(null);
  const ghostTimerRef = useRef<number | null>(null);
  const lastRollRevRef = useRef<number>(0);
  const prevValueRef = useRef<number>(currentValue);

  const cancelBurst = useCallback(() => {
    for (const anim of burstAnimsRef.current) {
      anim.cancel();
    }
    burstAnimsRef.current = [];
  }, []);

  useEffect(() => {
    return () => {
      waveAnimRef.current?.cancel();
      popAnimRef.current?.cancel();
      rollAnimRef.current?.cancel();
      ghostAnimRef.current?.cancel();
      cancelBurst();
      if (ghostTimerRef.current !== null) window.clearTimeout(ghostTimerRef.current);
    };
  }, [cancelBurst]);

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
        setInternalValue(initialVal);
      }
      onValueChange?.(initialVal);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [initialVal, isControlled, onValueChange]);

  // Trigger lock-in burst whenever rating increases or changes to a non-zero star
  useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = currentValue;
    if (prev === currentValue || currentValue <= 0) return;

    const starIdx = currentValue - 1;
    setBurstIndex(starIdx);
    setBurstRev((r) => r + 1);

    if (prefersReducedMotion()) return;

    const svgEl = starSvgRefs.current[starIdx];
    if (svgEl) {
      popAnimRef.current?.cancel();
      popAnimRef.current = animate(svgEl, {
        scale: [0.76, 1.26, 1],
        rotate: [-10, 5, 0],
        ease: spring({ stiffness: 520, damping: 18, mass: 0.78 }),
        onComplete: () => {
          svgEl.style.transform = "";
        },
      });
    }
  }, [currentValue]);

  // Fire mini 4-star starlight sparkle burst around the newly locked-in star
  useIsomorphicLayoutEffect(() => {
    if (burstRev === 0 || burstIndex === null || prefersReducedMotion()) return;
    cancelBurst();

    const ring = sparkleRingRef.current;
    if (ring) {
      burstAnimsRef.current.push(
        animate(ring, {
          scale: [0.55, 1.85],
          opacity: [0.88, 0],
          duration: 380,
          ease: "out(3)",
        })
      );
    }

    const wrap = sparkleWrapRef.current;
    if (wrap) {
      const nodes = wrap.querySelectorAll(".thesa-star-rating__spark");
      nodes.forEach((node, idx) => {
        const cfg = STAR_SPARKLES[idx];
        if (!cfg) return;
        burstAnimsRef.current.push(
          animate(node, {
            translateX: [0, cfg.dx],
            translateY: [0, cfg.dy],
            scale: [0.25, 1.2, 0],
            rotate: [0, cfg.spin],
            opacity: [0, 1, 0.92, 0],
            duration: cfg.duration,
            delay: cfg.delay,
            ease: "out(3)",
          })
        );
      });
    }
  }, [burstIndex, burstRev, cancelBurst]);

  // Hover cascading wave lift using Anime.js stagger
  useEffect(() => {
    if (!isInteractive || prefersReducedMotion()) return;

    const allSvgs = starSvgRefs.current.filter((el): el is SVGSVGElement => el !== null);
    if (allSvgs.length === 0) return;

    waveAnimRef.current?.cancel();

    if (hoveredStar !== null) {
      const lifted = allSvgs.slice(0, hoveredStar);
      const resting = allSvgs.slice(hoveredStar);
      if (lifted.length > 0) {
        waveAnimRef.current = animate(lifted, {
          translateY: -2.5,
          scale: 1.09,
          delay: stagger(28),
          ease: spring({ stiffness: 500, damping: 22, mass: 0.78 }),
        });
      }
      if (resting.length > 0) {
        animate(resting, {
          translateY: 0,
          scale: 1,
          duration: 160,
          ease: "out(3)",
          onComplete: () => {
            for (const el of resting) el.style.transform = "";
          },
        });
      }
    } else {
      waveAnimRef.current = animate(allSvgs, {
        translateY: 0,
        scale: 1,
        delay: stagger(18),
        ease: spring({ stiffness: 460, damping: 26, mass: 0.85 }),
        onComplete: () => {
          for (const el of allSvgs) el.style.transform = "";
        },
      });
    }
  }, [hoveredStar, isInteractive]);

  // Smooth rolling value pill odometer
  useIsomorphicLayoutEffect(() => {
    if (rollState.rev === 0 || rollState.rev === lastRollRevRef.current) return;
    lastRollRevRef.current = rollState.rev;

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
    if (currentDigitRef.current) {
      const el = currentDigitRef.current;
      rollAnimRef.current = animate(el, {
        translateY: [dir > 0 ? 14 : -14, 0],
        opacity: [0.1, 1],
        ease: spring({ stiffness: 500, damping: 28, mass: 0.8 }),
        onComplete: () => {
          el.style.transform = "";
          el.style.opacity = "";
        },
      });
    }

    ghostAnimRef.current?.cancel();
    if (ghostDigitRef.current) {
      ghostAnimRef.current = animate(ghostDigitRef.current, {
        translateY: [0, dir > 0 ? -14 : 14],
        opacity: [0.6, 0],
        duration: 160,
        ease: "out(3)",
      });
    }

    ghostTimerRef.current = window.setTimeout(() => {
      setRollState((prev) => (prev.ghost !== null ? { ...prev, ghost: null } : prev));
    }, 185);
  }, [rollState.dir, rollState.rev]);

  const commitRating = useCallback(
    (nextRating: number) => {
      if (!isInteractive) return;
      const clamped = clampRating(nextRating, safeMax);
      if (!isControlled) {
        setInternalValue(clamped);
      }
      onValueChange?.(clamped);
    },
    [isControlled, isInteractive, onValueChange, safeMax]
  );

  const handleKeyDown = (starNumber: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (!isInteractive) return;
    let nextStar: number | null = null;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowUp":
        event.preventDefault();
        nextStar = Math.min(safeMax, (currentValue > 0 ? currentValue : starNumber - 1) + 1);
        break;
      case "ArrowLeft":
      case "ArrowDown":
        event.preventDefault();
        nextStar = Math.max(1, (currentValue > 0 ? currentValue : starNumber + 1) - 1);
        break;
      case "Home":
        event.preventDefault();
        nextStar = 1;
        break;
      case "End":
        event.preventDefault();
        nextStar = safeMax;
        break;
      default:
        return;
    }

    if (nextStar !== null) {
      commitRating(nextStar);
      starBtnRefs.current[nextStar - 1]?.focus();
    }
  };

  const stars = Array.from({ length: safeMax }, (_, i) => i + 1);

  return (
    <div
      ref={ref}
      id={controlId}
      className={cn("thesa-star-rating", className)}
      data-state={isDisabled ? "disabled" : readOnly ? "readonly" : "idle"}
      data-value={currentValue}
      data-max={safeMax}
      data-disabled={isDisabled ? "true" : undefined}
      data-readonly={readOnly ? "true" : undefined}
      {...rest}
    >
      {effect ? (
        <span className="thesa-star-rating__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={String(currentValue)}
        disabled={disabled}
      />

      {label ? (
        <span id={labelId} className="thesa-star-rating__label">
          {label}
        </span>
      ) : null}

      <div className="thesa-star-rating__row">
        <div
          className="thesa-star-rating__tray"
          role="radiogroup"
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : "Star rating"}
          aria-readonly={readOnly ? "true" : undefined}
          onPointerLeave={() => setHoveredStar(null)}
        >
          {stars.map((starNumber, idx) => {
            const isFilled = starNumber <= displayValue;
            const isPreview =
              hoveredStar !== null && isInteractive && starNumber <= hoveredStar;
            const isSelected = starNumber === currentValue;
            const isTabbable =
              isInteractive && (isSelected || (currentValue === 0 && idx === 0));

            return (
              <button
                key={starNumber}
                ref={(node) => {
                  starBtnRefs.current[idx] = node;
                }}
                type="button"
                role="radio"
                aria-checked={isSelected}
                aria-label={`${starNumber} ${starNumber === 1 ? "star" : "stars"} out of ${safeMax}`}
                disabled={isDisabled}
                tabIndex={isTabbable ? 0 : -1}
                className="thesa-star-rating__star"
                data-filled={isFilled ? "true" : "false"}
                data-preview={isPreview ? "true" : "false"}
                data-selected={isSelected ? "true" : "false"}
                onPointerEnter={() => {
                  if (isInteractive) setHoveredStar(starNumber);
                }}
                onClick={() => {
                  if (isInteractive) commitRating(starNumber);
                }}
                onKeyDown={(e) => handleKeyDown(starNumber, e)}
              >
                {burstIndex === idx ? (
                  <span
                    ref={sparkleWrapRef}
                    className="thesa-star-rating__sparkles"
                    aria-hidden="true"
                  >
                    <span ref={sparkleRingRef} className="thesa-star-rating__spark-ring" />
                    {STAR_SPARKLES.map((sp) => (
                      <svg
                        key={sp.id}
                        className="thesa-star-rating__spark"
                        data-tone={sp.tone}
                        viewBox="0 0 12 12"
                        width={sp.size}
                        height={sp.size}
                        fill="currentColor"
                      >
                        <path d="M6 0.8L7.35 4.65L11.2 6L7.35 7.35L6 11.2L4.65 7.35L0.8 6L4.65 4.65L6 0.8Z" />
                      </svg>
                    ))}
                  </span>
                ) : null}

                <svg
                  ref={(node) => {
                    starSvgRefs.current[idx] = node;
                  }}
                  className="thesa-star-rating__glyph"
                  viewBox="0 0 24 24"
                  width="22"
                  height="22"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    className="thesa-star-rating__glyph-fill"
                    d="M12 3.15L14.66 8.54L20.61 9.4L16.3 13.6L17.32 19.53L12 16.73L6.68 19.53L7.7 13.6L3.39 9.4L9.34 8.54L12 3.15Z"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            );
          })}
        </div>

        {showValue ? (
          <div className="thesa-star-rating__pill" aria-live="polite" aria-atomic="true">
            <span className="thesa-star-rating__slot">
              {rollState.ghost !== null ? (
                <span
                  ref={ghostDigitRef}
                  className="thesa-star-rating__digit thesa-star-rating__digit--ghost"
                  aria-hidden="true"
                >
                  {rollState.ghost}
                </span>
              ) : null}
              <span ref={currentDigitRef} className="thesa-star-rating__digit">
                {currentValue}
              </span>
            </span>
            <span className="thesa-star-rating__max">/ {safeMax}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default StarRating;
