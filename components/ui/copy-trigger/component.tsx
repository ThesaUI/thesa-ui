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
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type CopyTriggerVariant = "outline" | "surface" | "ghost";
export type CopyTriggerSize = "sm" | "md";

export interface CopyTriggerProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "color"> {
  ref?: Ref<HTMLButtonElement>;
  value: string;
  timeout?: number;
  onCopied?: () => void;
  copied?: boolean;
  label?: string;
  copiedLabel?: string;
  variant?: CopyTriggerVariant;
  size?: CopyTriggerSize;
  effect?: ReactNode;
}

const STAR_BURST_VECTORS: ReadonlyArray<{
  id: string;
  dx: number;
  dy: number;
  size: number;
  rotate: number;
  delay: number;
}> = [
  { id: "nw", dx: -14, dy: -13, size: 8, rotate: -135, delay: 30 },
  { id: "ne", dx: 14, dy: -12, size: 6, rotate: 125, delay: 55 },
  { id: "se", dx: 15, dy: 11, size: 8, rotate: -120, delay: 75 },
  { id: "sw", dx: -13, dy: 11, size: 6, rotate: 140, delay: 95 },
];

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

export function CopyTrigger({
  ref,
  value,
  timeout = 1800,
  onCopied,
  copied: controlledCopied,
  label,
  copiedLabel = "Copied",
  variant = "outline",
  size = "md",
  disabled = false,
  effect,
  className,
  children,
  type = "button",
  "aria-label": ariaLabelProp,
  onClick,
  onPointerEnter,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  ...rest
}: CopyTriggerProps) {
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const sheetsGroupRef = useRef<SVGGElement | null>(null);
  const checkGroupRef = useRef<SVGGElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const sparksWrapRef = useRef<HTMLSpanElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const idleLabelRef = useRef<HTMLSpanElement | null>(null);
  const copiedLabelRef = useRef<HTMLSpanElement | null>(null);

  const hostAnimRef = useRef<JSAnimation | null>(null);
  const visualAnimsRef = useRef<JSAnimation[]>([]);
  const timerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);
  const hoveredRef = useRef(false);

  const [internalCopied, setInternalCopied] = useState(false);
  const [depressed, setDepressed] = useState(false);

  const isCopied = controlledCopied !== undefined ? controlledCopied : internalCopied;

  const setMergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelVisualAnims = useCallback(() => {
    for (const anim of visualAnimsRef.current) {
      anim.cancel();
    }
    visualAnimsRef.current = [];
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

  const animatePressDown = useCallback(() => {
    const el = hostRef.current;
    if (!el || disabled || prefersReducedMotion()) return;
    hostAnimRef.current?.cancel();
    hostAnimRef.current = animate(el, {
      scale: 0.96,
      translateY: 1,
      duration: 75,
      ease: "outQuad",
    });
  }, [disabled]);

  const animatePressUp = useCallback(() => {
    const el = hostRef.current;
    if (!el || prefersReducedMotion()) return;
    hostAnimRef.current?.cancel();
    hostAnimRef.current = animate(el, {
      scale: 1,
      translateY: hoveredRef.current ? -1 : 0,
      ease: spring({ stiffness: 540, damping: 24, mass: 0.78 }),
    });
  }, []);

  useEffect(() => {
    const sheets = sheetsGroupRef.current;
    const checkGroup = checkGroupRef.current;
    const check = checkPathRef.current;
    const ring = ringRef.current;
    const sparksWrap = sparksWrapRef.current;
    const badge = badgeRef.current;
    const idleEl = idleLabelRef.current;
    const copiedEl = copiedLabelRef.current;
    if (!sheets || !checkGroup || !check) return;

    const resetSparks = () => {
      if (!sparksWrap) return;
      const sparks = sparksWrap.querySelectorAll<SVGSVGElement>(".thesa-copy-trigger__spark");
      sparks.forEach((sparkEl) => {
        sparkEl.style.opacity = "0";
        sparkEl.style.transform = "translate3d(0px, 0px, 0px) scale(0.35) rotate(0deg)";
      });
    };

    const applyStaticState = (copiedState: boolean) => {
      sheets.style.opacity = copiedState ? "0" : "1";
      sheets.style.transform = copiedState ? "scale(0.6) rotate(-18deg)" : "scale(1) rotate(0deg)";
      checkGroup.style.opacity = copiedState ? "1" : "0";
      checkGroup.style.transform = copiedState ? "scale(1) rotate(0deg)" : "scale(0.65) rotate(14deg)";
      check.style.opacity = copiedState ? "1" : "0";
      if (ring) ring.style.opacity = "0";
      resetSparks();
      if (badge) {
        badge.style.opacity = copiedState ? "1" : "0";
        badge.style.transform = copiedState
          ? "translate3d(0px, 0px, 0px) scale(1)"
          : "translate3d(0px, 8px, 0px) scale(0.88)";
      }
      if (idleEl) {
        idleEl.style.transform = copiedState ? "translateY(-115%)" : "";
        idleEl.style.opacity = copiedState ? "0" : "1";
      }
      if (copiedEl) {
        copiedEl.style.transform = copiedState ? "translateY(0%)" : "translateY(115%)";
        copiedEl.style.opacity = copiedState ? "1" : "0";
      }
    };

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      applyStaticState(isCopied);
      return;
    }

    cancelVisualAnims();

    if (prefersReducedMotion()) {
      applyStaticState(isCopied);
      return;
    }

    const drawable = createDrawable(check);

    if (isCopied) {
      visualAnimsRef.current.push(
        animate(sheets, {
          scale: 0.55,
          rotate: -18,
          opacity: 0,
          duration: 160,
          ease: "inQuad",
        }),
      );

      check.style.opacity = "1";
      visualAnimsRef.current.push(
        animate(checkGroup, {
          scale: [0.62, 1],
          rotate: [14, 0],
          opacity: [0, 1],
          delay: 30,
          ease: spring({ stiffness: 520, damping: 18, mass: 0.68 }),
        }),
        animate(drawable, {
          draw: ["0 0", "0 1"],
          duration: 280,
          delay: 45,
          ease: "outCubic",
        }),
      );

      if (ring) {
        visualAnimsRef.current.push(
          animate(ring, {
            scale: [0.6, 1.56],
            opacity: [0.62, 0],
            duration: 430,
            delay: 30,
            ease: "outExpo",
          }),
        );
      }

      // Mini starlight particle burst (4 tiny crisp 4-point SVG stars radiating out around checkmark)
      if (sparksWrap) {
        const sparks = sparksWrap.querySelectorAll<SVGSVGElement>(".thesa-copy-trigger__spark");
        sparks.forEach((sparkEl, idx) => {
          const vec = STAR_BURST_VECTORS[idx];
          if (!vec) return;
          visualAnimsRef.current.push(
            animate(sparkEl, {
              translateX: [0, vec.dx],
              translateY: [0, vec.dy],
              scale: [0.35, 1.25, 0],
              rotate: [0, vec.rotate],
              opacity: [0, 1, 1, 0],
              duration: 500,
              delay: vec.delay,
              ease: "out(3)",
            }),
          );
        });
      }

      // Floating "Copied" badge pill fades & floats upward right above the button
      if (badge) {
        visualAnimsRef.current.push(
          animate(badge, {
            translateY: [10, 0],
            scale: [0.84, 1.04, 1],
            opacity: [0, 1],
            ease: spring({ stiffness: 460, damping: 20, mass: 0.72 }),
          }),
        );
      }

      if (idleEl && copiedEl) {
        visualAnimsRef.current.push(
          animate(idleEl, {
            translateY: ["0%", "-115%"],
            opacity: [1, 0],
            duration: 220,
            ease: "outCubic",
          }),
          animate(copiedEl, {
            translateY: ["115%", "0%"],
            opacity: [0, 1],
            duration: 280,
            delay: 30,
            ease: "outExpo",
          }),
        );
      }
    } else {
      resetSparks();

      visualAnimsRef.current.push(
        animate(drawable, {
          draw: "0 0",
          duration: 140,
          ease: "inQuad",
          onComplete: () => {
            if (checkPathRef.current) {
              checkPathRef.current.style.opacity = "0";
            }
          },
        }),
        animate(checkGroup, {
          scale: 0.65,
          rotate: 14,
          opacity: 0,
          duration: 150,
          ease: "inQuad",
        }),
        animate(sheets, {
          scale: [0.6, 1],
          rotate: [-16, 0],
          opacity: [0, 1],
          delay: 55,
          ease: spring({ stiffness: 500, damping: 22, mass: 0.72 }),
        }),
      );

      if (badge) {
        visualAnimsRef.current.push(
          animate(badge, {
            translateY: -7,
            scale: 0.94,
            opacity: 0,
            duration: 200,
            ease: "outCubic",
          }),
        );
      }

      if (idleEl && copiedEl) {
        visualAnimsRef.current.push(
          animate(copiedEl, {
            translateY: "115%",
            opacity: 0,
            duration: 200,
            ease: "outCubic",
          }),
          animate(idleEl, {
            translateY: "0%",
            opacity: 1,
            duration: 260,
            delay: 30,
            ease: "outExpo",
          }),
        );
      }
    }
  }, [isCopied, cancelVisualAnims]);

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      hostAnimRef.current?.cancel();
      cancelVisualAnims();
    };
  }, [cancelVisualAnims]);

  const markCopied = useCallback(() => {
    if (controlledCopied === undefined) {
      setInternalCopied(true);
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
      timerRef.current = window.setTimeout(() => {
        setInternalCopied(false);
        timerRef.current = null;
      }, timeout);
    }
    onCopied?.();
  }, [controlledCopied, onCopied, timeout]);

  const handleClick = (e: MouseEvent<HTMLButtonElement>) => {
    if (!disabled) {
      if (
        typeof navigator !== "undefined" &&
        navigator.clipboard &&
        typeof navigator.clipboard.writeText === "function"
      ) {
        navigator.clipboard
          .writeText(value)
          .then(() => {
            markCopied();
          })
          .catch(() => {
            markCopied();
          });
      } else {
        markCopied();
      }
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
      setDepressed(true);
      animatePressDown();
    }
    onPointerDown?.(e);
  };

  const handlePointerUp = (e: PointerEvent<HTMLButtonElement>) => {
    if (depressed) {
      setDepressed(false);
      animatePressUp();
    }
    onPointerUp?.(e);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLButtonElement>) => {
    hoveredRef.current = false;
    if (depressed) {
      setDepressed(false);
      animatePressUp();
    } else {
      animateHoverLift(false);
    }
    onPointerLeave?.(e);
  };

  const handlePointerCancel = (e: PointerEvent<HTMLButtonElement>) => {
    hoveredRef.current = false;
    if (depressed) {
      setDepressed(false);
      animatePressUp();
    } else {
      animateHoverLift(false);
    }
    onPointerCancel?.(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (!disabled && (e.key === " " || e.key === "Enter") && !e.repeat) {
      setDepressed(true);
      animatePressDown();
    }
    onKeyDown?.(e);
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (depressed && (e.key === " " || e.key === "Enter")) {
      setDepressed(false);
      animatePressUp();
    }
    onKeyUp?.(e);
  };

  const hasText = Boolean(children || label);
  const idleContent = children ?? label;
  const computedAriaLabel =
    ariaLabelProp ?? (hasText ? undefined : isCopied ? copiedLabel : "Copy to clipboard");

  return (
    <button
      ref={setMergedRef}
      type={type}
      disabled={disabled}
      aria-label={computedAriaLabel}
      data-state={disabled ? "disabled" : isCopied ? "copied" : "idle"}
      data-copied={isCopied ? "true" : "false"}
      data-variant={variant}
      data-size={size}
      data-icon-only={hasText ? "false" : "true"}
      className={cn("thesa-copy-trigger", className)}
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
      {effect ? (
        <span className="thesa-copy-trigger__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-copy-trigger__badge-anchor" aria-hidden="true">
        <span ref={badgeRef} className="thesa-copy-trigger__badge">
          <span className="thesa-copy-trigger__badge-dot" />
          {copiedLabel}
        </span>
      </span>

      <span className="thesa-copy-trigger__inner">
        <span className="thesa-copy-trigger__icon-wrap" aria-hidden="true">
          <span ref={sparksWrapRef} className="thesa-copy-trigger__sparks">
            {STAR_BURST_VECTORS.map((star) => (
              <svg
                key={star.id}
                className="thesa-copy-trigger__spark"
                viewBox="0 0 12 12"
                width={star.size}
                height={star.size}
                style={{ top: -(star.size / 2), left: -(star.size / 2) }}
                focusable="false"
              >
                <path
                  d="M6 0.6 L7.3 4.7 L11.4 6 L7.3 7.3 L6 11.4 L4.7 7.3 L0.6 6 L4.7 4.7 Z"
                  fill="currentColor"
                />
              </svg>
            ))}
          </span>

          <svg
            className="thesa-copy-trigger__icon"
            width="16"
            height="16"
            viewBox="0 0 18 18"
            fill="none"
            focusable="false"
          >
            <circle
              ref={ringRef}
              className="thesa-copy-trigger__ring"
              cx="9"
              cy="9"
              r="6.25"
              strokeWidth="1.6"
            />
            <g ref={sheetsGroupRef} className="thesa-copy-trigger__sheets">
              <rect
                x="6.4"
                y="6.4"
                width="7.6"
                height="8.6"
                rx="1.8"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11.6 6.4V4.5C11.6 3.7 10.9 3 10.1 3H4.9C4.1 3 3.4 3.7 3.4 4.5V10.5C3.4 11.3 4.1 12 4.9 12H6.4"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
            <g ref={checkGroupRef} className="thesa-copy-trigger__check-group">
              <path
                ref={checkPathRef}
                className="thesa-copy-trigger__check"
                d="M4.5 9.3L7.6 12.3L13.6 5.8"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </span>

        {hasText ? (
          <span className="thesa-copy-trigger__label-slot">
            <span
              ref={idleLabelRef}
              className="thesa-copy-trigger__label thesa-copy-trigger__label--idle"
              aria-hidden={isCopied || undefined}
            >
              {idleContent}
            </span>
            <span
              ref={copiedLabelRef}
              className="thesa-copy-trigger__label thesa-copy-trigger__label--copied"
              aria-hidden={!isCopied || undefined}
            >
              {copiedLabel}
            </span>
          </span>
        ) : null}
      </span>

      <span className="thesa-copy-trigger__sr" role="status" aria-live="polite">
        {isCopied ? copiedLabel : ""}
      </span>
    </button>
  );
}

export default CopyTrigger;
