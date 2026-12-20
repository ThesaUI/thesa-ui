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

export interface InputClusterProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "prefix"> {
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  label?: ReactNode;
  error?: ReactNode;
  prefix?: ReactNode;
  suffix?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  /** Visually activates the luminous focus ring without moving DOM focus (ideal for previews). */
  elevated?: boolean;
  name?: string;
  disabled?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function InputCluster({
  id: idProp,
  value,
  defaultValue,
  onValueChange,
  placeholder,
  label,
  error,
  prefix,
  suffix,
  actionLabel,
  onAction,
  elevated = false,
  name,
  disabled = false,
  readOnly,
  required,
  className,
  effect,
  onChange,
  onFocus,
  onBlur,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: InputClusterProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-ic-${autoId}`;
  const errorId = `${inputId}-error`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const wellRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const actionRef = useRef<HTMLButtonElement | null>(null);
  const errorRef = useRef<HTMLDivElement | null>(null);

  const wellAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const actionAnimRef = useRef<JSAnimation | null>(null);
  const shakeAnimRef = useRef<JSAnimation | null>(null);
  const errorAnimRef = useRef<JSAnimation | null>(null);
  const prevErrorRef = useRef<ReactNode>(error);

  const currentValue = isControlled ? String(value) : internalValue;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;

  const setInputNode = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync ancestor <fieldset disabled> and <form> reset
  useEffect(() => {
    const input = inputElRef.current;
    if (!input) return;

    const syncDisabled = () => {
      setFieldsetDisabled(input.matches(":disabled") && !disabled);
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
  }, [defaultValue, disabled, isControlled, onValueChange]);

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
        ringEl.style.transform = "";
      }
      return () => {
        if (wellEl) wellEl.style.transform = "";
        if (ringEl) {
          ringEl.style.opacity = "";
          ringEl.style.transform = "";
        }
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
      if (ringEl) {
        ringEl.style.opacity = "";
        ringEl.style.transform = "";
      }
    };
  }, [isActiveFocus, isInvalid]);

  // Error micro-shake and message entrance
  useEffect(() => {
    const hadError = Boolean(prevErrorRef.current);
    prevErrorRef.current = error;

    const wellEl = wellRef.current;
    const errEl = errorRef.current;

    if (errEl && error) {
      errorAnimRef.current?.cancel();
      if (!prefersReducedMotion()) {
        errorAnimRef.current = animate(errEl, {
          opacity: [0, 1],
          translateY: [-4, 0],
          duration: 200,
          ease: "out(3)",
          onComplete: () => {
            errEl.style.opacity = "";
            errEl.style.transform = "";
          },
        });
      }
    }

    if (wellEl && error && !hadError && !prefersReducedMotion()) {
      shakeAnimRef.current?.cancel();
      shakeAnimRef.current = animate(wellEl, {
        translateX: [0, -5, 5, -3, 2, 0],
        duration: 340,
        ease: "out(2)",
        onComplete: () => {
          wellEl.style.transform = "";
        },
      });
    }

    return () => {
      shakeAnimRef.current?.cancel();
      errorAnimRef.current?.cancel();
      if (wellEl) wellEl.style.transform = "";
      if (errEl) {
        errEl.style.opacity = "";
        errEl.style.transform = "";
      }
    };
  }, [error]);

  const animateActionScale = (targetScale: number) => {
    const btn = actionRef.current;
    if (!btn || prefersReducedMotion()) return;
    actionAnimRef.current?.cancel();
    actionAnimRef.current = animate(btn, {
      scale: targetScale,
      ease: spring({ stiffness: 560, damping: 24, mass: 0.7 }),
      onComplete: () => {
        if (targetScale === 1) btn.style.transform = "";
      },
    });
  };

  useEffect(() => {
    return () => {
      actionAnimRef.current?.cancel();
    };
  }, []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternalValue(next);
    }
    onValueChange?.(next);
    onChange?.(event);
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const describedBy = [ariaDescribedBy, error ? errorId : undefined].filter(Boolean).join(" ") || undefined;

  return (
    <div
      className={cn("thesa-input-cluster", className)}
      data-state={
        isDisabled ? "disabled" : isInvalid ? "invalid" : isActiveFocus ? "focused" : "idle"
      }
      data-focused={isActiveFocus ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
    >
      {label ? (
        <label htmlFor={inputId} className="thesa-input-cluster__label">
          <span>{label}</span>
          {required ? (
            <span className="thesa-input-cluster__req" aria-hidden="true" />
          ) : null}
        </label>
      ) : null}

      <div ref={wellRef} className="thesa-input-cluster__well">
        <span ref={ringRef} className="thesa-input-cluster__ring" aria-hidden="true" />

        {effect ? (
          <span className="thesa-input-cluster__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        {prefix ? (
          <span className="thesa-input-cluster__capsule thesa-input-cluster__capsule--prefix">
            {prefix}
          </span>
        ) : null}

        <input
          ref={setInputNode}
          id={inputId}
          name={name}
          className="thesa-input-cluster__input"
          value={currentValue}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describedBy}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          {...rest}
        />

        {suffix ? (
          <span className="thesa-input-cluster__capsule thesa-input-cluster__capsule--suffix">
            {suffix}
          </span>
        ) : null}

        {actionLabel ? (
          <button
            ref={actionRef}
            type="button"
            className="thesa-input-cluster__action"
            disabled={isDisabled}
            onClick={onAction}
            onPointerDown={() => {
              if (!isDisabled) animateActionScale(0.97);
            }}
            onPointerUp={() => animateActionScale(1)}
            onPointerLeave={() => animateActionScale(1)}
            onPointerCancel={() => animateActionScale(1)}
          >
            <span className="thesa-input-cluster__action-sheen" aria-hidden="true" />
            <span className="thesa-input-cluster__action-label">{actionLabel}</span>
          </button>
        ) : null}
      </div>

      {error ? (
        <div ref={errorRef} id={errorId} role="alert" className="thesa-input-cluster__error">
          {error}
        </div>
      ) : null}
    </div>
  );
}

export default InputCluster;
