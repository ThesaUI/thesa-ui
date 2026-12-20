"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FieldsetHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
} from "react";
import { animate, cubicBezier, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type CheckboxState = "unchecked" | "checked" | "indeterminate";

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "children"> {
  /** Visible label; clicking it toggles the box. */
  label?: ReactNode;
  /** Secondary text, linked with aria-describedby. */
  description?: ReactNode;
  /** Shows the mixed state. It stays mixed for as long as this prop is true. */
  indeterminate?: boolean;
  /** Called with the new checked value. */
  onCheckedChange?: (checked: boolean) => void;
  /** Decorative layer around and behind the box; it never receives pointer events. */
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
 * A native checkbox drawn as a small engineered object. Checking draws the mark and settles the box,
 * unchecking retracts the mark, and the mixed state grows a bar from the centre. The fill changes at
 * once, so the state never waits for the animation. Pass `effect` to add a layer around the box, such
 * as `<ParticleAssembly />`.
 */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  {
    label,
    description,
    indeterminate = false,
    checked,
    defaultChecked,
    onChange,
    onCheckedChange,
    effect,
    disabled,
    className,
    "aria-labelledby": labelledBy,
    "aria-describedby": describedBy,
    ...props
  },
  ref,
) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const controlRef = useRef<HTMLSpanElement>(null);
  const boxRef = useRef<HTMLSpanElement>(null);
  const checkRef = useRef<SVGPathElement>(null);
  const barRef = useRef<SVGPathElement>(null);
  const [own, setOwn] = useState(Boolean(defaultChecked));
  const [, setTick] = useState(0);
  const generatedId = useId();
  const labelId = `${generatedId}label`;
  const descriptionId = `${generatedId}description`;

  const state: CheckboxState = indeterminate ? "indeterminate" : (checked ?? own) ? "checked" : "unchecked";
  const lastState = useRef(state);

  const setRefs = useCallback(
    (node: HTMLInputElement | null) => {
      inputRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // `indeterminate` exists only as a DOM property, and the browser clears it on every click.
  useIsoLayoutEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = indeterminate;
  });

  // A form reset changes the input without a change event.
  useEffect(() => {
    const input = inputRef.current;
    const form = input?.form;
    if (!input || !form) return;
    let timer = 0;
    const onReset = (): void => {
      timer = window.setTimeout(() => setOwn(input.checked));
    };
    form.addEventListener("reset", onReset);
    return () => {
      window.clearTimeout(timer);
      form.removeEventListener("reset", onReset);
    };
  }, []);

  // Every animation is reverted on the next change, so CSS always shows the newest state.
  useIsoLayoutEffect(() => {
    const previous = lastState.current;
    lastState.current = state;
    const control = controlRef.current;
    const box = boxRef.current;
    const check = checkRef.current;
    const bar = barRef.current;
    if (previous === state || !control || !box || !check || !bar || reducedMotion()) return;
    const t = motionTokens(control);
    const running: JSAnimation[] = [];

    if (state === "checked") {
      running.push(
        animate(check, {
          strokeDashoffset: [1, 0],
          opacity: [0, 1],
          delay: t.panel * 0.45,
          duration: t.reveal * 0.85,
          ease: t.easeOut,
        }),
      );
    } else if (state === "indeterminate") {
      running.push(
        animate(bar, {
          strokeDashoffset: [1, 0],
          opacity: [0, 1],
          duration: t.panel * 1.6,
          ease: t.easeOut,
        }),
      );
    }
    if (previous === "checked") {
      running.push(
        animate(check, { strokeDashoffset: [0, 1], opacity: [1, 0], duration: t.panel, ease: t.easeOut }),
      );
    }
    running.push(
      state === "unchecked"
        ? animate(box, { scale: [0.9, 1], duration: t.panel, ease: t.easeOut })
        : animate(box, { scale: [0.82, 1], ease: spring({ stiffness: 460, damping: 22, mass: 0.8 }) }),
    );
    return () => {
      for (const animation of running) animation.revert();
    };
  }, [state]);

  return (
    <label className={cn("thesa-checkbox", className)}>
      <span
        ref={controlRef}
        className="thesa-checkbox__control"
        data-state={state}
        data-disabled={disabled ? "" : undefined}
      >
        {effect ? (
          <span className="thesa-checkbox__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <span ref={boxRef} className="thesa-checkbox__box" aria-hidden="true">
          <svg className="thesa-checkbox__mark" viewBox="0 0 22 22" focusable="false">
            <path ref={checkRef} className="thesa-checkbox__check" d="M5.5 11.5 9.5 15.5 17 7" pathLength={1} />
            <path ref={barRef} className="thesa-checkbox__bar" d="M6 11H16" pathLength={1} />
          </svg>
        </span>
        <input
          {...props}
          ref={setRefs}
          type="checkbox"
          className="thesa-checkbox__input"
          checked={checked}
          defaultChecked={defaultChecked}
          disabled={disabled}
          aria-labelledby={labelledBy ?? (label ? labelId : undefined)}
          aria-describedby={[describedBy, description ? descriptionId : undefined].filter(Boolean).join(" ") || undefined}
          onChange={(event) => {
            setOwn(event.currentTarget.checked);
            setTick((n) => n + 1);
            onChange?.(event);
            onCheckedChange?.(event.currentTarget.checked);
          }}
        />
      </span>
      {label || description ? (
        <span className="thesa-checkbox__text">
          {label ? (
            <span id={labelId} className="thesa-checkbox__label">
              {label}
            </span>
          ) : null}
          {description ? (
            <span id={descriptionId} className="thesa-checkbox__description">
              {description}
            </span>
          ) : null}
        </span>
      ) : null}
    </label>
  );
});

export interface CheckboxGroupProps extends FieldsetHTMLAttributes<HTMLFieldSetElement> {
  /** Accessible and visible name of the group. */
  legend: ReactNode;
}

/** A native fieldset and legend around related checkboxes; `disabled` disables all of them. */
export function CheckboxGroup({ legend, className, children, ...props }: CheckboxGroupProps) {
  return (
    <fieldset {...props} className={cn("thesa-checkbox-group", className)}>
      <legend className="thesa-checkbox-group__legend">{legend}</legend>
      {children}
    </fieldset>
  );
}

export default Checkbox;
