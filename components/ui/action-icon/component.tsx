"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type ActionIconVariant = "default" | "ghost" | "inverted" | "destructive";
export type ActionIconSize = "sm" | "md" | "lg";
export type ActionIconShape = "square" | "round";

export interface ActionIconProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "aria-label" | "color"> {
  ref?: Ref<HTMLButtonElement>;
  "aria-label": string;
  variant?: ActionIconVariant;
  size?: ActionIconSize;
  shape?: ActionIconShape;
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

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function ActionIcon({
  ref,
  "aria-label": ariaLabel,
  variant = "default",
  size = "md",
  shape = "square",
  disabled = false,
  effect,
  className,
  children,
  type = "button",
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onFocus,
  onBlur,
  onKeyDown,
  onKeyUp,
  ...rest
}: ActionIconProps) {
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const magnetRef = useRef<HTMLSpanElement | null>(null);
  const glyphRef = useRef<HTMLSpanElement | null>(null);

  const haloAnimRef = useRef<JSAnimation | null>(null);
  const magnetAnimRef = useRef<JSAnimation | null>(null);
  const glyphBounceAnimRef = useRef<JSAnimation | null>(null);
  const pressAnimRef = useRef<JSAnimation | null>(null);
  const hasMountedHaloRef = useRef(false);
  const hasMountedEngageRef = useRef(false);
  const spinDirRef = useRef(1);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);

  const isEngaged = !disabled && (hovered || focused);

  const setMergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelHaloAnim = useCallback(() => {
    haloAnimRef.current?.cancel();
    haloAnimRef.current = null;
  }, []);

  const cancelMagnetAnim = useCallback(() => {
    magnetAnimRef.current?.cancel();
    magnetAnimRef.current = null;
  }, []);

  const cancelGlyphBounceAnim = useCallback(() => {
    glyphBounceAnimRef.current?.cancel();
    glyphBounceAnimRef.current = null;
  }, []);

  const cancelPressAnim = useCallback(() => {
    pressAnimRef.current?.cancel();
    pressAnimRef.current = null;
  }, []);

  const resetMagneticGlyph = useCallback(() => {
    const magnet = magnetRef.current;
    if (!magnet) return;
    cancelMagnetAnim();
    if (prefersReducedMotion()) {
      magnet.style.transform = "";
      return;
    }
    magnetAnimRef.current = animate(magnet, {
      translateX: 0,
      translateY: 0,
      ease: spring({ stiffness: 480, damping: 22, mass: 0.7 }),
    });
  }, [cancelMagnetAnim]);

  const animatePressDown = useCallback(() => {
    const el = hostRef.current;
    const glyph = glyphRef.current;
    if (!el || disabled || prefersReducedMotion()) return;
    cancelPressAnim();
    pressAnimRef.current = animate(el, {
      scale: 0.91,
      duration: 75,
      ease: "outQuad",
    });
    if (glyph) {
      cancelGlyphBounceAnim();
      glyphBounceAnimRef.current = animate(glyph, {
        scale: 0.86,
        rotate: -12 * spinDirRef.current,
        duration: 85,
        ease: "outQuad",
      });
    }
  }, [cancelGlyphBounceAnim, cancelPressAnim, disabled]);

  const animatePressUp = useCallback(
    (engagedAfter: boolean, settleGlyph: boolean) => {
      const el = hostRef.current;
      const glyph = glyphRef.current;
      if (!el || prefersReducedMotion()) return;
      cancelPressAnim();
      pressAnimRef.current = animate(el, {
        scale: 1,
        ease: spring({ stiffness: 560, damping: 20, mass: 0.72 }),
      });
      if (glyph && settleGlyph) {
        cancelGlyphBounceAnim();
        glyphBounceAnimRef.current = animate(glyph, {
          scale: engagedAfter ? 1.07 : 1,
          rotate: engagedAfter ? -5 : 0,
          ease: spring({ stiffness: 500, damping: 18, mass: 0.68 }),
        });
      }
    },
    [cancelGlyphBounceAnim, cancelPressAnim],
  );

  // Soft radial glow halo blooming smoothly on hover, focus, and press
  useEffect(() => {
    const halo = haloRef.current;
    if (!halo) return;

    const activeHalo = !disabled && (isEngaged || pressed);

    if (!hasMountedHaloRef.current) {
      hasMountedHaloRef.current = true;
      halo.style.transform = activeHalo ? "scale(1.04)" : "scale(0.52)";
      halo.style.opacity = activeHalo ? "1" : "0";
      return;
    }

    cancelHaloAnim();

    if (prefersReducedMotion()) {
      halo.style.transform = activeHalo ? "scale(1.04)" : "scale(0.52)";
      halo.style.opacity = activeHalo ? "1" : "0";
      return;
    }

    if (pressed && !disabled) {
      haloAnimRef.current = animate(halo, {
        scale: 1.18,
        opacity: 1,
        ease: spring({ stiffness: 520, damping: 20, mass: 0.65 }),
      });
    } else if (isEngaged) {
      haloAnimRef.current = animate(halo, {
        scale: 1.04,
        opacity: 0.94,
        ease: spring({ stiffness: 420, damping: 22, mass: 0.72 }),
      });
    } else {
      haloAnimRef.current = animate(halo, {
        scale: 0.52,
        opacity: 0,
        duration: 210,
        ease: "outCubic",
      });
      resetMagneticGlyph();
    }

    return () => {
      cancelHaloAnim();
    };
  }, [disabled, isEngaged, pressed, cancelHaloAnim, resetMagneticGlyph]);

