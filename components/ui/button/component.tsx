"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from "react";
import { animate, spring, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type ButtonState = "idle" | "loading" | "success";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Visual intent. Defaults to "default". */
  variant?: "default" | "destructive";
  /** Progress of the action. Loading ignores clicks. Defaults to "idle". */
  state?: ButtonState;
  /** Decorative layer rendered behind the label; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    press: ms("--motion-press", 75),
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/** Gives the perimeter rect the same corner radius as the button, so the trace follows its outline. */
function fitTrace(button: HTMLElement, rect: SVGRectElement): void {
  const radius = parseFloat(getComputedStyle(button).borderTopLeftRadius) || 0;
  const clamped = Math.max(0, Math.min(radius, button.offsetHeight / 2, button.offsetWidth / 2) - 3);
  rect.setAttribute("rx", String(clamped));
  rect.setAttribute("ry", String(clamped));
}

/**
 * A semantic button built like a small engineered object. Hover or keyboard focus sends one sweep
 * around its perimeter, pressing compresses it and releases a ripple with an elastic return, loading
 * keeps the trace orbiting, and success closes the ring and pulses once. Pass `effect` to put a
 * visual layer, such as `<EnergyCore />`, beneath the label.
 */
export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    variant = "default",
    state = "idle",
    effect,
    type = "button",
    className,
    children,
    disabled,
    onClick,
    onPointerDown,
    onPointerUp,
    onPointerEnter,
    onPointerLeave,
    onPointerCancel,
    onKeyDown,
    onKeyUp,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const traceRef = useRef<SVGRectElement>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const rippleRef = useRef<HTMLSpanElement>(null);
  const contentRef = useRef<HTMLSpanElement>(null);
  const glyphRef = useRef<SVGSVGElement>(null);
  const hoverRef = useRef<JSAnimation[]>([]);
  const scaleRef = useRef<JSAnimation | null>(null);
  const lastState = useRef(state);
  const wasPressed = useRef(false);
  const [held, setHeld] = useState(false);

  const interactive = !disabled && state !== "loading";
  const pressed = held && interactive;

  const setRefs = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const stopHover = (): void => {
    for (const animation of hoverRef.current) animation.revert();
    hoverRef.current = [];
  };

  /** One lap of the perimeter followed by a short highlight settle. */
  const sweep = (): void => {
    const host = hostRef.current;
    const trace = traceRef.current;
    const sheen = sheenRef.current;
    if (!host || !trace || !sheen || disabled || state !== "idle" || reducedMotion()) return;
    const t = motionTokens(host);
    fitTrace(host, trace);
    stopHover();
    hoverRef.current = [
      animate(trace, {
        strokeDashoffset: [28, -100],
        opacity: [
          { from: 0, to: 0.9, duration: t.panel },
          { to: 0.9, duration: t.reveal },
          { to: 0, duration: t.panel * 2 },
        ],
        duration: t.reveal + t.panel * 3,
        ease: t.easeOut,
      }),
      animate(sheen, {
        opacity: [
          { from: 0, to: 1, duration: t.panel, delay: t.reveal },
          { to: 0, duration: t.reveal },
        ],
        ease: t.easeOut,
      }),
    ];
  };

  const ripple = (clientX?: number, clientY?: number): void => {
    const host = hostRef.current;
    const dot = rippleRef.current;
    if (!host || !dot || reducedMotion()) return;
    const t = motionTokens(host);
    const box = host.getBoundingClientRect();
    dot.style.left = `${clientX === undefined ? box.width / 2 : clientX - box.left}px`;
    dot.style.top = `${clientY === undefined ? box.height / 2 : clientY - box.top}px`;
    // The dot is 2 units of its own size wide enough to cross the button from any origin.
    dot.style.width = dot.style.height = `${box.width * 2}px`;
    animate(dot, { scale: [0, 1], opacity: [0.22, 0], duration: t.reveal, ease: t.easeOut });
  };

  // Press: quick compression, elastic return.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion() || (!pressed && !wasPressed.current)) return;
    wasPressed.current = pressed;
    const t = motionTokens(host);
    scaleRef.current?.cancel();
    scaleRef.current = pressed
      ? animate(host, { scaleX: 0.965, scaleY: 0.92, duration: t.press, ease: t.easeOut })
      : animate(host, {
          scaleX: 1,
          scaleY: 1,
          ease: spring({ bounce: 0.55, duration: t.reveal }),
          onComplete: () => host.style.removeProperty("transform"),
        });
  }, [pressed]);

  // State choreography. Every animation is reverted on the next change, so the resting look of the
  // newest state always comes from CSS, however fast the states arrive.
  useEffect(() => {
    const host = hostRef.current;
    const trace = traceRef.current;
    const changed = lastState.current !== state;
    lastState.current = state;
    stopHover();
    if (!host || !trace) return;
    // Fitted before the motion check: the static loading and success rings need the radius too.
    fitTrace(host, trace);
    if (reducedMotion()) return;
    const t = motionTokens(host);
    const running: JSAnimation[] = [];

    if (changed && contentRef.current) {
      running.push(
        animate(contentRef.current, { translateY: ["0.5em", "0em"], opacity: [0, 1], duration: t.panel, ease: t.easeOut }),
      );
    }
    if (state === "loading") {
      running.push(animate(trace, { strokeDashoffset: [0, -100], duration: t.reveal * 3, ease: "linear", loop: true }));
      if (glyphRef.current) {
        running.push(animate(glyphRef.current, { rotate: [0, 360], duration: t.reveal * 2, ease: "linear", loop: true }));
      }
    }
    if (state === "success" && changed) {
      running.push(
        animate(trace, {
          strokeDasharray: ["0 100", "100 0"],
          opacity: [1, 0.55],
          duration: t.reveal,
          ease: t.easeOut,
        }),
      );
      const check = glyphRef.current?.querySelector("path");
      if (check) {
        running.push(animate(check, { strokeDashoffset: [1, 0], duration: t.reveal, ease: t.easeOut }));
      }
      ripple();
    }
    // The loading orbit rests while the button is off screen.
    const watcher =
      state === "loading" && typeof IntersectionObserver !== "undefined"
        ? new IntersectionObserver(([entry]) => {
            for (const animation of running) {
              if (entry?.isIntersecting) animation.resume();
              else animation.pause();
            }
          })
        : null;
    watcher?.observe(host);
    return () => {
      watcher?.disconnect();
      for (const animation of running) animation.revert();
    };
    // ripple reads refs only.
  }, [state]);

  useEffect(
    () => () => {
      stopHover();
      scaleRef.current?.cancel();
    },
    [],
  );

  const release = (): void => setHeld(false);

  return (
    <button
      {...props}
      ref={setRefs}
      type={type}
      className={cn("thesa-button", className)}
      data-variant={variant}
      data-state={state}
      data-pressed={pressed ? "" : undefined}
      disabled={disabled}
      aria-disabled={state === "loading" || props["aria-disabled"] || undefined}
      aria-busy={state === "loading" || undefined}
      onClick={(event) => {
        // Loading keeps focus (no native disabled) but swallows the action, including form submit.
        if (state === "loading") event.preventDefault();
        else onClick?.(event);
      }}
      onPointerDown={(event: PointerEvent<HTMLButtonElement>) => {
        onPointerDown?.(event);
        if (!interactive || event.button !== 0) return;
        setHeld(true);
        ripple(event.clientX, event.clientY);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        release();
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (event.pointerType !== "touch") sweep();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        release();
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        release();
      }}
      onKeyDown={(event: KeyboardEvent<HTMLButtonElement>) => {
        onKeyDown?.(event);
        if (!interactive || event.repeat || (event.key !== " " && event.key !== "Enter")) return;
        setHeld(true);
        ripple();
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event);
        release();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        if (event.currentTarget.matches(":focus-visible")) sweep();
      }}
      onBlur={(event) => {
        onBlur?.(event);
        release();
      }}
    >
      {effect ? (
        <span className="thesa-button__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span className="thesa-button__light" aria-hidden="true">
        <span ref={sheenRef} className="thesa-button__sheen" />
        <span ref={rippleRef} className="thesa-button__ripple" />
      </span>
      <svg className="thesa-button__trace" aria-hidden="true" focusable="false">
        <rect ref={traceRef} pathLength={100} />
      </svg>
      <span ref={contentRef} className="thesa-button__content">
        {state === "idle" ? null : (
          <svg
            key={state}
            ref={glyphRef}
            className="thesa-button__glyph"
            viewBox="0 0 16 16"
            aria-hidden="true"
            focusable="false"
          >
            {state === "loading" ? (
              <path d="M8 2a6 6 0 1 1-6 6" />
            ) : (
              <path d="M3 8.5 6.5 12 13 4.5" pathLength={1} />
            )}
          </svg>
        )}
        {children}
      </span>
      <span className="thesa-button__sr" aria-live="polite">
        {state === "loading" ? " Loading" : state === "success" ? " Done" : ""}
      </span>
    </button>
  );
});

export default Button;
