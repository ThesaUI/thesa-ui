"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type ConfirmHoldVariant = "destructive" | "primary";
export type ConfirmHoldState = "idle" | "holding" | "confirmed";

export interface ConfirmHoldProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "color"> {
  label: string;
  holdingLabel?: string;
  confirmedLabel?: string;
  holdDuration?: number;
  variant?: ConfirmHoldVariant;
  onConfirm?: () => void;
  previewProgress?: number;
  disabled?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

const CONFIRM_STARS: ReadonlyArray<{
  id: string;
  dx: number;
  dy: number;
  size: number;
  rotate: number;
  delay: number;
}> = [
  { id: "nw", dx: -16, dy: -15, size: 9, rotate: -135, delay: 20 },
  { id: "ne", dx: 16, dy: -14, size: 7, rotate: 125, delay: 45 },
  { id: "se", dx: 17, dy: 12, size: 8, rotate: -120, delay: 70 },
  { id: "sw", dx: -15, dy: 13, size: 7, rotate: 140, delay: 90 },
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

export function ConfirmHold({
  label,
  holdingLabel = "Keep holding...",
  confirmedLabel = "Confirmed",
  holdDuration = 1200,
  variant = "destructive",
  onConfirm,
  previewProgress,
  disabled = false,
  effect,
  className,
  type = "button",
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  onBlur,
  ref,
  ...rest
}: ConfirmHoldProps) {
  const isPreview = previewProgress !== undefined;
  const clampedPreview = isPreview ? Math.min(1, Math.max(0, previewProgress)) : 0;

  const [internalState, setInternalState] = useState<ConfirmHoldState>("idle");
  const state: ConfirmHoldState = isPreview
    ? clampedPreview >= 1
      ? "confirmed"
      : clampedPreview > 0
        ? "holding"
        : "idle"
    : internalState;

  const hostRef = useRef<HTMLButtonElement | null>(null);
  const clipRef = useRef<HTMLSpanElement | null>(null);
  const innerRef = useRef<HTMLSpanElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);
  const holdIconRef = useRef<SVGGElement | null>(null);
  const checkGroupRef = useRef<SVGGElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const sparksRef = useRef<HTMLSpanElement | null>(null);

  const progressProxyRef = useRef<{ value: number }>({ value: isPreview ? clampedPreview : 0 });
  const fillAnimRef = useRef<JSAnimation | null>(null);
  const shimmerAnimRef = useRef<JSAnimation | null>(null);
  const hostAnimRef = useRef<JSAnimation | null>(null);
  const burstAnimsRef = useRef<JSAnimation[]>([]);
  const resetTimerRef = useRef<number | null>(null);
  const holdingActiveRef = useRef(false);
  const prevStateRef = useRef<ConfirmHoldState>(state);
  const mountedRef = useRef(false);

  const setMergedRef = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const applyFillProgress = useCallback((p: number) => {
    const safeP = Math.min(1, Math.max(0, p));
    const offsetPct = (safeP - 1) * 100;
    if (clipRef.current) {
      clipRef.current.style.transform = `translate3d(${offsetPct}%, 0, 0)`;
    }
    if (innerRef.current) {
      innerRef.current.style.transform = `translate3d(${-offsetPct}%, 0, 0)`;
    }
  }, []);

  const cancelBurstAnims = useCallback(() => {
    for (const anim of burstAnimsRef.current) {
      anim.cancel();
    }
    burstAnimsRef.current = [];
  }, []);

  const stopShimmer = useCallback(() => {
    shimmerAnimRef.current?.cancel();
    shimmerAnimRef.current = null;
    if (shimmerRef.current) {
      shimmerRef.current.style.opacity = "0";
      shimmerRef.current.style.transform = "translate3d(-120%, 0, 0)";
    }
  }, []);

  const startShimmer = useCallback(() => {
    const shimmer = shimmerRef.current;
    if (!shimmer || prefersReducedMotion()) return;
    shimmerAnimRef.current?.cancel();
    shimmerAnimRef.current = animate(shimmer, {
      translateX: ["-120%", "260%"],
      opacity: [0, 0.88, 0],
      duration: 900,
      loop: true,
      ease: "inOutSine",
    });
  }, []);

  const resetVisualIcons = useCallback((confirmed: boolean) => {
    const holdIcon = holdIconRef.current;
    const checkGroup = checkGroupRef.current;
    const checkPath = checkPathRef.current;
    const ring = ringRef.current;
    const sparksWrap = sparksRef.current;

    if (holdIcon) {
      holdIcon.style.opacity = confirmed ? "0" : "1";
      holdIcon.style.transform = confirmed ? "scale(0.55) rotate(-18deg)" : "";
    }
    if (checkGroup) {
      checkGroup.style.opacity = confirmed ? "1" : "0";
      checkGroup.style.transform = confirmed ? "" : "scale(0.6) rotate(14deg)";
    }
    if (checkPath) {
      checkPath.style.opacity = confirmed ? "1" : "0";
    }
    if (ring) {
      ring.style.opacity = "0";
      ring.style.transform = "";
    }
    if (sparksWrap) {
      const sparks = sparksWrap.querySelectorAll<SVGSVGElement>(".thesa-confirm-hold__spark");
      sparks.forEach((el) => {
        el.style.opacity = "0";
        el.style.transform = "translate3d(0px, 0px, 0px) scale(0.35)";
      });
    }
  }, []);

  const playConfirmCelebration = useCallback(() => {
    const host = hostRef.current;
    const holdIcon = holdIconRef.current;
    const checkGroup = checkGroupRef.current;
    const checkPath = checkPathRef.current;
    const ring = ringRef.current;
    const sparksWrap = sparksRef.current;

    cancelBurstAnims();
    stopShimmer();

    if (prefersReducedMotion()) {
      resetVisualIcons(true);
      if (host) host.style.transform = "";
      return;
    }

    if (host) {
      hostAnimRef.current?.cancel();
      hostAnimRef.current = animate(host, {
        scale: [0.96, 1.045, 1],
        ease: spring({ stiffness: 520, damping: 20, mass: 0.7 }),
        onComplete: () => {
          host.style.transform = "";
        },
      });
    }

    if (holdIcon) {
      burstAnimsRef.current.push(
        animate(holdIcon, {
          scale: 0.55,
          rotate: -18,
          opacity: 0,
          duration: 150,
          ease: "inQuad",
        }),
      );
    }

    if (checkGroup && checkPath) {
      checkPath.style.opacity = "1";
      const drawable = createDrawable(checkPath);
      burstAnimsRef.current.push(
        animate(checkGroup, {
          scale: [0.6, 1],
          rotate: [14, 0],
          opacity: [0, 1],
          delay: 25,
          ease: spring({ stiffness: 520, damping: 18, mass: 0.68 }),
          onComplete: () => {
            checkGroup.style.transform = "";
          },
        }),
        animate(drawable, {
          draw: ["0 0", "0 1"],
          duration: 280,
          delay: 40,
          ease: "outCubic",
        }),
      );
    }

    if (ring) {
      burstAnimsRef.current.push(
        animate(ring, {
          scale: [0.7, 1.9],
          opacity: [0.75, 0],
          duration: 460,
          ease: "outExpo",
          onComplete: () => {
            ring.style.transform = "";
          },
        }),
      );
    }

    if (sparksWrap) {
      const sparks = sparksWrap.querySelectorAll<SVGSVGElement>(".thesa-confirm-hold__spark");
      sparks.forEach((sparkEl, idx) => {
        const vec = CONFIRM_STARS[idx];
        if (!vec) return;
        burstAnimsRef.current.push(
          animate(sparkEl, {
            translateX: [0, vec.dx],
            translateY: [0, vec.dy],
            scale: [0.35, 1.25, 0],
            rotate: [0, vec.rotate],
            opacity: [0, 1, 1, 0],
            duration: 520,
            delay: vec.delay,
            ease: "out(3)",
          }),
        );
      });
    }
  }, [cancelBurstAnims, stopShimmer, resetVisualIcons]);

  const playRevertIcon = useCallback(() => {
    const holdIcon = holdIconRef.current;
    const checkGroup = checkGroupRef.current;
    const checkPath = checkPathRef.current;

    cancelBurstAnims();

    if (prefersReducedMotion()) {
      resetVisualIcons(false);
      return;
    }

    if (checkGroup) {
      burstAnimsRef.current.push(
        animate(checkGroup, {
          scale: 0.6,
          opacity: 0,
          duration: 150,
          ease: "inQuad",
        }),
      );
    }
    if (checkPath) {
      checkPath.style.opacity = "0";
    }
    if (holdIcon) {
      burstAnimsRef.current.push(
        animate(holdIcon, {
          scale: [0.65, 1],
          rotate: [-14, 0],
          opacity: [0, 1],
          delay: 30,
          ease: spring({ stiffness: 460, damping: 24, mass: 0.72 }),
          onComplete: () => {
            holdIcon.style.transform = "";
          },
        }),
      );
    }
  }, [cancelBurstAnims, resetVisualIcons]);

  // Initial static paint
  useEffect(() => {
    if (!mountedRef.current) {
      mountedRef.current = true;
      applyFillProgress(isPreview ? clampedPreview : 0);
      resetVisualIcons(state === "confirmed");
    }
  }, [applyFillProgress, clampedPreview, isPreview, resetVisualIcons, state]);

  // Sync controlled previewProgress for showcase cycling
  useEffect(() => {
    if (!isPreview) return;

    const proxy = progressProxyRef.current;
    fillAnimRef.current?.cancel();

    const reduced = prefersReducedMotion();
    if (reduced) {
      proxy.value = clampedPreview;
      applyFillProgress(clampedPreview);
    } else if (clampedPreview === 0) {
      fillAnimRef.current = animate(proxy, {
        value: 0,
        ease: spring({ stiffness: 420, damping: 28, mass: 0.72 }),
        onUpdate: () => applyFillProgress(proxy.value),
      });
    } else {
      fillAnimRef.current = animate(proxy, {
        value: clampedPreview,
        duration: 420,
        ease: "outCubic",
        onUpdate: () => applyFillProgress(proxy.value),
      });
    }

    if (clampedPreview > 0 && clampedPreview < 1) {
      startShimmer();
    } else {
      stopShimmer();
    }
  }, [isPreview, clampedPreview, applyFillProgress, startShimmer, stopShimmer]);

  // Trigger confirmation / revert visuals when state transitions
  useEffect(() => {
    const prev = prevStateRef.current;
    prevStateRef.current = state;
    if (prev === state) return;

    if (state === "confirmed") {
      playConfirmCelebration();
    } else if (prev === "confirmed") {
      playRevertIcon();
    }
  }, [state, playConfirmCelebration, playRevertIcon]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      fillAnimRef.current?.cancel();
      shimmerAnimRef.current?.cancel();
      hostAnimRef.current?.cancel();
      cancelBurstAnims();
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
    };
  }, [cancelBurstAnims]);

  const startHold = useCallback(() => {
    if (disabled || isPreview || holdingActiveRef.current || internalState === "confirmed") return;

    holdingActiveRef.current = true;
    setInternalState("holding");

    const host = hostRef.current;
    if (host && !prefersReducedMotion()) {
      hostAnimRef.current?.cancel();
      hostAnimRef.current = animate(host, {
        scale: 0.98,
        duration: 90,
        ease: "outQuad",
      });
    }

    startShimmer();

    const proxy = progressProxyRef.current;
    const remaining = Math.max(120, Math.round(holdDuration * (1 - proxy.value)));
    fillAnimRef.current?.cancel();

    fillAnimRef.current = animate(proxy, {
      value: 1,
      duration: prefersReducedMotion() ? Math.min(remaining, 360) : remaining,
      ease: "linear",
      onUpdate: () => {
        applyFillProgress(proxy.value);
      },
      onComplete: () => {
        if (!holdingActiveRef.current) return;
        holdingActiveRef.current = false;
        proxy.value = 1;
        applyFillProgress(1);
        setInternalState("confirmed");
        onConfirm?.();

        if (resetTimerRef.current !== null) {
          window.clearTimeout(resetTimerRef.current);
        }
        resetTimerRef.current = window.setTimeout(() => {
          resetTimerRef.current = null;
          setInternalState("idle");
          if (prefersReducedMotion()) {
            proxy.value = 0;
            applyFillProgress(0);
          } else {
            fillAnimRef.current?.cancel();
            fillAnimRef.current = animate(proxy, {
              value: 0,
              ease: spring({ stiffness: 400, damping: 28, mass: 0.75 }),
              onUpdate: () => applyFillProgress(proxy.value),
            });
          }
        }, 1700);
      },
    });
  }, [disabled, isPreview, internalState, holdDuration, applyFillProgress, startShimmer, onConfirm]);

  const cancelHold = useCallback(() => {
    if (!holdingActiveRef.current) return;
    holdingActiveRef.current = false;
    setInternalState("idle");
    stopShimmer();

    const host = hostRef.current;
    if (host && !prefersReducedMotion()) {
      hostAnimRef.current?.cancel();
      hostAnimRef.current = animate(host, {
        scale: 1,
        ease: spring({ stiffness: 520, damping: 24, mass: 0.72 }),
        onComplete: () => {
          host.style.transform = "";
        },
      });
    }

    const proxy = progressProxyRef.current;
    fillAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      proxy.value = 0;
      applyFillProgress(0);
    } else {
      fillAnimRef.current = animate(proxy, {
        value: 0,
        ease: spring({ stiffness: 420, damping: 26, mass: 0.72 }),
        onUpdate: () => applyFillProgress(proxy.value),
      });
    }
  }, [applyFillProgress, stopShimmer]);

  const handlePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(event);
    if (event.defaultPrevented || event.button !== 0) return;
    startHold();
  };

  const handlePointerUp = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerUp?.(event);
    cancelHold();
  };

  const handlePointerLeave = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerLeave?.(event);
    cancelHold();
  };

  const handlePointerCancel = (event: ReactPointerEvent<HTMLButtonElement>) => {
    onPointerCancel?.(event);
    cancelHold();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || event.repeat) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      startHold();
    }
  };

  const handleKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    onKeyUp?.(event);
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      cancelHold();
    }
  };

  const currentLabel =
    state === "confirmed" ? confirmedLabel : state === "holding" ? holdingLabel : label;

  return (
    <button
      ref={setMergedRef}
      type={type}
      disabled={disabled}
      aria-busy={state === "holding" ? "true" : undefined}
      className={cn("thesa-confirm-hold", className)}
      data-variant={variant}
      data-state={state}
      data-holding={state === "holding" ? "true" : "false"}
      data-confirmed={state === "confirmed" ? "true" : "false"}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      onBlur={(event) => {
        onBlur?.(event);
        cancelHold();
      }}
      {...rest}
    >
      {effect ? (
        <span className="thesa-confirm-hold__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-confirm-hold__fill-stage" aria-hidden="true">
        <span ref={clipRef} className="thesa-confirm-hold__fill-clip">
          <span ref={innerRef} className="thesa-confirm-hold__fill-inner">
            <span ref={shimmerRef} className="thesa-confirm-hold__shimmer" />
          </span>
        </span>
      </span>

      <span className="thesa-confirm-hold__content">
        <span className="thesa-confirm-hold__icon-slot" aria-hidden="true">
          <span ref={ringRef} className="thesa-confirm-hold__ring" />
          <span ref={sparksRef} className="thesa-confirm-hold__sparks">
            {CONFIRM_STARS.map((star, idx) => (
              <svg
                key={star.id}
                className={cn(
                  "thesa-confirm-hold__spark",
                  idx % 2 === 1 && "thesa-confirm-hold__spark--alt",
                )}
                width={star.size}
                height={star.size}
                viewBox="0 0 12 12"
                fill="currentColor"
              >
                <path d="M6 0.6L7.35 4.65L11.4 6L7.35 7.35L6 11.4L4.65 7.35L0.6 6L4.65 4.65L6 0.6Z" />
              </svg>
            ))}
          </span>

          <svg
            className="thesa-confirm-hold__icon"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
          >
            <g ref={holdIconRef} className="thesa-confirm-hold__icon-group">
              <circle
                cx="8"
                cy="8"
                r="5.5"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeDasharray="24 10"
              />
              <circle cx="8" cy="8" r="1.75" fill="currentColor" />
            </g>
            <g ref={checkGroupRef} className="thesa-confirm-hold__icon-group">
              <path
                ref={checkPathRef}
                d="M3.75 8.25L6.6 11.1L12.25 5.2"
                stroke="currentColor"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
        </span>

        <span className="thesa-confirm-hold__label">{currentLabel}</span>
      </span>

      <span className="thesa-confirm-hold__sr" aria-live="polite">
        {state === "confirmed" ? confirmedLabel : ""}
      </span>
    </button>
  );
}

export default ConfirmHold;