  // Spring bounce + micro-rotation on hover/focus engage & settle
  useEffect(() => {
    const glyph = glyphRef.current;
    if (!glyph) return;

    if (!hasMountedEngageRef.current) {
      hasMountedEngageRef.current = true;
      glyph.style.transform = "";
      return;
    }

    if (pressed) return;

    cancelGlyphBounceAnim();

    if (prefersReducedMotion()) {
      glyph.style.transform = "";
      return;
    }

    if (isEngaged) {
      glyphBounceAnimRef.current = animate(glyph, {
        scale: [1, 1.15, 1.07],
        rotate: [0, -9, -5],
        ease: spring({ stiffness: 480, damping: 15, mass: 0.66 }),
      });
    } else {
      glyphBounceAnimRef.current = animate(glyph, {
        scale: 1,
        rotate: 0,
        ease: spring({ stiffness: 460, damping: 20, mass: 0.7 }),
      });
    }

    return () => {
      cancelGlyphBounceAnim();
    };
  }, [isEngaged, pressed, cancelGlyphBounceAnim]);

  useEffect(() => {
    return () => {
      cancelHaloAnim();
      cancelMagnetAnim();
      cancelGlyphBounceAnim();
      cancelPressAnim();
    };
  }, [cancelHaloAnim, cancelMagnetAnim, cancelGlyphBounceAnim, cancelPressAnim]);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled && !prefersReducedMotion() && glyphRef.current) {
      const dir = spinDirRef.current;
      spinDirRef.current = -dir;
      cancelGlyphBounceAnim();
      glyphBounceAnimRef.current = animate(glyphRef.current, {
        scale: [0.88, 1.2, isEngaged ? 1.07 : 1],
        rotate: [-10 * dir, 10 * dir, isEngaged ? -5 * dir : 0],
        ease: spring({ stiffness: 510, damping: 14, mass: 0.64 }),
      });
    }
    onClick?.(e);
  };

  const handlePointerEnter = (e: PointerEvent<HTMLButtonElement>) => {
    setHovered(true);
    onPointerEnter?.(e);
  };

  const handlePointerMove = (e: PointerEvent<HTMLButtonElement>) => {
    if (!disabled && !prefersReducedMotion()) {
      const host = hostRef.current;
      const magnet = magnetRef.current;
      if (host && magnet) {
        const rect = host.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = clamp((e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2), -1, 1);
          const ny = clamp((e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2), -1, 1);
          const maxShift = 2;
          cancelMagnetAnim();
          magnetAnimRef.current = animate(magnet, {
            translateX: nx * maxShift,
            translateY: ny * maxShift,
            duration: 140,
            ease: "outQuad",
          });
        }
      }
    }
    onPointerMove?.(e);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
    setHovered(false);
    resetMagneticGlyph();
    if (pressed) {
      setPressed(false);
      animatePressUp(false, true);
    }
    onPointerLeave?.(e);
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!disabled && e.button === 0) {
      setPressed(true);
      animatePressDown();
    }
    onPointerDown?.(e);
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (pressed) {
      setPressed(false);
      animatePressUp(isEngaged, false);
    }
    onPointerUp?.(e);
  };

  const handlePointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
    if (pressed) {
      setPressed(false);
      animatePressUp(false, true);
    }
    resetMagneticGlyph();
    onPointerCancel?.(e);
  };

  const handleFocus = (e: FocusEvent<HTMLButtonElement>) => {
    try {
      if (e.currentTarget.matches(":focus-visible")) {
        setFocused(true);
      }
    } catch {
      setFocused(true);
    }
    onFocus?.(e);
  };

  const handleBlur = (e: FocusEvent<HTMLButtonElement>) => {
    setFocused(false);
    resetMagneticGlyph();
    if (pressed) {
      setPressed(false);
      animatePressUp(false, true);
    }
    onBlur?.(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!disabled && (e.key === " " || e.key === "Enter") && !e.repeat) {
      setPressed(true);
      animatePressDown();
    }
    onKeyDown?.(e);
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (pressed && (e.key === " " || e.key === "Enter")) {
      setPressed(false);
      animatePressUp(isEngaged, false);
    }
    onKeyUp?.(e);
  };

  const state = disabled ? "disabled" : pressed ? "pressed" : isEngaged ? "hover" : "idle";

  return (
    <button
      ref={setMergedRef}
      type={type}
      disabled={disabled}
      aria-label={ariaLabel}
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      data-state={state}
      className={cn("thesa-action-icon", className)}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      {...rest}
    >
      {effect ? (
        <span className="thesa-action-icon__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span ref={haloRef} className="thesa-action-icon__halo" aria-hidden="true" />

      <span ref={magnetRef} className="thesa-action-icon__magnet" aria-hidden="true">
        <span ref={glyphRef} className="thesa-action-icon__glyph">
          {children}
        </span>
      </span>
    </button>
  );
}

export default ActionIcon;
