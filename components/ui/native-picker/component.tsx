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
  type SelectHTMLAttributes,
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

export interface NativePickerOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export type NativePickerSize = "sm" | "md" | "lg";

export interface NativePickerProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  options: ReadonlyArray<NativePickerOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  size?: NativePickerSize;
  /** Visually activates the luminous focus ring without moving browser focus (ideal for previews). */
  elevated?: boolean;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLSelectElement>;
}

export function NativePicker({
  id: idProp,
  options,
  value,
  defaultValue,
  onValueChange,
  label,
  hint,
  error,
  size = "md",
  elevated = false,
  name,
  required = false,
  disabled = false,
  className,
  effect,
  onChange,
  onFocus,
  onBlur,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: NativePickerProps) {
  const autoId = useId();
  const selectId = idProp ?? `thesa-np-${autoId}`;
  const hintId = `${selectId}-hint`;
  const errorId = `${selectId}-error`;

  const isControlled = value !== undefined;
  const fallbackValue = defaultValue ?? options.find((opt) => !opt.disabled)?.value ?? "";
  const [internalValue, setInternalValue] = useState<string>(fallbackValue);
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const selectElRef = useRef<HTMLSelectElement | null>(null);
  const wellRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  const wellAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const medallionAnimRef = useRef<JSAnimation | null>(null);
  const shakeAnimRef = useRef<JSAnimation | null>(null);
  const prevErrorRef = useRef<ReactNode>(error);
  const prevValueRef = useRef<string>(isControlled ? value : internalValue);

  const currentValue = isControlled ? value : internalValue;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;

  const setSelectNode = useCallback(
    (node: HTMLSelectElement | null) => {
      selectElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync <fieldset disabled> and <form> reset
  useEffect(() => {
    const select = selectElRef.current;
    if (!select) return;

    const syncDisabled = () => {
      setFieldsetDisabled(select.matches(":disabled") && !disabled);
    };
    syncDisabled();

    const fieldset = select.closest("fieldset");
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const form = select.form;
    const handleReset = () => {
      if (!isControlled) {
        setInternalValue(fallbackValue);
        onValueChange?.(fallbackValue);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [disabled, fallbackValue, isControlled, onValueChange]);

  // Luminous focus ring + subtle well elevation
  useEffect(() => {
    const wellEl = wellRef.current;
    const ringEl = ringRef.current;

    wellAnimRef.current?.cancel();
    ringAnimRef.current?.cancel();

    const showRing = isActiveFocus || isInvalid;
    const ringOpacity = isActiveFocus ? 1 : isInvalid ? 0.72 : 0;
    const wellTargetY = isActiveFocus ? -1 : 0;

    if (prefersReducedMotion()) {
      if (wellEl) {
        wellEl.style.transform = wellTargetY === 0 ? "" : `translate3d(0px, ${wellTargetY}px, 0px)`;
      }
      if (ringEl) {
        ringEl.style.opacity = String(ringOpacity);
      }
      return () => {
        if (wellEl) wellEl.style.transform = "";
        if (ringEl) ringEl.style.opacity = "";
      };
    }

    if (wellEl) {
      wellAnimRef.current = animate(wellEl, {
        translateY: wellTargetY,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        onComplete: () => {
          if (wellTargetY === 0) wellEl.style.transform = "";
        },
      });
    }

    if (ringEl) {
      ringAnimRef.current = showRing
        ? animate(ringEl, {
            opacity: ringOpacity,
            ease: spring({ stiffness: 420, damping: 26, mass: 0.85 }),
          })
        : animate(ringEl, {
            opacity: 0,
            duration: 150,
            ease: "out(3)",
          });
    }

    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      if (wellEl) wellEl.style.transform = "";
      if (ringEl) ringEl.style.opacity = "";
    };
  }, [isActiveFocus, isInvalid]);

  // Gentle chevron medallion spring bounce on value change
  useEffect(() => {
    if (prevValueRef.current === currentValue) return;
    prevValueRef.current = currentValue;

    const medallion = medallionRef.current;
    if (!medallion || prefersReducedMotion()) return;

    medallionAnimRef.current?.cancel();
    medallionAnimRef.current = animate(medallion, {
      translateY: [0, -2, 1.5, 0],
      duration: 280,
      ease: "out(3)",
      onComplete: () => {
        medallion.style.transform = "";
      },
    });

    return () => {
      medallionAnimRef.current?.cancel();
      medallion.style.transform = "";
    };
  }, [currentValue]);

  // Error micro-shake
  useEffect(() => {
    const hadError = Boolean(prevErrorRef.current);
    prevErrorRef.current = error;

    const wellEl = wellRef.current;
    if (!wellEl || !error || hadError || prefersReducedMotion()) return;

    shakeAnimRef.current?.cancel();
    shakeAnimRef.current = animate(wellEl, {
      translateX: [0, -5, 5, -3, 2, 0],
      duration: 340,
      ease: "out(2)",
      onComplete: () => {
        wellEl.style.transform = "";
      },
    });

    return () => {
      shakeAnimRef.current?.cancel();
      wellEl.style.transform = "";
    };
  }, [error]);

  const handleMedallionHover = () => {
    const medallion = medallionRef.current;
    if (!medallion || isDisabled || prefersReducedMotion()) return;
    medallionAnimRef.current?.cancel();
    medallionAnimRef.current = animate(medallion, {
      translateY: [0, -1.5, 0],
      duration: 240,
      ease: "out(3)",
      onComplete: () => {
        medallion.style.transform = "";
      },
    });
  };

  const handleChange = (event: ChangeEvent<HTMLSelectElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternalValue(next);
    }
    onValueChange?.(next);
    onChange?.(event);
  };

  const handleFocus = (event: FocusEvent<HTMLSelectElement>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLSelectElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const describedBy =
    [ariaDescribedBy, hint ? hintId : undefined, error ? errorId : undefined]
      .filter(Boolean)
      .join(" ") || undefined;

  return (
    <div
      className={cn("thesa-native-picker", className)}
      data-state={
        isDisabled ? "disabled" : isInvalid ? "invalid" : isActiveFocus ? "focused" : "idle"
      }
      data-size={size}
      data-focused={isActiveFocus ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
    >
      {label ? (
        <label htmlFor={selectId} className="thesa-native-picker__label">
          <span>{label}</span>
          {required ? <span className="thesa-native-picker__req" aria-hidden="true" /> : null}
        </label>
      ) : null}

      <div
        ref={wellRef}
        className="thesa-native-picker__well"
        onMouseEnter={handleMedallionHover}
      >
        <span ref={ringRef} className="thesa-native-picker__ring" aria-hidden="true" />

        {effect ? (
          <span className="thesa-native-picker__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <select
          ref={setSelectNode}
          id={selectId}
          name={name}
          className="thesa-native-picker__select"
          value={currentValue}
          required={required}
          disabled={disabled}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describedBy}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>

        <span ref={medallionRef} className="thesa-native-picker__medallion" aria-hidden="true">
          <svg viewBox="0 0 16 16" width="14" height="14" fill="none">
            <path
              d="M5.25 6.25L8 3.5l2.75 2.75M5.25 9.75L8 12.5l2.75-2.75"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
      </div>

      {hint && !error ? (
        <p id={hintId} className="thesa-native-picker__hint">
          {hint}
        </p>
      ) : null}

      {error ? (
        <div ref={errorRef} id={errorId} role="alert" className="thesa-native-picker__error">
          {error}
        </div>
      ) : null}
    </div>
  );
}

export default NativePicker;
