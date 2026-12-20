"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "type" | "role"> {
  /** Controlled on/off state. */
  checked?: boolean;
  /** Initial state when uncontrolled. */
  defaultChecked?: boolean;
  /** Called with the next state when the user toggles. */
  onCheckedChange?: (checked: boolean) => void;
  /** Decorative layer behind the thumb; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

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
 * A native switch whose thumb travels a shallow orbital channel: it rises over the middle on the way
 * on with light flowing behind it, and dips under on a quicker way back. State is told by position and
 * by the bar and ring marks, not by color alone. Name it with a `<label htmlFor>` or `aria-label`.
 * Pass `effect`, such as `<OrbitToggle />`, to add a visual layer.
 */
export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(function Switch(
  {
    checked,
    defaultChecked = false,
    onCheckedChange,
    effect,
    className,
    disabled,
    onClick,
    onPointerDown,
    onPointerUp,
    onPointerLeave,
    onPointerCancel,
    onKeyDown,
    onKeyUp,
    onBlur,
    ...props
  },
  ref,
) {
  const [own, setOwn] = useState(defaultChecked);
  const [held, setHeld] = useState(false);
  const on = checked ?? own;
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement>(null);
  const trailRef = useRef<HTMLSpanElement>(null);
  const running = useRef<JSAnimation[]>([]);
  const last = useRef(on);

  const setRefs = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const stop = (): void => {
    for (const animation of running.current) animation.revert();
    running.current = [];
  };

  useEffect(() => {
    if (last.current === on) return;
    last.current = on;
    const host = hostRef.current;
    const thumb = thumbRef.current;
    const trail = trailRef.current;
    if (!host || !thumb || !trail) return;
    const travel = host.offsetWidth - thumb.offsetWidth - thumb.offsetLeft * 2;
    // An unfinished trip leaves an inline transform, so a reversal starts from where the thumb is.
    const current = running.current.length ? new DOMMatrix(getComputedStyle(thumb).transform).m41 : on ? 0 : travel;
    stop();
    if (disabled || reducedMotion()) return;
    const t = motionTokens(host);
    const duration = on ? t.panel * 1.9 : t.panel * 1.5;
    running.current = [
      animate(thumb, {
        translateX: [current, on ? travel : 0],
        scale: [
          { from: 1, to: on ? 1.06 : 0.94, duration: duration * 0.4 },
          { to: 1, duration: duration * 0.6 },
        ],
        duration,
        ease: t.easeOut,
        onComplete: () => stop(),
      }),
      animate(trail, {
        translateX: on ? ["-100%", "100%"] : ["100%", "-100%"],
        opacity: [
          { from: 0, to: 0.65, duration: duration * 0.3 },
          { to: 0, duration: duration * 0.7 },
        ],
        duration,
        ease: t.easeOut,
      }),
    ];
  }, [on, disabled]);

  useEffect(() => () => stop(), []);

  const release = (): void => setHeld(false);

  return (
    <button
      {...props}
      ref={setRefs}
      type="button"
      role="switch"
      aria-checked={on}
      className={cn("thesa-switch", className)}
      data-state={on ? "checked" : "unchecked"}
      data-pressed={held && !disabled ? "" : undefined}
      disabled={disabled}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented) return;
        if (checked === undefined) setOwn(!on);
        onCheckedChange?.(!on);
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (event.button === 0) setHeld(true);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        release();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        release();
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        release();
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === " " || event.key === "Enter") setHeld(true);
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event);
        release();
      }}
      onBlur={(event) => {
        onBlur?.(event);
        release();
      }}
    >
      {effect ? (
        <span className="thesa-switch__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span className="thesa-switch__channel" aria-hidden="true">
        <span ref={trailRef} className="thesa-switch__trail" />
      </span>
      <span className="thesa-switch__mark thesa-switch__mark--on" aria-hidden="true" />
      <span className="thesa-switch__mark thesa-switch__mark--off" aria-hidden="true" />
      <span ref={thumbRef} className="thesa-switch__thumb" data-switch-thumb="" aria-hidden="true" />
    </button>
  );
});

export default Switch;
