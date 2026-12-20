"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type MouseEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type LikeBurstIcon = "heart" | "star";

export interface LikeBurstProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  liked?: boolean;
  defaultLiked?: boolean;
  onLikedChange?: (liked: boolean) => void;
  count?: number;
  icon?: LikeBurstIcon;
  label?: string;
  disabled?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const BURST_PARTICLES: ReadonlyArray<{
  id: string;
  kind: "star" | "dot";
  dx: number;
  dy: number;
  size: number;
  rotate: number;
  delay: number;
  tone: "primary" | "alt";
}> = [
  { id: "p0", kind: "star", dx: 0, dy: -19, size: 8, rotate: 90, delay: 10, tone: "primary" },
  { id: "p1", kind: "dot", dx: 17, dy: -10, size: 5, rotate: 45, delay: 28, tone: "alt" },
  { id: "p2", kind: "star", dx: 17, dy: 10, size: 7, rotate: -110, delay: 42, tone: "primary" },
  { id: "p3", kind: "dot", dx: 0, dy: 19, size: 5, rotate: 135, delay: 54, tone: "alt" },
  { id: "p4", kind: "star", dx: -17, dy: 10, size: 8, rotate: 120, delay: 34, tone: "primary" },
  { id: "p5", kind: "dot", dx: -17, dy: -10, size: 5, rotate: -60, delay: 18, tone: "alt" },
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

export function LikeBurst({
  liked: controlledLiked,
  defaultLiked = false,
  onLikedChange,
  count,
  icon = "heart",
  label,
  disabled = false,
  effect,
  className,
  type = "button",
  "aria-label": ariaLabelProp,
  onClick,
  onPointerEnter,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onPointerCancel,
  ref,
  ...rest
}: LikeBurstProps) {
  const isControlled = controlledLiked !== undefined;
  const initialDefaultRef = useRef(defaultLiked);
  const [uncontrolledLiked, setUncontrolledLiked] = useState(defaultLiked);
  const isLiked = isControlled ? controlledLiked : uncontrolledLiked;

  const displayCount =
    count !== undefined
      ? isControlled
        ? count
        : count + (isLiked ? 1 : 0) - (initialDefaultRef.current ? 1 : 0)
      : undefined;

  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [rollState, setRollState] = useState<{
    prev: number | undefined;
    curr: number | undefined;
    dir: 1 | -1;
    seq: number;
  }>({
    prev: displayCount,
    curr: displayCount,
    dir: 1,
    seq: 0,
  });

  const hostRef = useRef<HTMLButtonElement | null>(null);
  const iconWrapRef = useRef<HTMLSpanElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const particlesRef = useRef<HTMLSpanElement | null>(null);
  const outgoingCountRef = useRef<HTMLSpanElement | null>(null);
  const incomingCountRef = useRef<HTMLSpanElement | null>(null);

  const pressAnimRef = useRef<JSAnimation | null>(null);
  const hoverAnimRef = useRef<JSAnimation | null>(null);
  const burstAnimsRef = useRef<JSAnimation[]>([]);
  const rollAnimsRef = useRef<JSAnimation[]>([]);
  const prevLikedRef = useRef(isLiked);
  const prevCountRef = useRef<number | undefined>(displayCount);

  const setMergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelBurstAnims = useCallback(() => {
    for (const anim of burstAnimsRef.current) {
      anim.cancel();
    }
    burstAnimsRef.current = [];
  }, []);

  const cancelRollAnims = useCallback(() => {
    for (const anim of rollAnimsRef.current) {
      anim.cancel();
    }
    rollAnimsRef.current = [];
  }, []);

  // Track count changes for vertical odometer roll
  useEffect(() => {
    const prev = prevCountRef.current;
    if (prev !== displayCount) {
      prevCountRef.current = displayCount;
      const dir: 1 | -1 =
        prev !== undefined && displayCount !== undefined && displayCount < prev ? -1 : 1;
      setRollState((s) => ({
        prev,
        curr: displayCount,
        dir,
        seq: s.seq + 1,
      }));
    }
  }, [displayCount]);

  // Animate odometer count roll when seq increments
  useEffect(() => {
    const outEl = outgoingCountRef.current;
    const inEl = incomingCountRef.current;
    if (!inEl) return;

    cancelRollAnims();

    if (rollState.seq === 0 || prefersReducedMotion()) {
      if (outEl) {
        outEl.style.opacity = "0";
        outEl.style.transform = "translateY(-115%)";
      }
      inEl.style.opacity = "1";
      inEl.style.transform = "";
      return;
    }

    const enterFrom = rollState.dir > 0 ? "115%" : "-115%";
    const exitTo = rollState.dir > 0 ? "-115%" : "115%";

    if (outEl) {
      rollAnimsRef.current.push(
        animate(outEl, {
          translateY: ["0%", exitTo],
          opacity: [1, 0],
          duration: 240,
          ease: "outExpo",
        }),
      );
    }

    rollAnimsRef.current.push(
      animate(inEl, {
        translateY: [enterFrom, "0%"],
        opacity: [0, 1],
        duration: 280,
        ease: "outExpo",
        onComplete: () => {
          inEl.style.transform = "";
        },
      }),
    );

    return () => {
      cancelRollAnims();
    };
  }, [rollState, cancelRollAnims]);

  // Animate hover micro-lift on icon
  useEffect(() => {
    const iconEl = iconWrapRef.current;
    if (!iconEl || disabled || prefersReducedMotion()) return;
    hoverAnimRef.current?.cancel();
    if (hovered) {
      hoverAnimRef.current = animate(iconEl, {
        translateY: -1.5,
        duration: 180,
        ease: "outCubic",
      });
    } else {
      hoverAnimRef.current = animate(iconEl, {
        translateY: 0,
        duration: 180,
        ease: "outCubic",
        onComplete: () => {
          iconEl.style.transform = "";
        },
      });
    }
  }, [hovered, disabled]);

  // Trigger squash-pop + 6-particle starlight & ring burst on liked=true
  useEffect(() => {
    const prev = prevLikedRef.current;
    prevLikedRef.current = isLiked;
    if (prev === isLiked) return;

    const iconEl = iconWrapRef.current;
    const ringEl = ringRef.current;
    const particlesWrap = particlesRef.current;
    if (!iconEl) return;

    cancelBurstAnims();

    if (prefersReducedMotion()) {
      iconEl.style.transform = "";
      if (ringEl) ringEl.style.opacity = "0";
      return;
    }

    if (isLiked) {
      burstAnimsRef.current.push(
        animate(iconEl, {
          scale: [0.78, 1.32, 1],
          ease: spring({ stiffness: 520, damping: 18, mass: 0.66 }),
          onComplete: () => {
            iconEl.style.transform = "";
          },
        }),
      );

      if (ringEl) {
        burstAnimsRef.current.push(
          animate(ringEl, {
            scale: [0.45, 2.05],
            opacity: [0.85, 0],
            duration: 460,
            ease: "outExpo",
            onComplete: () => {
              ringEl.style.transform = "";
            },
          }),
        );
      }

      if (particlesWrap) {
        const nodes = particlesWrap.querySelectorAll<HTMLElement>(".thesa-like-burst__particle");
        nodes.forEach((node, idx) => {
          const spec = BURST_PARTICLES[idx];
          if (!spec) return;
          burstAnimsRef.current.push(
            animate(node, {
              translateX: [0, spec.dx],
              translateY: [0, spec.dy],
              scale: [0.35, 1.25, 0],
              rotate: [0, spec.rotate],
              opacity: [0, 1, 1, 0],
              duration: 520,
              delay: spec.delay,
              ease: "out(3)",
            }),
          );
        });
      }
    } else {
      burstAnimsRef.current.push(
        animate(iconEl, {
          scale: [0.88, 1],
          duration: 180,
          ease: "outCubic",
          onComplete: () => {
            iconEl.style.transform = "";
          },
        }),
      );
    }
  }, [isLiked, cancelBurstAnims]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      pressAnimRef.current?.cancel();
      hoverAnimRef.current?.cancel();
      cancelBurstAnims();
      cancelRollAnims();
    };
  }, [cancelBurstAnims, cancelRollAnims]);

  const animatePress = useCallback(
    (down: boolean) => {
      const host = hostRef.current;
      if (!host || prefersReducedMotion()) return;
      if (down && disabled) return;
      pressAnimRef.current?.cancel();
      if (down) {
        pressAnimRef.current = animate(host, {
          scale: 0.96,
          duration: 75,
          ease: "outQuad",
        });
      } else {
        pressAnimRef.current = animate(host, {
          scale: 1,
          ease: spring({ stiffness: 520, damping: 24, mass: 0.72 }),
          onComplete: () => {
            host.style.transform = "";
          },
        });
      }
    },
    [disabled],
  );

  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (event.defaultPrevented || disabled) return;
    const next = !isLiked;
    if (!isControlled) {
      setUncontrolledLiked(next);
    }
    onLikedChange?.(next);
  };

  const handlePointerEnter = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerEnter?.(event);
    if (!disabled) setHovered(true);
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(event);
    setHovered(false);
    if (pressed) {
      setPressed(false);
      animatePress(false);
    }
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(event);
    if (disabled || event.button !== 0) return;
    setPressed(true);
    animatePress(true);
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerUp?.(event);
    if (pressed) {
      setPressed(false);
      animatePress(false);
    }
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerCancel?.(event);
    if (pressed) {
      setPressed(false);
      animatePress(false);
    }
  };

  const resolvedAriaLabel =
    ariaLabelProp ?? (label ? undefined : icon === "star" ? "Star item" : "Like item");

  return (
    <button
      ref={setMergedRef}
      type={type}
      disabled={disabled}
      aria-pressed={isLiked}
      aria-label={resolvedAriaLabel}
      className={cn("thesa-like-burst", className)}
      data-liked={isLiked ? "true" : "false"}
      data-icon={icon}
      data-state={disabled ? "disabled" : isLiked ? "liked" : "idle"}
      data-pressed={pressed ? "true" : "false"}
      onClick={handleClick}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerCancel}
      {...rest}
    >
      {effect ? (
        <span className="thesa-like-burst__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-like-burst__bloom" aria-hidden="true" />

      <span className="thesa-like-burst__content">
        <span className="thesa-like-burst__icon-stage" aria-hidden="true">
          <span ref={ringRef} className="thesa-like-burst__ring" />
          <span ref={particlesRef} className="thesa-like-burst__particles">
            {BURST_PARTICLES.map((p) =>
              p.kind === "star" ? (
                <svg
                  key={p.id}
                  className={cn(
                    "thesa-like-burst__particle",
                    p.tone === "alt" && "thesa-like-burst__particle--alt",
                  )}
                  width={p.size}
                  height={p.size}
                  viewBox="0 0 12 12"
                  fill="currentColor"
                >
                  <path d="M6 0.6L7.35 4.65L11.4 6L7.35 7.35L6 11.4L4.65 7.35L0.6 6L4.65 4.65L6 0.6Z" />
                </svg>
              ) : (
                <span
                  key={p.id}
                  className={cn(
                    "thesa-like-burst__particle",
                    "thesa-like-burst__particle--dot",
                    p.tone === "alt" && "thesa-like-burst__particle--alt",
                  )}
                  style={{ width: `${p.size}px`, height: `${p.size}px` }}
                />
              ),
            )}
          </span>

          <span ref={iconWrapRef} className="thesa-like-burst__icon-wrap">
            {icon === "star" ? (
              <svg
                className="thesa-like-burst__svg"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M8 1.9L9.85 5.65L14 6.25L11 9.18L11.71 13.32L8 11.37L4.29 13.32L5 9.18L2 6.25L6.15 5.65L8 1.9Z"
                  fill={isLiked ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg
                className="thesa-like-burst__svg"
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="none"
              >
                <path
                  d="M8 13.45C7.72 13.45 7.45 13.34 7.25 13.15L2.76 8.87C1.54 7.66 1.54 5.71 2.76 4.5C3.94 3.33 5.84 3.3 7.05 4.44L8 5.34L8.95 4.44C10.16 3.3 12.06 3.33 13.24 4.5C14.46 5.71 14.46 7.66 13.24 8.87L8.75 13.15C8.55 13.34 8.28 13.45 8 13.45Z"
                  fill={isLiked ? "currentColor" : "none"}
                  stroke="currentColor"
                  strokeWidth="1.45"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </span>
        </span>

        {label ? <span className="thesa-like-burst__label">{label}</span> : null}

        {displayCount !== undefined ? (
          <span className="thesa-like-burst__odometer" aria-live="polite">
            <span className="thesa-like-burst__odometer-sizer" aria-hidden="true">
              {String(Math.max(displayCount, rollState.prev ?? displayCount))}
            </span>
            <span
              ref={outgoingCountRef}
              className="thesa-like-burst__odometer-slot thesa-like-burst__odometer-slot--out"
              aria-hidden="true"
            >
              {rollState.prev ?? displayCount}
            </span>
            <span
              ref={incomingCountRef}
              className="thesa-like-burst__odometer-slot"
            >
              {displayCount}
            </span>
          </span>
        ) : null}
      </span>
    </button>
  );
}

export default LikeBurst;
