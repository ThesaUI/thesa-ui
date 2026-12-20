"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type InputHTMLAttributes,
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

export type TextFieldSize = "sm" | "md" | "lg";

export interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "prefix"> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  clearable?: boolean;
  /** Floats the label inside the input well and glides it upward on focus or fill. */
  floatingLabel?: boolean;
  size?: TextFieldSize;
  /** Visually elevates the field as focused without moving browser focus (ideal for previews). */
  elevated?: boolean;
  onValueChange?: (value: string) => void;
  onClear?: () => void;
  inputClassName?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

const FLOAT_LIFT_PX: Record<TextFieldSize, number> = {
  sm: -8,
  md: -10,
  lg: -12,
};

export function TextField({
  id: idProp,
  label,
  hint,
  error,
  prefix,
  suffix,
  clearable = false,
  floatingLabel = false,
  size = "md",
  elevated = false,
  value,
  defaultValue,
  disabled,
  readOnly,
  required,
  className,
  inputClassName,
  effect,
  onChange,
  onFocus,
  onBlur,
  onValueChange,
  onClear,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: TextFieldProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-tf-${autoId}`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const labelRef = useRef<HTMLLabelElement | null>(null);
  const clearBtnRef = useRef<HTMLButtonElement | null>(null);

  const labelAnimRef = useRef<JSAnimation | null>(null);
  const wellAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const clearAnimRef = useRef<JSAnimation | null>(null);
  const shakeAnimRef = useRef<JSAnimation | null>(null);

  const prevErrorRef = useRef<ReactNode>(error);
  const prevShowClearRef = useRef<boolean>(false);
  const hasMountedFocusRef = useRef(false);
  const hasMountedLabelRef = useRef(false);

  const currentValue = isControlled ? String(value) : internalValue;
  const hasValue = currentValue.length > 0;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;
  const isLabelRaised = isActiveFocus || hasValue;
  const useFloating = floatingLabel && Boolean(label) && !prefix;
  const showClear = clearable && hasValue && !isDisabled && !readOnly;

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync native <fieldset disabled> and <form> reset events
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

  // Animated luminous focus ring + subtle well elevation
  useEffect(() => {
    const controlEl = controlRef.current;
    const ringEl = ringRef.current;

    wellAnimRef.current?.cancel();
    ringAnimRef.current?.cancel();

    const showRing = isActiveFocus || isInvalid;
    const ringTargetOpacity = isActiveFocus ? 1 : isInvalid ? 0.65 : 0;
    const ringTargetScale = showRing ? 1 : 0.985;
    const wellTargetY = isActiveFocus ? -1 : 0;

    if (!hasMountedFocusRef.current || prefersReducedMotion()) {
      hasMountedFocusRef.current = true;
      if (controlEl) {
        controlEl.style.transform = wellTargetY === 0 ? "" : `translate3d(0px, ${wellTargetY}px, 0px)`;
      }
      if (ringEl) {
        ringEl.style.opacity = String(ringTargetOpacity);
        ringEl.style.transform = `scale(${ringTargetScale})`;
      }
      return;
    }

    if (controlEl) {
      wellAnimRef.current = animate(controlEl, {
        translateY: wellTargetY,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        onComplete: () => {
          if (wellTargetY === 0) {
            controlEl.style.transform = "";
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
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
    };
  }, [isActiveFocus, isInvalid]);

  // Smooth floating / shifting label glide & crisp scale
  useEffect(() => {
    const labelEl = labelRef.current;
    if (!labelEl) return;

    labelAnimRef.current?.cancel();

    const targetY = useFloating
      ? isLabelRaised
        ? FLOAT_LIFT_PX[size]
        : 0
      : isActiveFocus
        ? -2
        : hasValue
          ? -1
          : 0;

    const targetScale = useFloating ? (isLabelRaised ? 0.8 : 1) : 1;

    if (!hasMountedLabelRef.current || prefersReducedMotion()) {
      hasMountedLabelRef.current = true;
      labelEl.style.transform =
        targetY === 0 && targetScale === 1
          ? ""
          : `translate3d(0px, ${targetY}px, 0px) scale(${targetScale})`;
      return;
    }

    labelAnimRef.current = animate(labelEl, {
      translateY: targetY,
      scale: targetScale,
      ease: spring({ stiffness: 460, damping: 28, mass: 0.82 }),
      onComplete: () => {
        if (targetY === 0 && targetScale === 1) {
          labelEl.style.transform = "";
        }
      },
    });

    return () => {
      labelAnimRef.current?.cancel();
    };
  }, [useFloating, isLabelRaised, isActiveFocus, hasValue, size]);

  // Clear button spring pop-in / pop-out
  useEffect(() => {
    const btn = clearBtnRef.current;
    const wasShown = prevShowClearRef.current;
    prevShowClearRef.current = showClear;

    if (!btn) return;
    clearAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      btn.style.opacity = showClear ? "1" : "0";
      btn.style.transform = showClear ? "scale(1) rotate(0deg)" : "scale(0.6) rotate(0deg)";
      return;
    }

    if (showClear && !wasShown) {
      clearAnimRef.current = animate(btn, {
        scale: [0.45, 1.1, 1],
        rotate: [-24, 0],
        opacity: [0, 1],
        ease: spring({ stiffness: 540, damping: 20, mass: 0.75 }),
      });
    } else if (!showClear && wasShown) {
      clearAnimRef.current = animate(btn, {
        scale: [1, 0.55],
        opacity: [1, 0],
        duration: 130,
        ease: "out(3)",
      });
    } else {
      btn.style.opacity = showClear ? "1" : "0";
      btn.style.transform = showClear ? "scale(1) rotate(0deg)" : "scale(0.6) rotate(0deg)";
    }
  }, [showClear]);

  // Crisp horizontal micro-shake + luminous ring flash on entering error state
  useEffect(() => {
    const prevError = prevErrorRef.current;
    prevErrorRef.current = error;

    const enteredError = Boolean(error) && error !== prevError;
    const control = controlRef.current;
    const ring = ringRef.current;
    if (!enteredError || !control || prefersReducedMotion()) return;

    shakeAnimRef.current?.cancel();
    shakeAnimRef.current = animate(control, {
      translateX: [0, -7, 6.5, -4.5, 2.5, -1, 0],
      duration: 360,
      ease: "out(2)",
      onComplete: () => {
        control.style.transform = isActiveFocus ? "translate3d(0px, -1px, 0px)" : "";
      },
    });

    if (ring) {
      ringAnimRef.current?.cancel();
      ringAnimRef.current = animate(ring, {
        scale: [0.975, 1.015, 1],
        opacity: [0.4, 1, isActiveFocus ? 1 : 0.72],
        duration: 360,
        ease: "out(3)",
      });
    }

    return () => {
      shakeAnimRef.current?.cancel();
      shakeAnimRef.current = null;
    };
  }, [error, isActiveFocus]);

  // Cleanup all animations on unmount
  useEffect(() => {
    return () => {
      labelAnimRef.current?.cancel();
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      clearAnimRef.current?.cancel();
      shakeAnimRef.current?.cancel();
    };
  }, []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternalValue(next);
    }
    onChange?.(event);
    onValueChange?.(next);
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const handleClearPointerDown = () => {
    const btn = clearBtnRef.current;
    if (!btn || prefersReducedMotion()) return;
    clearAnimRef.current?.cancel();
    clearAnimRef.current = animate(btn, {
      scale: 0.82,
      duration: 85,
      ease: "out(3)",
    });
  };

  const handleClear = () => {
    if (isDisabled || readOnly) return;
    if (!isControlled) {
      setInternalValue("");
      if (inputElRef.current) {
        inputElRef.current.value = "";
      }
    }
    onValueChange?.("");
    onClear?.();
    inputElRef.current?.focus();
  };

  const describedByParts: string[] = [];
  if (ariaDescribedBy) describedByParts.push(ariaDescribedBy);
  if (error) describedByParts.push(errorId);
  else if (hint) describedByParts.push(hintId);

  const state = isInvalid
    ? "invalid"
    : isActiveFocus
      ? "focused"
      : hasValue
        ? "filled"
        : "idle";

  return (
    <div
      className={cn("thesa-text-field", className)}
      data-state={state}
      data-size={size}
      data-focused={isActiveFocus ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-filled={hasValue ? "true" : "false"}
      data-floating-label={useFloating ? "true" : "false"}
      data-label-raised={isLabelRaised ? "true" : "false"}
    >
      {label && !useFloating ? (
        <label ref={labelRef} className="thesa-text-field__label" htmlFor={inputId}>
          <span>{label}</span>
          {required ? (
            <span className="thesa-text-field__required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div ref={controlRef} className="thesa-text-field__control">
        <span ref={ringRef} className="thesa-text-field__ring" aria-hidden="true" />

        {effect ? (
          <span className="thesa-text-field__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        {prefix ? (
          <span className="thesa-text-field__affix thesa-text-field__prefix" aria-hidden="true">
            {prefix}
          </span>
        ) : null}

        <div className="thesa-text-field__field-wrap">
          {label && useFloating ? (
            <label
              ref={labelRef}
              className="thesa-text-field__label thesa-text-field__label--floating"
              htmlFor={inputId}
            >
              <span>{label}</span>
              {required ? (
                <span className="thesa-text-field__required" aria-hidden="true">
                  *
                </span>
              ) : null}
            </label>
          ) : null}

          <input
            {...rest}
            ref={setInputRef}
            id={inputId}
            className={cn("thesa-text-field__input", inputClassName)}
            value={isControlled ? value : internalValue}
            disabled={disabled}
            readOnly={readOnly}
            required={required}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
            onChange={handleChange}
            onFocus={handleFocus}
            onBlur={handleBlur}
          />
        </div>

        {clearable ? (
          <button
            ref={clearBtnRef}
            type="button"
            className="thesa-text-field__clear"
            data-visible={showClear ? "true" : "false"}
            tabIndex={showClear ? 0 : -1}
            aria-hidden={!showClear || undefined}
            onPointerDown={handleClearPointerDown}
            onClick={handleClear}
            aria-label="Clear input"
          >
            <svg viewBox="0 0 16 16" width="13" height="13" fill="none" aria-hidden="true">
              <path
                d="M4.5 4.5L11.5 11.5M11.5 4.5L4.5 11.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        ) : null}

        {suffix ? (
          <span className="thesa-text-field__affix thesa-text-field__suffix" aria-hidden="true">
            {suffix}
          </span>
        ) : null}
      </div>

      {error ? (
        <p id={errorId} className="thesa-text-field__message thesa-text-field__error" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="thesa-text-field__message thesa-text-field__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default TextField;
