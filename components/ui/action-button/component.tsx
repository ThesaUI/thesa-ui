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
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type ActionButtonVariant = "primary" | "secondary" | "ghost" | "destructive";
export type ActionButtonSize = "sm" | "md" | "lg";
export type ActionButtonShape = "pill" | "rounded";

export interface ActionButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  ref?: Ref<HTMLButtonElement>;
  variant?: ActionButtonVariant;
  size?: ActionButtonSize;
  shape?: ActionButtonShape;
  loading?: boolean;
  leadingIcon?: ReactNode;
  trailingIcon?: ReactNode;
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

export function ActionButton({
  ref,
  variant = "primary",
  size = "md",
  shape = "pill",
  loading = false,
  disabled = false,
  leadingIcon,
  trailingIcon,
  effect,
  className,
  children,
  type = "button",
  onClick,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  onFocus,
  onBlur,
  onKeyDown,
  onKeyUp,
  ...rest
}: ActionButtonProps) {
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const contentRef = useRef<HTMLSpanElement | null>(null);
  const primaryLabelRef = useRef<HTMLSpanElement | null>(null);
  const cloneLabelRef = useRef<HTMLSpanElement | null>(null);
  const trailingIconRef = useRef<HTMLSpanElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const rippleRef = useRef<HTMLSpanElement | null>(null);
  const loadingGlowRef = useRef<HTMLSpanElement | null>(null);
  const loaderRef = useRef<HTMLSpanElement | null>(null);
  const spinnerGroupRef = useRef<SVGGElement | null>(null);
  const spinnerArcRef = useRef<SVGCircleElement | null>(null);

  const pressAnimRef = useRef<JSAnimation | null>(null);
  const slotAnimsRef = useRef<JSAnimation[]>([]);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const rippleAnimRef = useRef<JSAnimation | null>(null);
  const morphAnimsRef = useRef<JSAnimation[]>([]);
  const spinAnimRef = useRef<JSAnimation | null>(null);
  const arcAnimRef = useRef<JSAnimation | null>(null);
  const glowAnimRef = useRef<JSAnimation | null>(null);
  const hasMountedLoadRef = useRef(false);
  const hasMountedEngageRef = useRef(false);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);

  const isDisabled = disabled || loading;
  const isEngaged = !isDisabled && (hovered || focused);

  const setMergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelSlotAnims = useCallback(() => {
    for (const anim of slotAnimsRef.current) {
      anim.cancel();
    }
    slotAnimsRef.current = [];
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = null;
  }, []);

  const cancelPressAnim = useCallback(() => {
    if (pressAnimRef.current) {
      pressAnimRef.current.cancel();
      pressAnimRef.current = null;
    }
  }, []);

  const cancelRippleAnim = useCallback(() => {
    if (rippleAnimRef.current) {
      rippleAnimRef.current.cancel();
      rippleAnimRef.current = null;
    }
  }, []);

  const cancelMorphAnims = useCallback(() => {
    for (const anim of morphAnimsRef.current) {
      anim.cancel();
    }
    morphAnimsRef.current = [];
  }, []);

  const animatePressDown = useCallback(() => {
    const el = hostRef.current;
    if (!el || isDisabled || prefersReducedMotion()) return;
    cancelPressAnim();
    pressAnimRef.current = animate(el, {
      scale: 0.97,
      ease: spring({ stiffness: 680, damping: 28, mass: 0.65 }),
    });
  }, [cancelPressAnim, isDisabled]);

  const animatePressUp = useCallback(() => {
    const el = hostRef.current;
    if (!el || prefersReducedMotion()) return;
    cancelPressAnim();
    pressAnimRef.current = animate(el, {
      scale: 1,
      ease: spring({ stiffness: 540, damping: 22, mass: 0.76 }),
    });
  }, [cancelPressAnim]);

  const triggerRipple = useCallback(
    (clientX: number, clientY: number) => {
      const host = hostRef.current;
      const ripple = rippleRef.current;
      if (!host || !ripple || isDisabled || prefersReducedMotion()) return;

      const rect = host.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;

      const isKeyboardOrigin = clientX === 0 && clientY === 0;
      const insideRect =
        !isKeyboardOrigin &&
        clientX >= rect.left &&
        clientX <= rect.right &&
        clientY >= rect.top &&
        clientY <= rect.bottom;

      const originX = insideRect ? clientX - rect.left : rect.width / 2;
      const originY = insideRect ? clientY - rect.top : rect.height / 2;

      const maxDx = Math.max(originX, rect.width - originX);
      const maxDy = Math.max(originY, rect.height - originY);
      const targetScale = Math.max(2.6, (Math.hypot(maxDx, maxDy) * 2.1) / 20);

      cancelRippleAnim();
      ripple.style.left = `${originX}px`;
      ripple.style.top = `${originY}px`;

      rippleAnimRef.current = animate(ripple, {
        scale: [0.3, targetScale],
        opacity: [0.88, 0],
        duration: 480,
        ease: "out(3)",
      });
    },
    [cancelRippleAnim, isDisabled],
  );

  useEffect(() => {
    const primary = primaryLabelRef.current;
    const clone = cloneLabelRef.current;
    const trailing = trailingIconRef.current;
    const sheen = sheenRef.current;
    if (!primary || !clone) return;

    if (!hasMountedEngageRef.current) {
      hasMountedEngageRef.current = true;
      primary.style.transform = "";
      primary.style.opacity = "1";
      clone.style.transform = "translateY(115%)";
      clone.style.opacity = "0";
      if (sheen) {
        sheen.style.opacity = "0";
        sheen.style.transform = "translate3d(-140%, 0, 0)";
      }
      return;
    }

    cancelSlotAnims();

    if (prefersReducedMotion()) {
      primary.style.transform = "";
      primary.style.opacity = "1";
      clone.style.transform = "translateY(115%)";
      clone.style.opacity = "0";
      if (trailing) {
        trailing.style.transform = isEngaged ? "translateX(2px)" : "translateX(0px)";
      }
      if (sheen) {
        sheen.style.opacity = "0";
      }
      return;
    }

    if (isEngaged) {
      slotAnimsRef.current.push(
        animate(primary, {
          translateY: ["0%", "-115%"],
          opacity: [1, 0],
          duration: 280,
          ease: "outExpo",
        }),
        animate(clone, {
          translateY: ["115%", "0%"],
          opacity: [0, 1],
          duration: 320,
          ease: "outExpo",
        }),
      );
      if (trailing) {
        slotAnimsRef.current.push(
          animate(trailing, {
            translateX: 2,
            ease: spring({ stiffness: 460, damping: 24, mass: 0.72 }),
          }),
        );
      }
      if (sheen) {
        sheenAnimRef.current = animate(sheen, {
          translateX: ["-140%", "290%"],
          opacity: [0, 0.95, 0],
          duration: 620,
          ease: "out(2)",
        });
      }
    } else {
      slotAnimsRef.current.push(
        animate(clone, {
          translateY: "115%",
          opacity: 0,
          duration: 230,
          ease: "outCubic",
        }),
        animate(primary, {
          translateY: "0%",
          opacity: 1,
          duration: 280,
          ease: "outExpo",
        }),
      );
      if (trailing) {
        slotAnimsRef.current.push(
          animate(trailing, {
            translateX: 0,
            ease: spring({ stiffness: 460, damping: 26, mass: 0.72 }),
          }),
        );
      }
      if (sheen) {
        sheen.style.opacity = "0";
        sheen.style.transform = "translate3d(-140%, 0, 0)";
      }
    }

    return () => {
      cancelSlotAnims();
    };
  }, [isEngaged, cancelSlotAnims]);

  useEffect(() => {
    const content = contentRef.current;
    const loader = loaderRef.current;
    if (!content) return;

    if (!hasMountedLoadRef.current) {
      hasMountedLoadRef.current = true;
      content.style.opacity = loading ? "0" : "1";
      content.style.transform = loading ? "scale(0.86)" : "";
      if (loader) {
        loader.style.opacity = loading ? "1" : "0";
        loader.style.transform = loading ? "scale(1)" : "scale(0.68)";
      }
      return;
    }

    cancelMorphAnims();

    if (prefersReducedMotion()) {
      content.style.opacity = loading ? "0" : "1";
      content.style.transform = loading ? "scale(0.86)" : "";
      if (loader) {
        loader.style.opacity = loading ? "1" : "0";
        loader.style.transform = loading ? "scale(1)" : "scale(0.68)";
      }
      return;
    }

    if (loading) {
      morphAnimsRef.current.push(
        animate(content, {
          scale: 0.86,
          opacity: 0,
          duration: 180,
          ease: "outCubic",
        }),
      );
      if (loader) {
        morphAnimsRef.current.push(
          animate(loader, {
            scale: [0.68, 1],
            opacity: [0, 1],
            ease: spring({ stiffness: 460, damping: 24, mass: 0.78 }),
          }),
        );
      }
    } else {
      morphAnimsRef.current.push(
        animate(content, {
          scale: [0.88, 1],
          opacity: [0, 1],
          ease: spring({ stiffness: 480, damping: 26, mass: 0.8 }),
        }),
      );
    }

    return () => {
      cancelMorphAnims();
    };
  }, [loading, cancelMorphAnims]);

  useEffect(() => {
    const group = spinnerGroupRef.current;
    const arc = spinnerArcRef.current;
    const glow = loadingGlowRef.current;
    const host = hostRef.current;

    if (!loading) {
      if (glow) {
        glow.style.opacity = "0";
        glow.style.transform = "scale(0.98)";
      }
      return;
    }

    if (prefersReducedMotion()) {
      if (glow) {
        glow.style.opacity = "0.48";
        glow.style.transform = "scale(1)";
      }
      return;
    }

    if (!group || !arc) {
      return;
    }

    const spinAnim = animate(group, {
      rotate: [0, 360],
      duration: 860,
      ease: "linear",
      loop: true,
    });
    const arcDrawable = createDrawable(arc);
    const arcAnim = animate(arcDrawable, {
      draw: ["0 0.22", "0.18 0.84", "0.84 1"],
      duration: 1160,
      ease: "inOutCubic",
      loop: true,
    });
    const glowAnim = glow
      ? animate(glow, {
          scale: [0.985, 1.035, 0.985],
          opacity: [0.32, 0.88, 0.32],
          duration: 1550,
          ease: "inOut(2)",
          loop: true,
        })
      : null;

    spinAnimRef.current = spinAnim;
    arcAnimRef.current = arcAnim;
    glowAnimRef.current = glowAnim;

    let inView = true;

    const syncPlayback = () => {
      const shouldPause = document.hidden || !inView;
      if (shouldPause) {
        spinAnim.pause();
        arcAnim.pause();
        glowAnim?.pause();
      } else {
        spinAnim.play();
        arcAnim.play();
        glowAnim?.play();
      }
    };

    const handleVisibility = () => syncPlayback();
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined" && host) {
      observer = new IntersectionObserver(
        (entries) => {
          const entry = entries[0];
          if (entry) {
            inView = entry.isIntersecting;
            syncPlayback();
          }
        },
        { threshold: 0 },
      );
      observer.observe(host);
    }

    syncPlayback();

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
      spinAnim.cancel();
      arcAnim.cancel();
      glowAnim?.cancel();
      spinAnimRef.current = null;
      arcAnimRef.current = null;
      glowAnimRef.current = null;
      if (glow) {
        glow.style.opacity = "0";
        glow.style.transform = "scale(0.98)";
      }
    };
  }, [loading]);

  useEffect(() => {
    return () => {
      cancelSlotAnims();
      cancelPressAnim();
      cancelRippleAnim();
      cancelMorphAnims();
      spinAnimRef.current?.cancel();
      arcAnimRef.current?.cancel();
      glowAnimRef.current?.cancel();
    };
  }, [cancelSlotAnims, cancelPressAnim, cancelRippleAnim, cancelMorphAnims]);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    triggerRipple(e.clientX, e.clientY);
    onClick?.(e);
  };

  const handlePointerEnter = (e: PointerEvent<HTMLButtonElement>) => {
    setHovered(true);
    onPointerEnter?.(e);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
    setHovered(false);
    if (pressed) {
      setPressed(false);
      animatePressUp();
    }
    onPointerLeave?.(e);
  };

  const handlePointerDown = (e: PointerEvent<HTMLButtonElement>) => {
    if (!isDisabled && e.button === 0) {
      setPressed(true);
      animatePressDown();
    }
    onPointerDown?.(e);
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (pressed) {
      setPressed(false);
      animatePressUp();
    }
    onPointerUp?.(e);
  };

  const handlePointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
    if (pressed) {
      setPressed(false);
      animatePressUp();
    }
    onPointerCancel?.(e);
  };

  const handleFocus = (e: FocusEvent<HTMLButtonElement>) => {
    setFocused(true);
    onFocus?.(e);
  };

  const handleBlur = (e: FocusEvent<HTMLButtonElement>) => {
    setFocused(false);
    if (pressed) {
      setPressed(false);
      animatePressUp();
    }
    onBlur?.(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!isDisabled && (e.key === " " || e.key === "Enter") && !e.repeat) {
      setPressed(true);
      animatePressDown();
    }
    onKeyDown?.(e);
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (pressed && (e.key === " " || e.key === "Enter")) {
      setPressed(false);
      animatePressUp();
    }
    onKeyUp?.(e);
  };

  const state = loading
    ? "loading"
    : disabled
      ? "disabled"
      : pressed
        ? "pressed"
        : isEngaged
          ? "hover"
          : "idle";

  return (
    <button
      ref={setMergedRef}
      type={type}
      disabled={isDisabled}
      aria-busy={loading || undefined}
      data-variant={variant}
      data-size={size}
      data-shape={shape}
      data-state={state}
      data-loading={loading ? "true" : "false"}
      className={cn("thesa-action-button", className)}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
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
      <span
        ref={loadingGlowRef}
        className="thesa-action-button__glow"
        aria-hidden="true"
      />

      {effect ? (
        <span className="thesa-action-button__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-action-button__chrome" aria-hidden="true">
        <span ref={sheenRef} className="thesa-action-button__sheen" />
        <span ref={rippleRef} className="thesa-action-button__ripple" />
      </span>

      <span
        ref={contentRef}
        className="thesa-action-button__content"
        data-hidden={loading ? "true" : "false"}
      >
        {leadingIcon ? (
          <span className="thesa-action-button__icon" aria-hidden="true">
            {leadingIcon}
          </span>
        ) : null}

        <span className="thesa-action-button__slot">
          <span
            ref={primaryLabelRef}
            className="thesa-action-button__label thesa-action-button__label--primary"
          >
            {children}
          </span>
          <span
            ref={cloneLabelRef}
            className="thesa-action-button__label thesa-action-button__label--clone"
            aria-hidden="true"
          >
            {children}
          </span>
        </span>

        {trailingIcon ? (
          <span
            ref={trailingIconRef}
            className="thesa-action-button__icon thesa-action-button__icon--trailing"
            aria-hidden="true"
          >
            {trailingIcon}
          </span>
        ) : null}
      </span>

      {loading ? (
        <span ref={loaderRef} className="thesa-action-button__loader" aria-hidden="true">
          <svg
            className="thesa-action-button__spinner"
            width="16"
            height="16"
            viewBox="0 0 18 18"
            fill="none"
            focusable="false"
          >
            <circle
              className="thesa-action-button__spinner-track"
              cx="9"
              cy="9"
              r="6.25"
              strokeWidth="1.6"
            />
            <g ref={spinnerGroupRef} className="thesa-action-button__spinner-rotor">
              <circle
                ref={spinnerArcRef}
                className="thesa-action-button__spinner-arc"
                cx="9"
                cy="9"
                r="6.25"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </span>
      ) : null}
    </button>
  );
}

export default ActionButton;
