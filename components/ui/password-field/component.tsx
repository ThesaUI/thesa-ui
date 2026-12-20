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
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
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

export type PasswordStrengthLevel = 0 | 1 | 2 | 3 | 4;

function evaluateStrength(password: string): PasswordStrengthLevel {
  if (!password) return 0;
  let score = 0;
  if (password.length >= 6) score += 1;
  if (password.length >= 10) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) {
    score += 1;
  } else if (password.length >= 8 && (/[\d]/.test(password) || /[^A-Za-z0-9]/.test(password))) {
    score += 1;
  }
  const clamped = Math.max(1, Math.min(4, score));
  return clamped as PasswordStrengthLevel;
}

const STRENGTH_LABELS: Record<PasswordStrengthLevel, string> = {
  0: "Enter a password",
  1: "Weak",
  2: "Fair",
  3: "Strong",
  4: "Fortified",
};

const STRENGTH_TONES: Record<PasswordStrengthLevel, string> = {
  0: "idle",
  1: "weak",
  2: "fair",
  3: "strong",
  4: "fortified",
};

interface SparkParticle {
  id: string;
  kind: "star" | "dot";
  tone: "emerald" | "gold" | "slate";
  size: number;
  dx: number;
  dy: number;
  spin: number;
  duration: number;
  delay: number;
}

const FORTIFIED_SPARKS: ReadonlyArray<SparkParticle> = [
  { id: "p1", kind: "star", tone: "emerald", size: 8, dx: -15, dy: -12, spin: -130, duration: 420, delay: 0 },
  { id: "p2", kind: "star", tone: "gold", size: 7, dx: 16, dy: -11, spin: 140, duration: 400, delay: 18 },
  { id: "p3", kind: "dot", tone: "emerald", size: 3.5, dx: 17, dy: 7, spin: 0, duration: 360, delay: 10 },
  { id: "p4", kind: "star", tone: "slate", size: 6.5, dx: -12, dy: 11, spin: -110, duration: 410, delay: 24 },
  { id: "p5", kind: "dot", tone: "gold", size: 3.5, dx: 2, dy: -16, spin: 0, duration: 380, delay: 12 },
];

