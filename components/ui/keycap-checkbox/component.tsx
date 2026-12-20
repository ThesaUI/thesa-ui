"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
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

interface BurstParticle {
  id: string;
  kind: "star" | "dot";
  tone: "gold" | "emerald" | "slate";
  size: number;
  dx: number;
  dy: number;
  spin: number;
  duration: number;
  delay: number;
}

const STARLIGHT_BURST: readonly BurstParticle[] = [
  { id: "s1", kind: "star", tone: "gold", size: 8, dx: -16, dy: -13, spin: -135, duration: 440, delay: 0 },
  { id: "s2", kind: "star", tone: "emerald", size: 7, dx: 17, dy: -11, spin: 145, duration: 420, delay: 16 },
  { id: "s3", kind: "dot", tone: "gold", size: 3.5, dx: 18, dy: 8, spin: 0, duration: 380, delay: 10 },
  { id: "s4", kind: "star", tone: "slate", size: 6.5, dx: -5, dy: 18, spin: -110, duration: 440, delay: 22 },
  { id: "s5", kind: "dot", tone: "emerald", size: 3.5, dx: -18, dy: 7, spin: 0, duration: 390, delay: 14 },
  { id: "s6", kind: "dot", tone: "slate", size: 3, dx: 4, dy: -19, spin: 0, duration: 400, delay: 8 },
];

