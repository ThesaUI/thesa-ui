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
    press: ms("--motion-press", 75),
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * A semantic button built like a small engineered object. Hover or keyboard focus sweeps a soft
 * specular sheen across the surface, pressing compresses it and releases a ripple with a crisp
 * spring return, loading spins the indicator with a calm breathing sheen, and success draws the
 * check and settles cleanly. Pass `effect` to put a visual layer, such as `<EnergyCore />`,
 * beneath the label.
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

  /** Soft angled specular sheen sweep across the button surface. */
  const sweep = (): void => {
    const host = hostRef.current;
    const sheen = sheenRef.current;
    if (!host || !sheen || disabled || state !== "idle" || reducedMotion()) return;
    const t = motionTokens(host);
    stopHover();
    hoverRef.current = [
      animate(sheen, {
        translateX: ["-140%", "260%"],
        opacity: [
          { from: 0, to: 0.85, duration: t.panel },
          { to: 0, duration: t.reveal },
        ],
        duration: t.reveal + t.panel,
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
    dot.style.width = dot.style.height = `${box.width * 2}px`;
    animate(dot, { scale: [0, 1], opacity: [0.22, 0], duration: t.reveal, ease: t.easeOut });
  };

  // Press: quick compression, crisp spring return.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion() || (!pressed && !wasPressed.current)) return;
    wasPressed.current = pressed;
    const t = motionTokens(host);
    scaleRef.current?.cancel();
    scaleRef.current = pressed
      ? animate(host, { scale: 0.97, duration: t.press, ease: t.easeOut })
      : animate(host, {
          scale: 1,
          ease: spring({ stiffness: 480, damping: 24, mass: 0.8 }),
          onComplete: () => host.style.removeProperty("transform"),
        });
  }, [pressed]);

  // State choreography. Every animation is reverted on the next change, so the resting look of the
  // newest state always comes from CSS, however fast the states arrive.
  useEffect(() => {
    const host = hostRef.current;
    const changed = lastState.current !== state;
    lastState.current = state;
    stopHover();
    if (!host || reducedMotion()) return;
    const t = motionTokens(host);
    const running: JSAnimation[] = [];

    if (changed && contentRef.current) {
      running.push(
        animate(contentRef.current, { translateY: ["5px", "0px"], opacity: [0, 1], duration: t.panel, ease: t.easeOut }),
      );
    }
    if (state === "loading") {
      if (glyphRef.current) {
        running.push(animate(glyphRef.current, { rotate: [0, 360], duration: t.reveal * 1.8, ease: "linear", loop: true }));
      }
      if (sheenRef.current) {
        running.push(
          animate(sheenRef.current, {
            translateX: ["-140%", "260%"],
            opacity: [
              { from: 0, to: 0.5, duration: t.reveal },
              { to: 0, duration: t.reveal * 1.4 },
            ],
            duration: t.reveal * 3.2,
            ease: t.easeOut,
            loop: true,
          }),
        );
      }
    }
    if (state === "success" && changed) {
      const check = glyphRef.current?.querySelector("path");
      if (check) {
        running.push(animate(check, { strokeDashoffset: [1, 0], duration: t.reveal, ease: t.easeOut }));
      }
      if (sheenRef.current) {
        running.push(
          animate(sheenRef.current, {
            translateX: ["-140%", "260%"],
            opacity: [
              { from: 0, to: 0.85, duration: t.panel },
              { to: 0, duration: t.reveal },
            ],
            duration: t.reveal + t.panel,
            ease: t.easeOut,
          }),
        );
      }
      ripple();
    }
    // Pause loading animations while the button is off screen.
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
