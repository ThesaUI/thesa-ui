"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type StatTileTrend = "up" | "down" | "flat";

export interface StatTileProps extends HTMLAttributes<HTMLDivElement> {
  label: string;
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  delta?: string;
  trend?: StatTileTrend;
  comparison?: string;
  interactive?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function clampDecimals(decimals: number | undefined): number {
  if (decimals === undefined || !Number.isFinite(decimals)) return 0;
  return Math.max(0, Math.min(6, Math.round(decimals)));
}

function formatMetric(value: number, decimals: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(safe);
}

export function StatTile({
  label,
  value,
  prefix = "",
  suffix = "",
  decimals,
  delta,
  trend = "flat",
  comparison,
  interactive = false,
  effect,
  className,
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onFocus,
  onBlur,
  onKeyDown,
  role,
  tabIndex,
  ref,
  ...rest
}: StatTileProps) {
  const isInteractive = interactive || Boolean(onClick);
  const safeValue = Number.isFinite(value) ? value : 0;
  const safeDecimals = clampDecimals(decimals);

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [displayValue, setDisplayValue] = useState<number>(safeValue);

  const engaged = hovered || focused;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const glazeRef = useRef<HTMLSpanElement | null>(null);
  const borderShimmerRef = useRef<HTMLSpanElement | null>(null);
  const valueRowRef = useRef<HTMLDivElement | null>(null);
  const arrowRef = useRef<SVGSVGElement | null>(null);
  const deltaPillRef = useRef<HTMLSpanElement | null>(null);

  const prevValueRef = useRef<number>(safeValue);
  const hasMountedRef = useRef(false);
  const counterAnimRef = useRef<JSAnimation | null>(null);
  const valuePopAnimRef = useRef<JSAnimation | null>(null);
  const arrowAnimRef = useRef<JSAnimation | null>(null);
  const pillAnimRef = useRef<JSAnimation | null>(null);
  const glazeAnimRef = useRef<JSAnimation | null>(null);
  const borderAnimRef = useRef<JSAnimation | null>(null);
  const liftAnimRef = useRef<JSAnimation | null>(null);
  const keyPressTimerRef = useRef<number | null>(null);

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref]
  );

  const nudgeTrendArrow = useCallback(
    (source: "update" | "hover") => {
      const arrow = arrowRef.current;
      const pill = deltaPillRef.current;
      if (!arrow || prefersReducedMotion()) return;

      arrowAnimRef.current?.cancel();
      pillAnimRef.current?.cancel();

      const magnitude = source === "update" ? 2 : 1.5;
      const dx = magnitude;
      const dy = trend === "up" ? -magnitude : trend === "down" ? magnitude : 0;

      arrowAnimRef.current = animate(arrow, {
        translateX: [0, dx, 0],
        translateY: [0, dy, 0],
        ease: spring({ stiffness: 460, damping: 18, mass: 0.72 }),
        onComplete: () => {
          arrow.style.transform = "";
        },
      });

      if (pill && source === "update") {
        pillAnimRef.current = animate(pill, {
          translateY: [0, trend === "down" ? 1.5 : -1.5, 0],
          ease: spring({ stiffness: 440, damping: 20, mass: 0.78 }),
          onComplete: () => {
            pill.style.transform = "";
          },
        });
      }
    },
    [trend]
  );

  // Smooth Anime.js numeric count-up when value updates
  useEffect(() => {
    counterAnimRef.current?.cancel();
    counterAnimRef.current = null;
    valuePopAnimRef.current?.cancel();
    valuePopAnimRef.current = null;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      prevValueRef.current = safeValue;
      setDisplayValue(safeValue);
      return;
    }

    const fromValue = prevValueRef.current;
    prevValueRef.current = safeValue;

    if (fromValue === safeValue || prefersReducedMotion()) {
      setDisplayValue(safeValue);
      return;
    }

    const tracker = { current: fromValue };
    counterAnimRef.current = animate(tracker, {
      current: safeValue,
      duration: 540,
      ease: "out(3)",
      onUpdate: () => {
        setDisplayValue(tracker.current);
      },
      onComplete: () => {
        setDisplayValue(safeValue);
      },
    });

    const valueRow = valueRowRef.current;
    if (valueRow) {
      const directionY = safeValue >= fromValue ? 3 : -3;
      valuePopAnimRef.current = animate(valueRow, {
        translateY: [directionY, 0],
        duration: 280,
        ease: "out(3)",
        onComplete: () => {
          valueRow.style.transform = "";
        },
      });
    }

    nudgeTrendArrow("update");

    return () => {
      counterAnimRef.current?.cancel();
      valuePopAnimRef.current?.cancel();
    };
  }, [safeValue, nudgeTrendArrow]);

  // Cursor-tracking spotlight + perimeter border shimmer opacity
  useEffect(() => {
    const glaze = glazeRef.current;
    const borderShimmer = borderShimmerRef.current;

    glazeAnimRef.current?.cancel();
    borderAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      if (glaze) glaze.style.opacity = engaged ? "1" : "0";
      if (borderShimmer) borderShimmer.style.opacity = engaged ? "1" : "0";
      return;
    }

    if (glaze) {
      glazeAnimRef.current = animate(glaze, {
        opacity: engaged ? 1 : 0,
        duration: engaged ? 200 : 260,
        ease: engaged ? "out(3)" : "out(2)",
      });
    }

    if (borderShimmer) {
      borderAnimRef.current = animate(borderShimmer, {
        opacity: engaged ? 1 : 0,
        duration: engaged ? 190 : 270,
        ease: engaged ? "out(3)" : "out(2)",
      });
    }

    return () => {
      glazeAnimRef.current?.cancel();
      borderAnimRef.current?.cancel();
    };
  }, [engaged]);

  // Gentle hover lift & tactile press detent
  useEffect(() => {
    const node = rootRef.current;
    if (!node) return;

    liftAnimRef.current?.cancel();
    liftAnimRef.current = null;

    if (prefersReducedMotion()) {
      node.style.transform = "";
      return;
    }

    if (pressed && isInteractive) {
      liftAnimRef.current = animate(node, {
        scale: 0.985,
        translateY: 0,
        duration: 80,
        ease: "out(3)",
      });
    } else if (engaged) {
      liftAnimRef.current = animate(node, {
        scale: 1,
        translateY: -2,
        ease: spring({ stiffness: 430, damping: 26, mass: 0.78 }),
      });
    } else {
      liftAnimRef.current = animate(node, {
        scale: 1,
        translateY: 0,
        ease: spring({ stiffness: 390, damping: 28, mass: 0.84 }),
        onComplete: () => {
          node.style.transform = "";
        },
      });
    }

    return () => {
      liftAnimRef.current?.cancel();
    };
  }, [pressed, engaged, isInteractive]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (keyPressTimerRef.current !== null) {
        window.clearTimeout(keyPressTimerRef.current);
        keyPressTimerRef.current = null;
      }
      counterAnimRef.current?.cancel();
      valuePopAnimRef.current?.cancel();
      arrowAnimRef.current?.cancel();
      pillAnimRef.current?.cancel();
      glazeAnimRef.current?.cancel();
      borderAnimRef.current?.cancel();
      liftAnimRef.current?.cancel();
    };
  }, []);

  const updatePointerGlaze = (clientX: number, clientY: number) => {
    const node = rootRef.current;
    if (!node) return;
    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));

    node.style.setProperty("--stat-glaze-x", `${xPct.toFixed(1)}%`);
    node.style.setProperty("--stat-glaze-y", `${yPct.toFixed(1)}%`);
  };

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") {
      updatePointerGlaze(event.clientX, event.clientY);
      setHovered(true);
      nudgeTrendArrow("hover");
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    if (event.pointerType === "touch") return;
    updatePointerGlaze(event.clientX, event.clientY);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    setHovered(false);
    setPressed(false);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(event);
    if (isInteractive) setPressed(true);
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    onPointerUp?.(event);
    if (pressed) setPressed(false);
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    setFocused(true);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false);
      setPressed(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (
      isInteractive &&
      event.target === event.currentTarget &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      setPressed(true);
      if (keyPressTimerRef.current !== null) {
        window.clearTimeout(keyPressTimerRef.current);
      }
      keyPressTimerRef.current = window.setTimeout(() => {
        keyPressTimerRef.current = null;
        setPressed(false);
      }, 95);
      event.currentTarget.click();
    }
  };

  const formattedNumber = useMemo(
    () => formatMetric(displayValue, safeDecimals),
    [displayValue, safeDecimals]
  );

  return (
    <div
      ref={assignRef}
      className={cn("thesa-stat-tile", className)}
      data-trend={trend}
      data-interactive={isInteractive ? "true" : "false"}
      data-state={pressed ? "pressed" : engaged ? "active" : "idle"}
      role={isInteractive ? (role ?? "button") : role}
      tabIndex={isInteractive ? (tabIndex ?? 0) : tabIndex}
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {effect ? (
        <span className="thesa-stat-tile__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span ref={glazeRef} className="thesa-stat-tile__glaze" aria-hidden="true" />
      <span
        ref={borderShimmerRef}
        className="thesa-stat-tile__border-shimmer"
        aria-hidden="true"
      />

      <div className="thesa-stat-tile__inner">
        <div className="thesa-stat-tile__header">
          <span className="thesa-stat-tile__label">{label}</span>

          {delta ? (
            <span
              ref={deltaPillRef}
              className="thesa-stat-tile__delta"
              data-trend={trend}
            >
              <svg
                ref={arrowRef}
                className="thesa-stat-tile__arrow"
                width="12"
                height="12"
                viewBox="0 0 12 12"
                fill="none"
                aria-hidden="true"
              >
                {trend === "up" ? (
                  <>
                    <path
                      d="M2.5 9.5L9.5 2.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                    />
                    <path
                      d="M4.5 2.5H9.5V7.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                ) : trend === "down" ? (
                  <>
                    <path
                      d="M2.5 2.5L9.5 9.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                    />
                    <path
                      d="M9.5 4.5V9.5H4.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                ) : (
                  <>
                    <path
                      d="M2.5 6H9.5"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                    />
                    <path
                      d="M6.75 3.25L9.5 6L6.75 8.75"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </>
                )}
              </svg>
              <span className="thesa-stat-tile__delta-text">{delta}</span>
            </span>
          ) : null}
        </div>

        <div ref={valueRowRef} className="thesa-stat-tile__value-row" aria-live="polite">
          {prefix ? <span className="thesa-stat-tile__affix">{prefix}</span> : null}
          <span className="thesa-stat-tile__value">{formattedNumber}</span>
          {suffix ? <span className="thesa-stat-tile__affix">{suffix}</span> : null}
        </div>

        <div className="thesa-stat-tile__comparison" aria-hidden={!comparison}>
          {comparison ?? "\u00A0"}
        </div>
      </div>
    </div>
  );
}

export default StatTile;
