"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Estimates whether a swatch color is perceptually light so the checkmark
 * automatically picks high-contrast ink without relying on hex parsing.
 */
function isLightSwatch(swatch: string): boolean {
  const hslMatch =
    /hsla?\(\s*([0-9.]+)(?:deg)?[\s,]+([0-9.]+)%[\s,]+([0-9.]+)%/i.exec(swatch);
  if (hslMatch) {
    const h = Number(hslMatch[1]) % 360;
    const s = Number(hslMatch[2]);
    const l = Number(hslMatch[3]);
    if (Number.isFinite(h) && Number.isFinite(s) && Number.isFinite(l)) {
      // Yellow-green hues appear perceptually brighter than blues at equal lightness
      const warmBoost = h >= 42 && h <= 178 && s > 25 ? 8 : 0;
      const blueDip = h >= 210 && h <= 275 && s > 35 ? -6 : 0;
      return l + warmBoost + blueDip >= 58;
    }
  }
  const rgbMatch = /rgba?\(\s*([0-9.]+)[\s,]+([0-9.]+)[\s,]+([0-9.]+)/i.exec(swatch);
  if (rgbMatch) {
    const r = Number(rgbMatch[1]);
    const g = Number(rgbMatch[2]);
    const b = Number(rgbMatch[3]);
    if (Number.isFinite(r) && Number.isFinite(g) && Number.isFinite(b)) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      return lum >= 0.62;
    }
  }
  return false;
}

export interface ColorSwatchOption {
  value: string;
  label: string;
  swatch: string;
  disabled?: boolean;
}

export interface ColorSwatchProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  options: ReadonlyArray<ColorSwatchOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  label?: string;
  showReadout?: boolean;
  size?: "sm" | "md";
  name?: string;
  disabled?: boolean;
  effect?: ReactNode;
}

