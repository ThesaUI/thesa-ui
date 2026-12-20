"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type PressToggleVariant = "outline" | "surface";
export type PressToggleSize = "sm" | "md";

export interface PressToggleProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  ref?: Ref<HTMLButtonElement>;
  pressed?: boolean;
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  variant?: PressToggleVariant;
  size?: PressToggleSize;
  effect?: ReactNode;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

export function PressToggle({
  ref,
  pressed: controlledPressed,
  defaultPressed = false,
  onPressedChange,
  variant = "surface",
  size = "md",
  disabled = false,
  effect,
  className,
  children,
  type = "button",
  onClick,
  onPointerEnter,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  ...rest
}: PressToggleProps) {
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const glowRef = useRef<HTMLSpanElement | null>(null);
  const glintRef = useRef<HTMLSpanElement | null>(null);
  const labelRef = useRef<HTMLSpanElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const pulseRef = useRef<SVGCircleElement | null>(null);
  const dotRef = useRef<SVGCircleElement | null>(null);

  const hostAnimRef = useRef<JSAnimation | null>(null);
  const glowAnimRef = useRef<JSAnimation | null>(null);
  const glintAnimRef = useRef<JSAnimation | null>(null);
  const labelAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const dotAnimRef = useRef<JSAnimation | null>(null);
  const pulseAnimRef = useRef<JSAnimation | null>(null);
  const hasMountedRef = useRef(false);
  const hoveredRef = useRef(false);
  const depressedRef = useRef(false);

  const [uncontrolledPressed, setUncontrolledPressed] = useState(defaultPressed);
  const [depressed, setDepressed] = useState(false);

  const setDepressedState = useCallback((next: boolean) => {
    depressedRef.current = next;
    setDepressed(next);
  }, []);

  const isControlled = controlledPressed !== undefined;
  const isPressed = isControlled ? controlledPressed : uncontrolledPressed;

  const setMergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelAll = useCallback(() => {
    hostAnimRef.current?.cancel();
    hostAnimRef.current = null;
    glowAnimRef.current?.cancel();
    glowAnimRef.current = null;
    glintAnimRef.current?.cancel();
    glintAnimRef.current = null;
    labelAnimRef.current?.cancel();
    labelAnimRef.current = null;
    ringAnimRef.current?.cancel();
    ringAnimRef.current = null;
    dotAnimRef.current?.cancel();
    dotAnimRef.current = null;
    pulseAnimRef.current?.cancel();
    pulseAnimRef.current = null;
  }, []);

  const animateHoverLift = useCallback(
    (lifted: boolean) => {
      const el = hostRef.current;
      if (!el || disabled || prefersReducedMotion()) return;
      hostAnimRef.current?.cancel();
      hostAnimRef.current = animate(el, {
        translateY: lifted ? -1 : 0,
        scale: 1,
        duration: 180,
        ease: "outCubic",
      });
    },
    [disabled],
  );

  const animateDetentDown = useCallback(() => {
    const el = hostRef.current;
    if (!el || disabled || prefersReducedMotion()) return;
    hostAnimRef.current?.cancel();
    hostAnimRef.current = animate(el, {
      scale: 0.95,
      translateY: 1,
      duration: 75,
      ease: "outQuad",
    });
  }, [disabled]);

  const animateDetentRelease = useCallback(() => {
    const el = hostRef.current;
    if (!el || prefersReducedMotion()) return;
    hostAnimRef.current?.cancel();
    hostAnimRef.current = animate(el, {
      scale: 1,
      translateY: hoveredRef.current ? -1 : 0,
      ease: spring({ stiffness: 560, damping: 18, mass: 0.72 }),
    });
  }, []);

  useEffect(() => {
    const ring = ringRef.current;
    const dot = dotRef.current;
    const pulse = pulseRef.current;
    const glow = glowRef.current;
    const glint = glintRef.current;
    const label = labelRef.current;
    const host = hostRef.current;
    if (!dot) return;

    const reduced = prefersReducedMotion();

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      dot.style.transform = isPressed ? "scale(1)" : "scale(0.28)";
      dot.style.opacity = isPressed ? "1" : "0.34";
      if (ring) {
        ring.style.transform = "scale(1)";
      }
      if (pulse) {
        pulse.style.opacity = "0";
      }
      if (glow) {
        glow.style.opacity = isPressed ? "1" : "0";
        glow.style.transform = isPressed ? "scale(1)" : "scale(0.94)";
      }
      if (glint) {
        glint.style.opacity = "0";
      }
      if (label) {
        label.style.transform = "";
        label.style.opacity = "1";
      }
      return;
    }

    ringAnimRef.current?.cancel();
    dotAnimRef.current?.cancel();
    pulseAnimRef.current?.cancel();
    glowAnimRef.current?.cancel();
    glintAnimRef.current?.cancel();
    labelAnimRef.current?.cancel();

    if (reduced) {
      dot.style.transform = isPressed ? "scale(1)" : "scale(0.28)";
      dot.style.opacity = isPressed ? "1" : "0.34";
      if (ring) {
        ring.style.transform = "scale(1)";
      }
      if (pulse) {
        pulse.style.opacity = "0";
      }
      if (glow) {
        glow.style.opacity = isPressed ? "1" : "0";
        glow.style.transform = isPressed ? "scale(1)" : "scale(0.94)";
      }
      if (glint) {
        glint.style.opacity = "0";
      }
      if (label) {
        label.style.transform = "";
        label.style.opacity = "1";
      }
      return;
    }

    // Crisp high-contrast vertical text flip on state latch/unlatch
    if (label) {
      labelAnimRef.current = animate(label, {
        translateY: isPressed ? [8, 0] : [-8, 0],
        scale: [0.94, 1],
        opacity: [0.25, 1],
        duration: 240,
        ease: "outExpo",
      });
    }

    if (isPressed) {
      dotAnimRef.current = animate(dot, {
        scale: [0.22, 1],
        opacity: [0.3, 1],
        ease: spring({ stiffness: 520, damping: 16, mass: 0.65 }),
      });
      if (ring) {
        ringAnimRef.current = animate(ring, {
          scale: [1, 1.2, 1],
          duration: 320,
          ease: "outCubic",
        });
      }
      if (pulse) {
        pulseAnimRef.current = animate(pulse, {
          scale: [0.55, 1.6],
          opacity: [0.62, 0],
          duration: 420,
          ease: "outExpo",
        });
      }
      if (glow) {
        glowAnimRef.current = animate(glow, {
          scale: [0.92, 1.03, 1],
          opacity: [0, 1],
          ease: spring({ stiffness: 460, damping: 20, mass: 0.72 }),
        });
      }
      if (glint) {
        glintAnimRef.current = animate(glint, {
          translateX: ["-135%", "270%"],
          opacity: [0, 0.78, 0],
          duration: 520,
          ease: "out(2)",
        });
      }
    } else {
      dotAnimRef.current = animate(dot, {
        scale: 0.28,
        opacity: 0.34,
        ease: spring({ stiffness: 460, damping: 24, mass: 0.7 }),
      });
      if (ring) {
        ringAnimRef.current = animate(ring, {
          scale: [0.9, 1],
          duration: 220,
          ease: "outCubic",
        });
      }
      if (pulse) {
        pulse.style.opacity = "0";
      }
      if (glow) {
        glowAnimRef.current = animate(glow, {
          scale: 0.94,
          opacity: 0,
          duration: 200,
          ease: "outCubic",
        });
      }
      if (glint) {
        glint.style.opacity = "0";
      }
    }

    // Active pill spring scale pop on transition
    if (host && !depressedRef.current) {
      hostAnimRef.current?.cancel();
      hostAnimRef.current = animate(host, {
        scale: isPressed ? [0.94, 1.05, 1] : [0.97, 1],
        translateY: hoveredRef.current ? -1 : 0,
        ease: spring({ stiffness: 580, damping: 16, mass: 0.7 }),
      });
    }
  }, [isPressed]);

  useEffect(() => {
    return () => {
      cancelAll();
    };
  }, [cancelAll]);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      const next = !isPressed;
      if (!isControlled) {
        setUncontrolledPressed(next);
      }
      onPressedChange?.(next);
    }
    onClick?.(e);
  };

  const handlePointerEnter = (e: PointerEvent<HTMLButtonElement>) => {
    hoveredRef.current = true;
    if (!depressed) {
      animateHoverLift(true);
    }
    onPointerEnter?.(e);
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!disabled && e.button === 0) {
      setDepressedState(true);
      animateDetentDown();
    }
    onPointerDown?.(e);
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (depressed) {
      setDepressedState(false);
      animateDetentRelease();
    }
    onPointerUp?.(e);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
    hoveredRef.current = false;
    if (depressed) {
      setDepressedState(false);
      animateDetentRelease();
    } else {
      animateHoverLift(false);
    }
    onPointerLeave?.(e);
  };

  const handlePointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
    hoveredRef.current = false;
    if (depressed) {
      setDepressedState(false);
      animateDetentRelease();
    } else {
      animateHoverLift(false);
    }
    onPointerCancel?.(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!disabled && (e.key === " " || e.key === "Enter") && !e.repeat) {
      setDepressedState(true);
      animateDetentDown();
    }
    onKeyDown?.(e);
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (depressed && (e.key === " " || e.key === "Enter")) {
      setDepressedState(false);
      animateDetentRelease();
    }
    onKeyUp?.(e);
  };

  return (
    <button
      ref={setMergedRef}
      type={type}
      disabled={disabled}
      aria-pressed={isPressed}
      data-state={isPressed ? "on" : "off"}
      data-pressed={isPressed ? "true" : "false"}
      data-variant={variant}
      data-size={size}
      className={cn("thesa-press-toggle", className)}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      {...rest}
    >
      <span ref={glowRef} className="thesa-press-toggle__glow" aria-hidden="true" />

      {effect ? (
        <span className="thesa-press-toggle__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-press-toggle__chrome" aria-hidden="true">
        <span ref={glintRef} className="thesa-press-toggle__glint" />
      </span>

      <span className="thesa-press-toggle__inner">
        <svg
          className="thesa-press-toggle__indicator"
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          aria-hidden="true"
          focusable="false"
        >
          <circle
            ref={ringRef}
            className="thesa-press-toggle__ring"
            cx="7"
            cy="7"
            r="5"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle
            ref={pulseRef}
            className="thesa-press-toggle__pulse"
            cx="7"
            cy="7"
            r="4.2"
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <circle
            ref={dotRef}
            className="thesa-press-toggle__dot"
            cx="7"
            cy="7"
            r="3.2"
          />
        </svg>
        <span className="thesa-press-toggle__label-slot">
          <span ref={labelRef} className="thesa-press-toggle__label">
            {children}
          </span>
        </span>
      </span>
    </button>
  );
}

export default PressToggle;
