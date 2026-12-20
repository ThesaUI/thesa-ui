"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type InputState = "idle" | "error" | "success";

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  /** Visible label, tied to the input. */
  label: ReactNode;
  /** Assistive text under the field. */
  hint?: ReactNode;
  /** Error message. It replaces the hint and marks the input invalid. */
  error?: ReactNode;
  /** Success message, or true for the mark alone. Ignored while there is an error. */
  success?: ReactNode;
  /** Decorative layer behind the field; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

/** Durations and easing come from the THESA motion tokens on the element. */
function motionTokens(el: Element) {
  const style = getComputedStyle(el);
  const ms = (name: string, fallback: number): number => {
    const raw = style.getPropertyValue(name).trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) return fallback;
    return raw.endsWith("ms") ? value : value * 1000;
  };
  const points = /cubic-bezier\(([^)]+)\)/.exec(style.getPropertyValue("--ease-out"))?.[1]?.split(",").map(Number);
  return {
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * A native input with a label that settles into place. Focus sweeps a soft specular sheen across
 * the surface, an error nudges the field sideways once and stays marked, and success draws a check.
 * Pass `effect` to put a visual layer, such as `<FluidField />`, behind the field.
 */
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  {
    label,
    hint,
    error,
    success,
    effect,
    id,
    type = "text",
    className,
    placeholder,
    required,
    disabled,
    readOnly,
    onFocus,
    onBlur,
    onInput,
    "aria-describedby": describedBy,
    ...props
  },
  ref,
) {
  const autoId = useId();
  const inputId = id ?? autoId;
  const messageId = `${inputId}-message`;
  const inputRef = useRef<HTMLInputElement | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const checkRef = useRef<SVGPathElement>(null);
  const messageRef = useRef<HTMLSpanElement>(null);
  const sweepRef = useRef<JSAnimation | null>(null);
  const [focused, setFocused] = useState(false);
  const [filled, setFilled] = useState(() => String(props.value ?? props.defaultValue ?? "") !== "");

  const state: InputState = error ? "error" : success ? "success" : "idle";
  const lastState = useRef<InputState>(state);
  const message = error || (success && success !== true ? success : hint);

  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Controlled and programmatic values never fire an input event.
  useIsoLayoutEffect(() => {
    setFilled((inputRef.current?.value ?? "") !== "");
  });

  const sweep = (): void => {
    const field = fieldRef.current;
    const sheen = sheenRef.current;
    if (!field || !sheen || disabled || reducedMotion()) return;
    const t = motionTokens(field);
    sweepRef.current?.revert();
    sweepRef.current = animate(sheen, {
      translateX: ["-130%", "260%"],
      opacity: [
        { from: 0, to: 0.75, duration: t.panel },
        { to: 0, duration: t.reveal },
      ],
      duration: t.reveal + t.panel,
      ease: t.easeOut,
    });
  };

  // Error nudge and success check play on a state change only.
  useEffect(() => {
    const field = fieldRef.current;
    const changed = lastState.current !== state;
    lastState.current = state;
    if (!changed || !field || reducedMotion()) return;
    sweepRef.current?.revert();
    sweepRef.current = null;
    const t = motionTokens(field);
    const running: JSAnimation[] = [];
    if (messageRef.current) {
      running.push(
        animate(messageRef.current, { translateY: ["-4px", "0px"], opacity: [0, 1], duration: t.panel, ease: t.easeOut }),
      );
    }
    if (state === "error") {
      running.push(animate(field, { translateX: [0, -5, 4, -2, 1, 0], duration: t.panel * 2, ease: "linear" }));
    }
    if (state === "success") {
      if (sheenRef.current) {
        running.push(
          animate(sheenRef.current, {
            translateX: ["-130%", "260%"],
            opacity: [
              { from: 0, to: 0.85, duration: t.panel },
              { to: 0, duration: t.reveal },
            ],
            duration: t.reveal + t.panel,
            ease: t.easeOut,
          }),
        );
      }
      if (checkRef.current) {
        running.push(animate(checkRef.current, { strokeDashoffset: [1, 0], duration: t.reveal, ease: t.easeOut }));
      }
    }
    return () => {
      for (const animation of running) animation.revert();
    };
  }, [state]);

  useEffect(() => () => void sweepRef.current?.revert(), []);

  return (
    <div className={cn("thesa-input", className)} data-state={state}>
      <div
        ref={fieldRef}
        className="thesa-input__field"
        data-state={state}
        data-focused={focused ? "" : undefined}
        data-filled={filled ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-readonly={readOnly ? "" : undefined}
      >
        {effect ? (
          <span className="thesa-input__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <input
          {...props}
          ref={setRefs}
          id={inputId}
          type={type}
          className="thesa-input__control"
          // A blank placeholder lets CSS know when the field is empty.
          placeholder={placeholder || " "}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={cn(describedBy, message ? messageId : undefined) || undefined}
          onFocus={(event) => {
            onFocus?.(event);
            setFocused(true);
            sweep();
          }}
          onBlur={(event) => {
            onBlur?.(event);
            setFocused(false);
          }}
          onInput={(event) => {
            onInput?.(event);
            setFilled(event.currentTarget.value !== "");
          }}
        />
        <span className="thesa-input__light" aria-hidden="true">
          <span ref={sheenRef} className="thesa-input__sheen" />
        </span>
        <label className="thesa-input__label" htmlFor={inputId}>
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
        {state === "idle" ? null : (
          <svg key={state} className="thesa-input__mark" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            {state === "success" ? (
              <path ref={checkRef} d="M3 8.5 6.5 12 13 4.5" pathLength={1} />
            ) : (
              <path d="M8 3.5v5.5M8 12.5v.01" />
            )}
          </svg>
        )}
      </div>
      <p className="thesa-input__message" id={messageId} aria-live="polite">
        <span ref={messageRef}>{message}</span>
      </p>
    </div>
  );
});

export default Input;