export function ColorSwatch({
  ref,
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  showReadout = true,
  size = "md",
  name,
  disabled = false,
  effect,
  className,
  id,
  ...rest
}: ColorSwatchProps) {
  const generatedId = useId();
  const controlId = id ?? generatedId;
  const labelId = `${controlId}-label`;

  const firstEnabled = options.find((opt) => !opt.disabled)?.value ?? "";
  const initialValue = defaultValue ?? firstEnabled;
  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = useState<string>(initialValue);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const currentValue = isControlled ? value : internalValue;

  const activeIndex = useMemo(
    () => options.findIndex((opt) => opt.value === currentValue),
    [currentValue, options]
  );
  const activeOption = activeIndex >= 0 ? options[activeIndex] : undefined;

  const trayRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const readoutTextRef = useRef<HTMLSpanElement | null>(null);
  const readoutDotRef = useRef<HTMLSpanElement | null>(null);
  const swatchRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const checkPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const ringAnimRef = useRef<JSAnimation | null>(null);
  const popAnimRef = useRef<JSAnimation | null>(null);
  const checkAnimRef = useRef<JSAnimation | null>(null);
  const readoutAnimRef = useRef<JSAnimation | null>(null);
  const dotAnimRef = useRef<JSAnimation | null>(null);
  const ringInitRef = useRef<boolean>(false);
  const prevValueRef = useRef<string>(currentValue);
  const ringPosRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });

  const cancelAll = useCallback(() => {
    ringAnimRef.current?.cancel();
    ringAnimRef.current = null;
    popAnimRef.current?.cancel();
    popAnimRef.current = null;
    checkAnimRef.current?.cancel();
    checkAnimRef.current = null;
    readoutAnimRef.current?.cancel();
    readoutAnimRef.current = null;
    dotAnimRef.current?.cancel();
    dotAnimRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cancelAll();
    };
  }, [cancelAll]);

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
        setInternalValue(initialValue);
      }
      onValueChange?.(initialValue);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [initialValue, isControlled, onValueChange]);

  // Floating luminous selection ring glide (exact integer translateX/translateY + width/height)
  const syncRing = useCallback(
    (shouldAnimate: boolean) => {
      const ring = ringRef.current;
      if (!ring) return;

      const btn = activeIndex >= 0 ? swatchRefs.current[activeIndex] : null;
      if (!btn) {
        ring.style.opacity = "0";
        return;
      }

      const outset = 3;
      const targetX = Math.round(btn.offsetLeft - outset);
      const targetY = Math.round(btn.offsetTop - outset);
      const targetW = Math.round(btn.offsetWidth + outset * 2);
      const targetH = Math.round(btn.offsetHeight + outset * 2);

      ringAnimRef.current?.cancel();
      ringAnimRef.current = null;

      ring.style.width = `${targetW}px`;
      ring.style.height = `${targetH}px`;

      if (!shouldAnimate || !ringInitRef.current || prefersReducedMotion()) {
        ringPosRef.current = { x: targetX, y: targetY };
        ring.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
        ring.style.opacity = "1";
        ringInitRef.current = true;
        return;
      }

      ring.style.opacity = "1";
      const state = { x: ringPosRef.current.x, y: ringPosRef.current.y };
      ringAnimRef.current = animate(state, {
        x: targetX,
        y: targetY,
        ease: spring({ stiffness: 440, damping: 24, mass: 0.82 }),
        onUpdate: () => {
          ringPosRef.current = { x: state.x, y: state.y };
          ring.style.transform = `translate3d(${Math.round(state.x)}px, ${Math.round(state.y)}px, 0)`;
        },
        onComplete: () => {
          ringPosRef.current = { x: targetX, y: targetY };
          ring.style.transform = `translate3d(${targetX}px, ${targetY}px, 0)`;
        },
      });
    },
    [activeIndex]
  );

  useIsomorphicLayoutEffect(() => {
    syncRing(true);
  }, [syncRing, size, options.length]);

  useEffect(() => {
    const tray = trayRef.current;
    if (!tray || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      syncRing(false);
    });
    ro.observe(tray);
    return () => ro.disconnect();
  }, [syncRing]);

  // Active swatch pop, crisp 1:1 SVG checkmark draw via createDrawable, and pill readout transition
  useEffect(() => {
    const changed = prevValueRef.current !== currentValue;
    prevValueRef.current = currentValue;

    const reduced = prefersReducedMotion();

    // Update all checkmark paths cleanly
    options.forEach((opt, idx) => {
      const pathEl = checkPathRefs.current[idx];
      if (!pathEl) return;
      const isSelected = opt.value === currentValue;
      const drawables = createDrawable(pathEl, 0, 0);

      if (!isSelected) {
        for (const d of drawables) d.setAttribute("draw", "0 0");
        return;
      }

      if (!changed || reduced) {
        for (const d of drawables) d.setAttribute("draw", "0 1");
        return;
      }

      for (const d of drawables) d.setAttribute("draw", "0 0");
      checkAnimRef.current?.cancel();
      checkAnimRef.current = animate(drawables, {
        draw: "0 1",
        delay: 45,
        duration: 230,
        ease: "out(3)",
      });
    });

    if (!changed || reduced) return;

    const activeBtn = activeIndex >= 0 ? swatchRefs.current[activeIndex] : null;
    if (activeBtn) {
      popAnimRef.current?.cancel();
      popAnimRef.current = animate(activeBtn, {
        scale: [0.88, 1.1, 1],
        ease: spring({ stiffness: 540, damping: 20, mass: 0.78 }),
        onComplete: () => {
          activeBtn.style.transform = "";
        },
      });
    }

    const readoutText = readoutTextRef.current;
    if (readoutText) {
      readoutAnimRef.current?.cancel();
      readoutAnimRef.current = animate(readoutText, {
        translateY: [6, 0],
        opacity: [0.15, 1],
        duration: 200,
        ease: "out(3)",
        onComplete: () => {
          readoutText.style.transform = "";
          readoutText.style.opacity = "";
        },
      });
    }

    const readoutDot = readoutDotRef.current;
    if (readoutDot) {
      dotAnimRef.current?.cancel();
      dotAnimRef.current = animate(readoutDot, {
        scale: [0.65, 1.18, 1],
        ease: spring({ stiffness: 520, damping: 20 }),
        onComplete: () => {
          readoutDot.style.transform = "";
        },
      });
    }
  }, [activeIndex, currentValue, options]);

  const selectOption = useCallback(
    (opt: ColorSwatchOption) => {
      if (isDisabled || opt.disabled) return;
      if (!isControlled) {
        setInternalValue(opt.value);
      }
      onValueChange?.(opt.value);
    },
    [isControlled, isDisabled, onValueChange]
  );

  const findNextEnabled = useCallback(
    (startIndex: number, step: 1 | -1): number => {
      const len = options.length;
      if (len === 0) return -1;
      for (let i = 1; i <= len; i += 1) {
        const candidate = (startIndex + i * step + len) % len;
        if (!options[candidate]?.disabled) return candidate;
      }
      return -1;
    },
    [options]
  );

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
    if (isDisabled) return;
    let nextIdx = -1;
    switch (event.key) {
      case "ArrowRight":
      case "ArrowDown":
        event.preventDefault();
        nextIdx = findNextEnabled(index, 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        event.preventDefault();
        nextIdx = findNextEnabled(index, -1);
        break;
      case "Home":
        event.preventDefault();
        nextIdx = options.findIndex((o) => !o.disabled);
        break;
      case "End":
        event.preventDefault();
        for (let i = options.length - 1; i >= 0; i -= 1) {
          if (!options[i]?.disabled) {
            nextIdx = i;
            break;
          }
        }
        break;
      default:
        return;
    }

    if (nextIdx >= 0) {
      const nextOpt = options[nextIdx];
      if (nextOpt) {
        selectOption(nextOpt);
        swatchRefs.current[nextIdx]?.focus();
      }
    }
  };

  return (
    <div
      ref={ref}
      id={controlId}
      className={cn("thesa-color-swatch", className)}
      data-size={size}
      data-state={isDisabled ? "disabled" : "idle"}
      data-value={currentValue}
      data-disabled={isDisabled ? "true" : undefined}
      {...rest}
    >
      {effect ? (
        <span className="thesa-color-swatch__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={currentValue}
        disabled={disabled}
      />

      {label || (showReadout && activeOption) ? (
        <div className="thesa-color-swatch__header">
          {label ? (
            <span id={labelId} className="thesa-color-swatch__label">
              {label}
            </span>
          ) : (
            <span />
          )}

          {showReadout && activeOption ? (
            <span className="thesa-color-swatch__readout" aria-live="polite" aria-atomic="true">
              <span
                ref={readoutDotRef}
                className="thesa-color-swatch__readout-dot"
                style={{ backgroundColor: activeOption.swatch }}
                aria-hidden="true"
              />
              <span ref={readoutTextRef} className="thesa-color-swatch__readout-text">
                {activeOption.label}
              </span>
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        ref={trayRef}
        className="thesa-color-swatch__tray"
        role="radiogroup"
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : "Color palette"}
      >
        <span ref={ringRef} className="thesa-color-swatch__ring" aria-hidden="true" />

        {options.map((opt, idx) => {
          const isSelected = opt.value === currentValue;
          const optDisabled = isDisabled || Boolean(opt.disabled);
          const lightTone = isLightSwatch(opt.swatch);
          const isTabbable =
            !optDisabled &&
            (isSelected || (activeIndex === -1 && idx === options.findIndex((o) => !o.disabled)));

          return (
            <button
              key={opt.value}
              ref={(node) => {
                swatchRefs.current[idx] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              aria-label={opt.label}
              title={opt.label}
              disabled={optDisabled}
              tabIndex={isTabbable ? 0 : -1}
              className="thesa-color-swatch__tile"
              data-selected={isSelected ? "true" : "false"}
              data-contrast={lightTone ? "dark" : "light"}
              style={{ backgroundColor: opt.swatch }}
              onClick={() => selectOption(opt)}
              onKeyDown={(e) => handleKeyDown(idx, e)}
            >
              <span className="thesa-color-swatch__gloss" aria-hidden="true" />
              <svg
                className="thesa-color-swatch__check"
                viewBox="0 0 16 16"
                width="16"
                height="16"
                fill="none"
                aria-hidden="true"
              >
                <path
                  ref={(node) => {
                    checkPathRefs.current[idx] = node;
                  }}
                  d="M3.75 8.4L6.7 11.35L12.35 5.15"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ColorSwatch;