export interface KeycapCheckboxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  indeterminate?: boolean;
  /** Emits a mini radial starlight sparkle burst around the tile when checked. */
  sparkle?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function KeycapCheckbox({
  id: idProp,
  label,
  description,
  error,
  indeterminate = false,
  sparkle = true,
  checked,
  defaultChecked = false,
  disabled,
  required,
  className,
  effect,
  onChange,
  onCheckedChange,
  ref,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...rest
}: KeycapCheckboxProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-cb-${autoId}`;
  const descId = `${inputId}-desc`;
  const errorId = `${inputId}-error`;

  const isControlled = checked !== undefined;
  const [internalChecked, setInternalChecked] = useState<boolean>(Boolean(defaultChecked));
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const boxRef = useRef<HTMLSpanElement | null>(null);
  const fillRef = useRef<HTMLSpanElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const dashPathRef = useRef<SVGPathElement | null>(null);
  const burstRingRef = useRef<HTMLSpanElement | null>(null);
  const burstWrapRef = useRef<HTMLSpanElement | null>(null);

  const checkAnimRef = useRef<JSAnimation | null>(null);
  const dashAnimRef = useRef<JSAnimation | null>(null);
  const boxAnimRef = useRef<JSAnimation | null>(null);
  const fillAnimRef = useRef<JSAnimation | null>(null);
  const burstAnimsRef = useRef<JSAnimation[]>([]);
  const isHoveredRef = useRef(false);
  const hasMountedRef = useRef(false);
  const prevVisualStateRef = useRef<"unchecked" | "checked" | "indeterminate">(
    indeterminate ? "indeterminate" : Boolean(isControlled ? checked : defaultChecked) ? "checked" : "unchecked"
  );

  const isChecked = isControlled ? Boolean(checked) : internalChecked;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const visualState: "unchecked" | "checked" | "indeterminate" = indeterminate
    ? "indeterminate"
    : isChecked
      ? "checked"
      : "unchecked";
  const isFilled = visualState !== "unchecked";

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  const cancelBurst = useCallback(() => {
    for (const anim of burstAnimsRef.current) {
      anim.cancel();
    }
    burstAnimsRef.current = [];
  }, []);

  const triggerStarlightBurst = useCallback(() => {
    if (!sparkle || prefersReducedMotion()) return;
    cancelBurst();

    const ring = burstRingRef.current;
    const wrap = burstWrapRef.current;

    if (ring) {
      burstAnimsRef.current.push(
        animate(ring, {
          scale: [0.65, 1.9],
          opacity: [0.85, 0],
          duration: 360,
          ease: "out(3)",
        })
      );
    }

    if (wrap) {
      const nodes = wrap.querySelectorAll(".thesa-keycap-checkbox__spark");
      nodes.forEach((node, idx) => {
        const cfg = STARLIGHT_BURST[idx];
        if (!cfg) return;
        burstAnimsRef.current.push(
          animate(node, {
            translateX: [0, cfg.dx],
            translateY: [0, cfg.dy],
            scale: [0.3, 1.25, 0],
            rotate: cfg.kind === "star" ? [0, cfg.spin] : 0,
            opacity: [0, 1, 0.95, 0],
            duration: cfg.duration,
            delay: cfg.delay,
            ease: "out(3)",
          })
        );
      });
    }
  }, [cancelBurst, sparkle]);

  // Sync native indeterminate property
  useEffect(() => {
    if (inputElRef.current) {
      inputElRef.current.indeterminate = indeterminate;
    }
  }, [indeterminate]);

  // Sync <fieldset disabled> and <form> reset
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
        const next = Boolean(defaultChecked);
        setInternalChecked(next);
        onCheckedChange?.(next);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultChecked, isControlled, onCheckedChange]);

  // Center-out fill bloom + fast SVG checkmark/dash draw + pop spring scale + starlight burst
  useEffect(() => {
    const checkPath = checkPathRef.current;
    const dashPath = dashPathRef.current;
    const boxEl = boxRef.current;
    const fillEl = fillRef.current;
    if (!checkPath || !dashPath) return;

    const prevVisualState = prevVisualStateRef.current;
    prevVisualStateRef.current = visualState;

    checkAnimRef.current?.cancel();
    dashAnimRef.current?.cancel();
    boxAnimRef.current?.cancel();
    fillAnimRef.current?.cancel();

    const checkDrawables = createDrawable(checkPath, 0, 0);
    const dashDrawables = createDrawable(dashPath, 0.5, 0.5);

    const showCheck = visualState === "checked";
    const showDash = visualState === "indeterminate";
    const checkTarget = showCheck ? "0 1" : "0 0";
    const dashTarget = showDash ? "0 1" : "0.5 0.5";

    if (!hasMountedRef.current || prefersReducedMotion()) {
      for (const d of checkDrawables) d.setAttribute("draw", checkTarget);
      for (const d of dashDrawables) d.setAttribute("draw", dashTarget);
      if (fillEl) {
        fillEl.style.transform = `scale(${isFilled ? 1 : 0})`;
        fillEl.style.opacity = isFilled ? "1" : "0";
      }
      if (boxEl) {
        boxEl.style.transform = isHoveredRef.current && !isDisabled ? "scale(1.06)" : "";
      }
      hasMountedRef.current = true;
      return;
    }

    if (fillEl) {
      fillAnimRef.current = animate(fillEl, {
        scale: isFilled ? 1 : 0,
        opacity: isFilled ? 1 : 0,
        duration: isFilled ? 230 : 150,
        ease: isFilled ? spring({ stiffness: 520, damping: 23 }) : "out(3)",
      });
    }

    checkAnimRef.current = animate(checkDrawables, {
      draw: checkTarget,
      delay: showCheck ? 35 : 0,
      duration: showCheck ? 210 : 100,
      ease: showCheck ? "out(3)" : "out(2)",
    });

    dashAnimRef.current = animate(dashDrawables, {
      draw: dashTarget,
      delay: showDash ? 30 : 0,
      duration: showDash ? 180 : 95,
      ease: showDash ? "out(3)" : "out(2)",
    });

    if (boxEl) {
      const restScale = isHoveredRef.current && !isDisabled ? 1.06 : 1;
      boxAnimRef.current = animate(boxEl, {
        scale: showCheck ? [0.82, 1.15, restScale] : [0.88, 1.06, restScale],
        ease: spring({ stiffness: 560, damping: 19, mass: 0.8 }),
        onComplete: () => {
          if (restScale === 1) {
            boxEl.style.transform = "";
          }
        },
      });
    }

    if (showCheck && prevVisualState !== "checked") {
      triggerStarlightBurst();
    }

    return () => {
      checkAnimRef.current?.cancel();
      dashAnimRef.current?.cancel();
      boxAnimRef.current?.cancel();
      fillAnimRef.current?.cancel();
    };
  }, [isDisabled, isFilled, visualState, triggerStarlightBurst]);

  useEffect(() => {
    return () => {
      checkAnimRef.current?.cancel();
      dashAnimRef.current?.cancel();
      boxAnimRef.current?.cancel();
      fillAnimRef.current?.cancel();
      cancelBurst();
    };
  }, [cancelBurst]);

  const animateBoxScale = useCallback(
    (target: number) => {
      const boxEl = boxRef.current;
      if (!boxEl || isDisabled) return;
      boxAnimRef.current?.cancel();
      if (prefersReducedMotion()) {
        boxEl.style.transform = target === 1 ? "" : `scale(${target})`;
        return;
      }
      boxAnimRef.current = animate(boxEl, {
        scale: target,
        ease: spring({ stiffness: 520, damping: 24 }),
        onComplete: () => {
          if (target === 1) {
            boxEl.style.transform = "";
          }
        },
      });
    },
    [isDisabled]
  );

  const handlePointerEnter = () => {
    isHoveredRef.current = true;
    animateBoxScale(1.06);
  };

  const handlePointerLeave = () => {
    isHoveredRef.current = false;
    animateBoxScale(1);
  };

  const handlePointerDown = () => {
    animateBoxScale(0.86);
  };

  const handlePointerUp = () => {
    animateBoxScale(isHoveredRef.current ? 1.06 : 1);
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.checked;
    if (!isControlled) {
      setInternalChecked(next);
    }
    onChange?.(event);
    onCheckedChange?.(next);
  };

  const describedByParts: string[] = [];
  if (ariaDescribedBy) describedByParts.push(ariaDescribedBy);
  if (description) describedByParts.push(descId);
  if (error) describedByParts.push(errorId);

  return (
    <div
      className={cn("thesa-keycap-checkbox", className)}
      data-state={visualState}
      data-checked={isChecked ? "true" : "false"}
      data-indeterminate={indeterminate ? "true" : "false"}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
    >
      <label
        className="thesa-keycap-checkbox__row"
        htmlFor={inputId}
        onPointerEnter={handlePointerEnter}
        onPointerLeave={handlePointerLeave}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerLeave}
      >
        {effect ? (
          <span className="thesa-keycap-checkbox__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <span className="thesa-keycap-checkbox__hit">
          <input
            {...rest}
            ref={setInputRef}
            id={inputId}
            type="checkbox"
            className="thesa-keycap-checkbox__input"
            checked={isControlled ? isChecked : undefined}
            defaultChecked={!isControlled ? defaultChecked : undefined}
            disabled={disabled}
            required={required}
            aria-checked={indeterminate ? "mixed" : isChecked}
            aria-invalid={isInvalid || undefined}
            aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
            onChange={handleChange}
          />

          <span ref={boxRef} className="thesa-keycap-checkbox__box" aria-hidden="true">
            <span ref={fillRef} className="thesa-keycap-checkbox__fill" />
            <svg
              className="thesa-keycap-checkbox__glyph"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              aria-hidden="true"
            >
              <path
                ref={checkPathRef}
                className="thesa-keycap-checkbox__stroke"
                d="M 3.25 8.25 L 6.5 11.5 L 12.75 4.75"
              />
              <path
                ref={dashPathRef}
                className="thesa-keycap-checkbox__stroke"
                d="M 3.75 8 L 12.25 8"
              />
            </svg>
          </span>

          {sparkle ? (
            <span ref={burstWrapRef} className="thesa-keycap-checkbox__burst" aria-hidden="true">
              <span ref={burstRingRef} className="thesa-keycap-checkbox__burst-ring" />
              {STARLIGHT_BURST.map((pt) =>
                pt.kind === "star" ? (
                  <svg
                    key={pt.id}
                    className="thesa-keycap-checkbox__spark thesa-keycap-checkbox__spark--star"
                    data-spark-tone={pt.tone}
                    viewBox="0 0 12 12"
                    width={pt.size}
                    height={pt.size}
                  >
                    <path
                      d="M6 0.6 L7.3 4.7 L11.4 6 L7.3 7.3 L6 11.4 L4.7 7.3 L0.6 6 L4.7 4.7 Z"
                      fill="currentColor"
                    />
                  </svg>
                ) : (
                  <span
                    key={pt.id}
                    className="thesa-keycap-checkbox__spark thesa-keycap-checkbox__spark--dot"
                    data-spark-tone={pt.tone}
                    style={{ width: `${pt.size}px`, height: `${pt.size}px` }}
                  />
                )
              )}
            </span>
          ) : null}
        </span>

        {label || description ? (
          <span className="thesa-keycap-checkbox__copy">
            {label ? (
              <span className="thesa-keycap-checkbox__label">
                <span>{label}</span>
                {required ? (
                  <span className="thesa-keycap-checkbox__required" aria-hidden="true">
                    *
                  </span>
                ) : null}
              </span>
            ) : null}
            {description ? (
              <span id={descId} className="thesa-keycap-checkbox__description">
                {description}
              </span>
            ) : null}
          </span>
        ) : null}
      </label>

      {error ? (
        <p id={errorId} className="thesa-keycap-checkbox__error" role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default KeycapCheckbox;
