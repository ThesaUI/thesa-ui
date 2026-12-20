"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type ReactNode,
  type Ref,
  type TextareaHTMLAttributes,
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

export type AutosizeTextareaResize = "none" | "vertical" | "both";
type CounterTier = "neutral" | "warning" | "destructive";

const TIER_RANK: Record<CounterTier, number> = {
  neutral: 0,
  warning: 1,
  destructive: 2,
};

export interface AutosizeTextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  showCount?: boolean;
  /** Automatically adjusts textarea height smoothly to content between minRows and maxRows. */
  autoResize?: boolean;
  minRows?: number;
  maxRows?: number;
  resize?: AutosizeTextareaResize;
  /** Visually activates the luminous focus ring and elevation without stealing DOM focus. */
  elevated?: boolean;
  onValueChange?: (value: string) => void;
  textareaClassName?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLTextAreaElement>;
}

export function AutosizeTextarea({
  id: idProp,
  label,
  hint,
  error,
  showCount,
  autoResize = true,
  minRows,
  maxRows = 10,
  resize,
  elevated = false,
  value,
  defaultValue,
  maxLength,
  disabled,
  required,
  rows = 3,
  className,
  textareaClassName,
  effect,
  onChange,
  onFocus,
  onBlur,
  onValueChange,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: AutosizeTextareaProps) {
  const autoId = useId();
  const textareaId = idProp ?? `thesa-ta-${autoId}`;
  const hintId = `${textareaId}-hint`;
  const errorId = `${textareaId}-error`;
  const countId = `${textareaId}-count`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const textareaElRef = useRef<HTMLTextAreaElement | null>(null);
  const labelRef = useRef<HTMLLabelElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const counterRef = useRef<HTMLSpanElement | null>(null);

  const labelAnimRef = useRef<JSAnimation | null>(null);
  const frameAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const heightAnimRef = useRef<JSAnimation | null>(null);
  const counterAnimRef = useRef<JSAnimation | null>(null);
  const nudgeAnimRef = useRef<JSAnimation | null>(null);

  const hasMountedFocusRef = useRef(false);
  const hasMountedLabelRef = useRef(false);
  const lastHeightRef = useRef<number | null>(null);
  const prevTierRef = useRef<CounterTier>("neutral");
  const prevCountRef = useRef(0);
  const prevErrorRef = useRef<ReactNode>(error);

  const resolvedMinRows = Math.max(1, minRows ?? rows);
  const resolvedMaxRows = Math.max(resolvedMinRows, maxRows);
  const resolvedResize: AutosizeTextareaResize = resize ?? (autoResize ? "none" : "vertical");

  const currentValue = isControlled ? String(value) : internalValue;
  const charCount = currentValue.length;
  const hasValue = charCount > 0;
  const hasLimit = typeof maxLength === "number" && maxLength > 0;
  const ratio = hasLimit ? charCount / maxLength : 0;
  const isNearLimit = hasLimit && ratio >= 0.8;
  const isAtLimit = hasLimit && charCount >= maxLength;
  const shouldShowCount = showCount ?? hasLimit;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;

  const counterTier: CounterTier =
    isAtLimit || isInvalid ? "destructive" : isNearLimit ? "warning" : "neutral";

  const setTextareaRef = useCallback(
    (node: HTMLTextAreaElement | null) => {
      textareaElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync native <fieldset disabled> and <form> reset
  useEffect(() => {
    const el = textareaElRef.current;
    if (!el) return;

    const syncDisabled = () => {
      setFieldsetDisabled(el.matches(":disabled"));
    };
    syncDisabled();

    const fieldset = el.closest("fieldset");
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const form = el.form;
    const handleReset = () => {
      if (!isControlled) {
        const next = defaultValue !== undefined ? String(defaultValue) : "";
        setInternalValue(next);
        onValueChange?.(next);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, isControlled, onValueChange]);

  // Smooth auto-resize height clamped between minRows and maxRows without jitter
  const syncHeight = useCallback(
    (immediate: boolean) => {
      const el = textareaElRef.current;
      if (!el) return;

      if (!autoResize) {
        heightAnimRef.current?.cancel();
        heightAnimRef.current = null;
        el.style.height = "";
        el.style.overflowY = "";
        lastHeightRef.current = null;
        return;
      }

      const styles = window.getComputedStyle(el);
      const parsedLineHeight = parseFloat(styles.lineHeight);
      const parsedFontSize = parseFloat(styles.fontSize) || 13;
      const lineHeight = Number.isFinite(parsedLineHeight) ? parsedLineHeight : parsedFontSize * 1.55;
      const padTop = parseFloat(styles.paddingTop) || 0;
      const padBottom = parseFloat(styles.paddingBottom) || 0;
      const borderY = (parseFloat(styles.borderTopWidth) || 0) + (parseFloat(styles.borderBottomWidth) || 0);
      const chromeY = padTop + padBottom + borderY;

      const minH = Math.ceil(resolvedMinRows * lineHeight + chromeY);
      const maxH = Math.ceil(resolvedMaxRows * lineHeight + chromeY);

      heightAnimRef.current?.cancel();
      heightAnimRef.current = null;

      const prevH = lastHeightRef.current ?? el.getBoundingClientRect().height;
      el.style.height = "0px";
      const rawScrollHeight = el.scrollHeight;
      const targetH = Math.round(Math.min(maxH, Math.max(minH, rawScrollHeight)));
      el.style.overflowY = rawScrollHeight > maxH + 1 ? "auto" : "hidden";

      if (immediate || lastHeightRef.current === null || prefersReducedMotion() || Math.abs(targetH - prevH) < 1) {
        el.style.height = `${targetH}px`;
        lastHeightRef.current = targetH;
        return;
      }

      el.style.height = `${prevH}px`;
      lastHeightRef.current = targetH;
      heightAnimRef.current = animate(el, {
        height: targetH,
        duration: 170,
        ease: "out(3)",
        onComplete: () => {
          el.style.height = `${targetH}px`;
        },
      });
    },
    [autoResize, resolvedMinRows, resolvedMaxRows]
  );

  useEffect(() => {
    syncHeight(lastHeightRef.current === null);
  }, [currentValue, shouldShowCount, syncHeight]);

  useEffect(() => {
    const frame = frameRef.current;
    if (!frame || !autoResize || typeof ResizeObserver === "undefined") return;

    let lastWidth = frame.offsetWidth;
    const ro = new ResizeObserver(() => {
      const nextWidth = frame.offsetWidth;
      if (Math.abs(nextWidth - lastWidth) >= 1) {
        lastWidth = nextWidth;
        syncHeight(true);
      }
    });
    ro.observe(frame);

    return () => {
      ro.disconnect();
    };
  }, [autoResize, syncHeight]);

  // Animated luminous focus ring + subtle well elevation
  useEffect(() => {
    const frameEl = frameRef.current;
    const ringEl = ringRef.current;

    frameAnimRef.current?.cancel();
    ringAnimRef.current?.cancel();

    const showRing = isActiveFocus || isInvalid;
    const ringTargetOpacity = isActiveFocus ? 1 : isInvalid ? 0.65 : 0;
    const ringTargetScale = showRing ? 1 : 0.985;
    const frameTargetY = isActiveFocus ? -1 : 0;

    if (!hasMountedFocusRef.current || prefersReducedMotion()) {
      hasMountedFocusRef.current = true;
      if (frameEl) {
        frameEl.style.transform = frameTargetY === 0 ? "" : `translate3d(0px, ${frameTargetY}px, 0px)`;
      }
      if (ringEl) {
        ringEl.style.opacity = String(ringTargetOpacity);
        ringEl.style.transform = `scale(${ringTargetScale})`;
      }
      return;
    }

    if (frameEl) {
      frameAnimRef.current = animate(frameEl, {
        translateY: frameTargetY,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        onComplete: () => {
          if (frameTargetY === 0) {
            frameEl.style.transform = "";
          }
        },
      });
    }

    if (ringEl) {
      ringAnimRef.current = showRing
        ? animate(ringEl, {
            opacity: ringTargetOpacity,
            scale: ringTargetScale,
            ease: spring({ stiffness: 420, damping: 26, mass: 0.85 }),
          })
        : animate(ringEl, {
            opacity: ringTargetOpacity,
            scale: ringTargetScale,
            duration: 150,
            ease: "out(3)",
          });
    }

    return () => {
      frameAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
    };
  }, [isActiveFocus, isInvalid]);

  // Smooth shifting label glide & crisp scale on focus / fill
  useEffect(() => {
    const labelEl = labelRef.current;
    if (!labelEl) return;

    labelAnimRef.current?.cancel();
    labelAnimRef.current = null;

    const targetY = isActiveFocus ? -2 : hasValue ? -1 : 0;

    if (!hasMountedLabelRef.current || prefersReducedMotion()) {
      labelEl.style.transform = targetY === 0 ? "" : `translate3d(0px, ${targetY}px, 0px)`;
      hasMountedLabelRef.current = true;
      return;
    }

    labelAnimRef.current = animate(labelEl, {
      translateY: targetY,
      ease: spring({ stiffness: 460, damping: 28, mass: 0.82 }),
      onComplete: () => {
        if (targetY === 0) {
          labelEl.style.transform = "";
        }
      },
    });

    return () => {
      labelAnimRef.current?.cancel();
      labelAnimRef.current = null;
    };
  }, [isActiveFocus, hasValue]);

  // Sculpted counter pill tactile micro-pop on threshold crossing (80% warning -> 100% limit)
  useEffect(() => {
    const prevTier = prevTierRef.current;
    const prevCount = prevCountRef.current;
    prevTierRef.current = counterTier;
    prevCountRef.current = charCount;

    const escalated = TIER_RANK[counterTier] > TIER_RANK[prevTier];
    const tickedInAlert = counterTier !== "neutral" && charCount !== prevCount;
    const counterEl = counterRef.current;

    if ((!escalated && !tickedInAlert) || !counterEl || prefersReducedMotion()) {
      return;
    }

    counterAnimRef.current?.cancel();
    counterAnimRef.current = animate(counterEl, {
      scale: escalated ? [1, 1.22, 1] : [1, 1.09, 1],
      translateY: escalated ? [0, -3, 0] : [0, -1, 0],
      duration: escalated ? 300 : 210,
      ease: spring({ stiffness: 540, damping: 18 }),
      onComplete: () => {
        counterEl.style.transform = "";
      },
    });

    return () => {
      counterAnimRef.current?.cancel();
      counterAnimRef.current = null;
    };
  }, [charCount, counterTier]);

  // Crisp horizontal micro-shake + luminous ring flash when entering invalid state
  useEffect(() => {
    const prevError = prevErrorRef.current;
    prevErrorRef.current = error;

    const enteredError = Boolean(error) && error !== prevError;
    const frameEl = frameRef.current;
    const ringEl = ringRef.current;
    if (!enteredError || !frameEl || prefersReducedMotion()) return;

    nudgeAnimRef.current?.cancel();
    nudgeAnimRef.current = animate(frameEl, {
      translateX: [0, -6.5, 5.5, -3.5, 1.8, -0.8, 0],
      duration: 360,
      ease: "out(2)",
      onComplete: () => {
        frameEl.style.transform = isActiveFocus ? "translate3d(0px, -1px, 0px)" : "";
      },
    });

    if (ringEl) {
      ringAnimRef.current?.cancel();
      ringAnimRef.current = animate(ringEl, {
        scale: [0.975, 1.015, 1],
        opacity: [0.4, 1, isActiveFocus ? 1 : 0.72],
        duration: 360,
        ease: "out(3)",
      });
    }

    return () => {
      nudgeAnimRef.current?.cancel();
      nudgeAnimRef.current = null;
    };
  }, [error, isActiveFocus]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      labelAnimRef.current?.cancel();
      frameAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      heightAnimRef.current?.cancel();
      counterAnimRef.current?.cancel();
      nudgeAnimRef.current?.cancel();
    };
  }, []);

  const handleChange = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternalValue(next);
    }
    onChange?.(event);
    onValueChange?.(next);
  };

  const handleFocus = (event: FocusEvent<HTMLTextAreaElement>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLTextAreaElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const describedByParts: string[] = [];
  if (ariaDescribedBy) describedByParts.push(ariaDescribedBy);
  if (error) describedByParts.push(errorId);
  else if (hint) describedByParts.push(hintId);
  if (shouldShowCount) describedByParts.push(countId);

  const state = isInvalid
    ? "invalid"
    : isActiveFocus
      ? "focused"
      : isNearLimit
        ? "warning"
        : hasValue
          ? "filled"
          : "idle";

  return (
    <div
      className={cn("thesa-autosize-textarea", className)}
      data-state={state}
      data-focused={isActiveFocus ? "true" : "false"}
      data-filled={hasValue ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-near-limit={isNearLimit ? "true" : "false"}
      data-at-limit={isAtLimit ? "true" : "false"}
      data-counter-tone={counterTier}
      data-has-count={shouldShowCount ? "true" : "false"}
      data-auto-resize={autoResize ? "true" : "false"}
      data-resize={resolvedResize}
    >
      {label ? (
        <label ref={labelRef} className="thesa-autosize-textarea__label" htmlFor={textareaId}>
          <span>{label}</span>
          {required ? (
            <span className="thesa-autosize-textarea__required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div ref={frameRef} className="thesa-autosize-textarea__frame">
        <span ref={ringRef} className="thesa-autosize-textarea__ring" aria-hidden="true" />

        {effect ? (
          <span className="thesa-autosize-textarea__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <textarea
          {...rest}
          ref={setTextareaRef}
          id={textareaId}
          rows={resolvedMinRows}
          maxLength={maxLength}
          className={cn("thesa-autosize-textarea__input", textareaClassName)}
          value={isControlled ? value : internalValue}
          disabled={disabled}
          required={required}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />

        {shouldShowCount ? (
          <span
            ref={counterRef}
            id={countId}
            className="thesa-autosize-textarea__counter"
            data-tone={counterTier}
            aria-live={isNearLimit ? "polite" : "off"}
          >
            {hasLimit ? `${charCount} / ${maxLength}` : `${charCount}`}
          </span>
        ) : null}
      </div>

      {error ? (
        <p id={errorId} className="thesa-autosize-textarea__message thesa-autosize-textarea__error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="thesa-autosize-textarea__message thesa-autosize-textarea__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default AutosizeTextarea;