export interface PasswordFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  showStrength?: boolean;
  /** Controlled reveal state for visibility toggle. */
  revealed?: boolean;
  defaultRevealed?: boolean;
  onRevealedChange?: (revealed: boolean) => void;
  /** Visually elevates the well as focused without stealing DOM focus. */
  elevated?: boolean;
  onValueChange?: (value: string) => void;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function PasswordField({
  id: idProp,
  label,
  hint,
  error,
  showStrength = true,
  revealed,
  defaultRevealed = false,
  onRevealedChange,
  elevated = false,
  value,
  defaultValue,
  name,
  required,
  disabled,
  readOnly,
  className,
  effect,
  onChange,
  onFocus,
  onBlur,
  onValueChange,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: PasswordFieldProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-pf-${autoId}`;
  const hintId = `${inputId}-hint`;
  const errorId = `${inputId}-error`;
  const strengthId = `${inputId}-strength`;

  const isControlledValue = value !== undefined;
  const isControlledReveal = revealed !== undefined;

  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [internalRevealed, setInternalRevealed] = useState<boolean>(defaultRevealed);
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const toggleBtnRef = useRef<HTMLButtonElement | null>(null);
  const slashPathRef = useRef<SVGPathElement | null>(null);
  const segFillRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);
  const segSheenRefs = useRef<Array<HTMLSpanElement | null>>([null, null, null, null]);
  const sparkWrapRef = useRef<HTMLSpanElement | null>(null);

  const wellAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const slashAnimRef = useRef<JSAnimation | null>(null);
  const toggleAnimRef = useRef<JSAnimation | null>(null);
  const shakeAnimRef = useRef<JSAnimation | null>(null);
  const segAnimsRef = useRef<JSAnimation[]>([]);
  const sparkAnimsRef = useRef<JSAnimation[]>([]);

  const hasMountedFocusRef = useRef(false);
  const hasMountedRevealRef = useRef(false);
  const hasMountedStrengthRef = useRef(false);
  const prevStrengthRef = useRef<PasswordStrengthLevel>(0);
  const prevErrorRef = useRef<ReactNode>(error);

  const currentValue = isControlledValue ? String(value) : internalValue;
  const isRevealed = isControlledReveal ? Boolean(revealed) : internalRevealed;
  const hasValue = currentValue.length > 0;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;
  const strength = evaluateStrength(currentValue);
  const strengthTone = STRENGTH_TONES[strength];
  const strengthLabel = STRENGTH_LABELS[strength];

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  const cancelSparks = useCallback(() => {
    for (const anim of sparkAnimsRef.current) {
      anim.cancel();
    }
    sparkAnimsRef.current = [];
  }, []);

  const triggerFortifiedSparkle = useCallback(() => {
    if (prefersReducedMotion()) return;
    cancelSparks();
    const wrap = sparkWrapRef.current;
    if (!wrap) return;

    const nodes = wrap.querySelectorAll(".thesa-password-field__spark");
    nodes.forEach((node, idx) => {
      const cfg = FORTIFIED_SPARKS[idx];
      if (!cfg) return;
      sparkAnimsRef.current.push(
        animate(node, {
          translateX: [0, cfg.dx],
          translateY: [0, cfg.dy],
          scale: [0.25, 1.15, 0],
          rotate: cfg.spin ? [0, cfg.spin] : 0,
          opacity: [0, 1, 0],
          duration: cfg.duration,
          delay: cfg.delay,
          ease: "out(3)",
        })
      );
    });
  }, [cancelSparks]);

  // Sync native <fieldset disabled> and <form> reset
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
      if (!isControlledValue) {
        const next = defaultValue !== undefined ? String(defaultValue) : "";
        setInternalValue(next);
        onValueChange?.(next);
      }
      if (!isControlledReveal) {
        setInternalRevealed(defaultRevealed);
        onRevealedChange?.(defaultRevealed);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultRevealed, defaultValue, isControlledReveal, isControlledValue, onRevealedChange, onValueChange]);

  // Luminous focus ring + subtle well elevation
  useEffect(() => {
    const controlEl = controlRef.current;
    const ringEl = ringRef.current;

    wellAnimRef.current?.cancel();
    ringAnimRef.current?.cancel();

    const showRing = isActiveFocus || isInvalid;
    const ringOpacity = isActiveFocus ? 1 : isInvalid ? 0.65 : 0;
    const ringScale = showRing ? 1 : 0.985;
    const wellY = isActiveFocus ? -1 : 0;

    if (!hasMountedFocusRef.current || prefersReducedMotion()) {
      hasMountedFocusRef.current = true;
      if (controlEl) {
        controlEl.style.transform = wellY === 0 ? "" : `translate3d(0px, ${wellY}px, 0px)`;
      }
      if (ringEl) {
        ringEl.style.opacity = String(ringOpacity);
        ringEl.style.transform = `scale(${ringScale})`;
      }
      return;
    }

    if (controlEl) {
      wellAnimRef.current = animate(controlEl, {
        translateY: wellY,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        onComplete: () => {
          if (wellY === 0) {
            controlEl.style.transform = "";
          }
        },
      });
    }

    if (ringEl) {
      ringAnimRef.current = showRing
        ? animate(ringEl, {
            opacity: ringOpacity,
            scale: ringScale,
            ease: spring({ stiffness: 420, damping: 26, mass: 0.85 }),
          })
        : animate(ringEl, {
            opacity: ringOpacity,
            scale: ringScale,
            duration: 150,
            ease: "out(3)",
          });
    }

    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
    };
  }, [isActiveFocus, isInvalid]);

  // Eye slash createDrawable draw + toggle button spring bounce
  useEffect(() => {
    const slashPath = slashPathRef.current;
    const toggleBtn = toggleBtnRef.current;
    if (!slashPath) return;

    slashAnimRef.current?.cancel();
    toggleAnimRef.current?.cancel();

    const drawables = createDrawable(slashPath, 0, 0);
    const drawTarget = isRevealed ? "0 1" : "0 0";

    if (!hasMountedRevealRef.current || prefersReducedMotion()) {
      for (const d of drawables) {
        d.setAttribute("draw", drawTarget);
      }
      hasMountedRevealRef.current = true;
      return;
    }

    slashAnimRef.current = animate(drawables, {
      draw: drawTarget,
      duration: isRevealed ? 220 : 150,
      ease: "out(3)",
    });

    if (toggleBtn) {
      toggleAnimRef.current = animate(toggleBtn, {
        scale: [0.84, 1.1, 1],
        ease: spring({ stiffness: 540, damping: 20, mass: 0.78 }),
        onComplete: () => {
          toggleBtn.style.transform = "";
        },
      });
    }

    return () => {
      slashAnimRef.current?.cancel();
      toggleAnimRef.current?.cancel();
    };
  }, [isRevealed]);

  // 4-segment luminous strength gauge glide + shimmer + 4/4 sparkle pop
  useEffect(() => {
    if (!showStrength) return;

    const prevStrength = prevStrengthRef.current;
    prevStrengthRef.current = strength;

    for (const anim of segAnimsRef.current) {
      anim.cancel();
    }
    segAnimsRef.current = [];

    const reduced = prefersReducedMotion();

    segFillRefs.current.forEach((fillEl, index) => {
      if (!fillEl) return;
      const isFilled = index < strength;
      const wasFilled = index < prevStrength;
      const sheenEl = segSheenRefs.current[index];

      if (!hasMountedStrengthRef.current || reduced) {
        fillEl.style.transform = isFilled ? "translate3d(0%, 0px, 0px)" : "translate3d(-105%, 0px, 0px)";
        fillEl.style.opacity = isFilled ? "1" : "0";
        if (sheenEl) {
          sheenEl.style.opacity = "0";
          sheenEl.style.transform = "";
        }
        return;
      }

      segAnimsRef.current.push(
        isFilled
          ? animate(fillEl, {
              translateX: "0%",
              opacity: 1,
              delay: !wasFilled ? index * 32 : 0,
              ease: spring({ stiffness: 430, damping: 28, mass: 0.82 }),
            })
          : animate(fillEl, {
              translateX: "-105%",
              opacity: 0,
              duration: 160,
              ease: "out(3)",
            })
      );

      if (sheenEl && isFilled && !wasFilled) {
        segAnimsRef.current.push(
          animate(sheenEl, {
            translateX: ["-120%", "220%"],
            opacity: [0, 0.9, 0],
            duration: 520,
            delay: 70 + index * 40,
            ease: "out(2)",
          })
        );
      }
    });

    if (hasMountedStrengthRef.current && strength === 4 && prevStrength < 4) {
      triggerFortifiedSparkle();
    }

    hasMountedStrengthRef.current = true;

    return () => {
      for (const anim of segAnimsRef.current) {
        anim.cancel();
      }
      segAnimsRef.current = [];
    };
  }, [showStrength, strength, triggerFortifiedSparkle]);

  // Error micro-shake when entering invalid state
  useEffect(() => {
    const prevError = prevErrorRef.current;
    prevErrorRef.current = error;

    if (!error || prevError === error || prefersReducedMotion()) return;
    const controlEl = controlRef.current;
    if (!controlEl) return;

    shakeAnimRef.current?.cancel();
    shakeAnimRef.current = animate(controlEl, {
      translateX: [0, -6, 6, -4, 4, -1.5, 0],
      duration: 360,
      ease: "out(2)",
      onComplete: () => {
        controlEl.style.transform = isActiveFocus ? "translate3d(0px, -1px, 0px)" : "";
      },
    });
  }, [error, isActiveFocus]);

  useEffect(() => {
    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      slashAnimRef.current?.cancel();
      toggleAnimRef.current?.cancel();
      shakeAnimRef.current?.cancel();
      for (const anim of segAnimsRef.current) anim.cancel();
      cancelSparks();
    };
  }, [cancelSparks]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (!isControlledValue) {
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

  const handleToggleReveal = () => {
    if (isDisabled) return;
    const next = !isRevealed;
    if (!isControlledReveal) {
      setInternalRevealed(next);
    }
    onRevealedChange?.(next);
  };

  const describedBy =
    [
      ariaDescribedBy,
      error ? errorId : undefined,
      hint && !error ? hintId : undefined,
      showStrength ? strengthId : undefined,
    ]
      .filter(Boolean)
      .join(" ") || undefined;

  const state = isInvalid
    ? "invalid"
    : isActiveFocus
      ? "focused"
      : hasValue
        ? "filled"
        : "idle";

  return (
    <div
      className={cn("thesa-password-field", className)}
      data-state={state}
      data-focused={isActiveFocus ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-revealed={isRevealed ? "true" : "false"}
      data-strength={strengthTone}
    >
      {label ? (
        <label htmlFor={inputId} className="thesa-password-field__label">
          <span>{label}</span>
          {required ? (
            <span className="thesa-password-field__required" aria-hidden="true">
              *
            </span>
          ) : null}
        </label>
      ) : null}

      <div ref={controlRef} className="thesa-password-field__control">
        <span ref={ringRef} className="thesa-password-field__ring" aria-hidden="true" />
        {effect ? (
          <div className="thesa-password-field__effect" aria-hidden="true">
            {effect}
          </div>
        ) : null}

        <input
          {...rest}
          ref={setInputRef}
          id={inputId}
          name={name}
          type={isRevealed ? "text" : "password"}
          className="thesa-password-field__input"
          value={currentValue}
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={isInvalid || undefined}
          aria-describedby={describedBy}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
        />

        <button
          ref={toggleBtnRef}
          type="button"
          className="thesa-password-field__toggle"
          aria-label={isRevealed ? "Hide password" : "Show password"}
          aria-pressed={isRevealed}
          disabled={isDisabled}
          onClick={handleToggleReveal}
          onMouseDown={(event) => event.preventDefault()}
        >
          <svg
            width="18"
            height="18"
            viewBox="0 0 18 18"
            fill="none"
            className="thesa-password-field__eye"
            aria-hidden="true"
          >
            <path
              d="M2.25 9C3.6 5.85 6.05 4.25 9 4.25C11.95 4.25 14.4 5.85 15.75 9C14.4 12.15 11.95 13.75 9 13.75C6.05 13.75 3.6 12.15 2.25 9Z"
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle
              cx="9"
              cy="9"
              r="2.25"
              stroke="currentColor"
              strokeWidth="1.45"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              ref={slashPathRef}
              d="M3.25 14.75L14.75 3.25"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {showStrength ? (
        <div className="thesa-password-field__strength" id={strengthId}>
          <div className="thesa-password-field__segments" aria-hidden="true">
            {[0, 1, 2, 3].map((idx) => (
              <span key={idx} className="thesa-password-field__segment-track">
                <span
                  ref={(el) => {
                    segFillRefs.current[idx] = el;
                  }}
                  className="thesa-password-field__segment-fill"
                >
                  <span
                    ref={(el) => {
                      segSheenRefs.current[idx] = el;
                    }}
                    className="thesa-password-field__segment-sheen"
                  />
                </span>
              </span>
            ))}
          </div>

          <div className="thesa-password-field__strength-meta">
            <span className="thesa-password-field__strength-label">
              {strengthLabel}
              <span
                ref={sparkWrapRef}
                className="thesa-password-field__sparks"
                aria-hidden="true"
              >
                {FORTIFIED_SPARKS.map((p) => (
                  <span
                    key={p.id}
                    className={cn(
                      "thesa-password-field__spark",
                      `thesa-password-field__spark--${p.tone}`
                    )}
                    style={{ width: `${p.size}px`, height: `${p.size}px` }}
                  >
                    {p.kind === "star" ? (
                      <svg width={p.size} height={p.size} viewBox="0 0 10 10" fill="currentColor">
                        <path d="M5 0L6.3 3.7L10 5L6.3 6.3L5 10L3.7 6.3L0 5L3.7 3.7L5 0Z" />
                      </svg>
                    ) : (
                      <span className="thesa-password-field__spark-dot" />
                    )}
                  </span>
                ))}
              </span>
            </span>
            <span className="thesa-password-field__strength-score">{strength}/4</span>
          </div>
        </div>
      ) : null}

      {error ? (
        <p id={errorId} role="alert" className="thesa-password-field__message thesa-password-field__message--error">
          {error}
        </p>
      ) : hint ? (
        <p id={hintId} className="thesa-password-field__message">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default PasswordField;
