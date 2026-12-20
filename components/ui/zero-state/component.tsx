"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface ZeroStateProps extends HTMLAttributes<HTMLDivElement> {
  title: string;
  description?: string;
  icon?: ReactNode;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondaryAction?: () => void;
  compact?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function DefaultEmblem() {
  return (
    <svg viewBox="0 0 24 24" width="22" height="22" fill="none" aria-hidden="true">
      <path
        d="M4.5 13.5L6.8 6.8C7.15 5.75 8.12 5 9.22 5H14.78C15.88 5 16.85 5.75 17.2 6.8L19.5 13.5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 13.5H8.5C8.9 13.5 9.25 13.74 9.4 14.1L9.85 15.15C10.12 15.78 10.74 16.2 11.42 16.2H12.58C13.26 16.2 13.88 15.78 14.15 15.15L14.6 14.1C14.75 13.74 15.1 13.5 15.5 13.5H19.5V16.8C19.5 18.02 18.52 19 17.3 19H6.7C5.48 19 4.5 18.02 4.5 16.8V13.5Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ZeroState({
  title,
  description,
  icon,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondaryAction,
  compact = false,
  effect,
  className,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  ref,
  ...rest
}: ZeroStateProps) {
  const [hovered, setHovered] = useState(false);
  const [focusedWithin, setFocusedWithin] = useState(false);
  const [primaryPressed, setPrimaryPressed] = useState(false);
  const [secondaryPressed, setSecondaryPressed] = useState(false);

  const engaged = hovered || focusedWithin;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const medallionSheenRef = useRef<HTMLSpanElement | null>(null);
  const primaryBtnRef = useRef<HTMLButtonElement | null>(null);
  const primarySheenRef = useRef<HTMLSpanElement | null>(null);
  const secondaryBtnRef = useRef<HTMLButtonElement | null>(null);

  const medallionAnimRef = useRef<JSAnimation | null>(null);
  const haloAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const primaryPressAnimRef = useRef<JSAnimation | null>(null);
  const primarySheenAnimRef = useRef<JSAnimation | null>(null);
  const secondaryPressAnimRef = useRef<JSAnimation | null>(null);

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

  // Subtle medallion lift + ambient halo bloom + diagonal sheen on card hover/focus (zero idle bounce)
  useEffect(() => {
    const medallion = medallionRef.current;
    const halo = haloRef.current;
    const sheen = medallionSheenRef.current;

    medallionAnimRef.current?.cancel();
    medallionAnimRef.current = null;
    haloAnimRef.current?.cancel();
    haloAnimRef.current = null;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = null;

    if (prefersReducedMotion()) {
      if (medallion) medallion.style.transform = "";
      if (halo) {
        halo.style.transform = "";
        halo.style.opacity = engaged ? "0.75" : "0.48";
      }
      if (sheen) {
        sheen.style.opacity = "0";
        sheen.style.transform = "";
      }
      return;
    }

    if (medallion) {
      if (engaged) {
        medallionAnimRef.current = animate(medallion, {
          translateY: -3,
          scale: 1.04,
          ease: spring({ stiffness: 380, damping: 24, mass: 0.84 }),
        });
      } else {
        medallionAnimRef.current = animate(medallion, {
          translateY: 0,
          scale: 1,
          ease: spring({ stiffness: 360, damping: 26, mass: 0.88 }),
          onComplete: () => {
            medallion.style.transform = "";
          },
        });
      }
    }

    if (halo) {
      haloAnimRef.current = animate(halo, {
        scale: engaged ? 1.12 : 1,
        opacity: engaged ? 0.84 : 0.48,
        duration: engaged ? 280 : 320,
        ease: "out(3)",
        onComplete: () => {
          if (!engaged) halo.style.transform = "";
        },
      });
    }

    if (sheen && engaged) {
      sheenAnimRef.current = animate(sheen, {
        translateX: ["-135%", "165%"],
        opacity: [0, 0.92, 0],
        duration: 580,
        ease: "out(2)",
        onComplete: () => {
          sheen.style.opacity = "0";
          sheen.style.transform = "translate3d(-135%, 0, 0)";
        },
      });
    } else if (sheen) {
      sheen.style.opacity = "0";
      sheen.style.transform = "translate3d(-135%, 0, 0)";
    }

    return () => {
      medallionAnimRef.current?.cancel();
      haloAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
    };
  }, [engaged]);

  // Tactile spring press detent (scale 0.97) on primary pill CTA
  useEffect(() => {
    const btn = primaryBtnRef.current;
    if (!btn) return;

    primaryPressAnimRef.current?.cancel();
    primaryPressAnimRef.current = null;

    if (prefersReducedMotion()) {
      btn.style.transform = "";
      return;
    }

    if (primaryPressed) {
      primaryPressAnimRef.current = animate(btn, {
        scale: 0.97,
        duration: 75,
        ease: "out(3)",
      });
    } else {
      primaryPressAnimRef.current = animate(btn, {
        scale: 1,
        ease: spring({ stiffness: 460, damping: 22, mass: 0.72 }),
        onComplete: () => {
          btn.style.transform = "";
        },
      });
    }

    return () => {
      primaryPressAnimRef.current?.cancel();
    };
  }, [primaryPressed]);

  // Tactile spring press detent on secondary pill CTA
  useEffect(() => {
    const btn = secondaryBtnRef.current;
    if (!btn) return;

    secondaryPressAnimRef.current?.cancel();
    secondaryPressAnimRef.current = null;

    if (prefersReducedMotion()) {
      btn.style.transform = "";
      return;
    }

    if (secondaryPressed) {
      secondaryPressAnimRef.current = animate(btn, {
        scale: 0.97,
        duration: 75,
        ease: "out(3)",
      });
    } else {
      secondaryPressAnimRef.current = animate(btn, {
        scale: 1,
        ease: spring({ stiffness: 460, damping: 22, mass: 0.72 }),
        onComplete: () => {
          btn.style.transform = "";
        },
      });
    }

    return () => {
      secondaryPressAnimRef.current?.cancel();
    };
  }, [secondaryPressed]);

  useEffect(() => {
    return () => {
      medallionAnimRef.current?.cancel();
      haloAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      primaryPressAnimRef.current?.cancel();
      primarySheenAnimRef.current?.cancel();
      secondaryPressAnimRef.current?.cancel();
    };
  }, []);

  const triggerPrimaryShimmer = () => {
    const sheen = primarySheenRef.current;
    if (!sheen || prefersReducedMotion()) return;

    primarySheenAnimRef.current?.cancel();
    primarySheenAnimRef.current = animate(sheen, {
      translateX: ["-135%", "225%"],
      opacity: [0, 0.85, 0],
      duration: 540,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.opacity = "0";
        sheen.style.transform = "translate3d(-135%, 0, 0)";
      },
    });
  };

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") {
      setHovered(true);
    }
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    setHovered(false);
    setPrimaryPressed(false);
    setSecondaryPressed(false);
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    setFocusedWithin(true);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocusedWithin(false);
      setPrimaryPressed(false);
      setSecondaryPressed(false);
    }
  };

  const hasActions = Boolean(actionLabel || secondaryLabel);

  return (
    <div
      ref={assignRef}
      className={cn("thesa-zero-state", className)}
      data-compact={compact ? "true" : "false"}
      data-state={engaged ? "hovered" : "idle"}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      {...rest}
    >
      {effect ? (
        <span className="thesa-zero-state__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-zero-state__inner">
        <div className="thesa-zero-state__medallion-wrap" aria-hidden="true">
          <span ref={haloRef} className="thesa-zero-state__halo" />
          <span ref={medallionRef} className="thesa-zero-state__medallion">
            <span ref={medallionSheenRef} className="thesa-zero-state__medallion-sheen" />
            <span className="thesa-zero-state__glyph">{icon ?? <DefaultEmblem />}</span>
          </span>
        </div>

        <div className="thesa-zero-state__copy">
          <h3 className="thesa-zero-state__title">{title}</h3>
          {description ? <p className="thesa-zero-state__description">{description}</p> : null}
        </div>

        {hasActions ? (
          <div className="thesa-zero-state__actions">
            {actionLabel ? (
              <button
                ref={primaryBtnRef}
                type="button"
                className="thesa-zero-state__primary"
                onClick={onAction}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") triggerPrimaryShimmer();
                }}
                onPointerDown={() => setPrimaryPressed(true)}
                onPointerUp={() => setPrimaryPressed(false)}
                onPointerLeave={() => setPrimaryPressed(false)}
                onBlur={() => setPrimaryPressed(false)}
              >
                <span
                  ref={primarySheenRef}
                  className="thesa-zero-state__primary-sheen"
                  aria-hidden="true"
                />
                <span className="thesa-zero-state__btn-label">{actionLabel}</span>
              </button>
            ) : null}

            {secondaryLabel ? (
              <button
                ref={secondaryBtnRef}
                type="button"
                className="thesa-zero-state__secondary"
                onClick={onSecondaryAction}
                onPointerDown={() => setSecondaryPressed(true)}
                onPointerUp={() => setSecondaryPressed(false)}
                onPointerLeave={() => setSecondaryPressed(false)}
                onBlur={() => setSecondaryPressed(false)}
              >
                <span className="thesa-zero-state__btn-label">{secondaryLabel}</span>
              </button>
            ) : null}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default ZeroState;
