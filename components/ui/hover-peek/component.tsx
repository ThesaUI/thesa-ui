"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

export type HoverPeekSide = "top" | "bottom";

export interface HoverPeekProps extends Omit<HTMLAttributes<HTMLSpanElement>, "title"> {
  /** Interactive anchor element or label that reveals the preview card on hover or focus. */
  trigger: ReactNode;
  /** Primary entity title inside the preview card. */
  title: string;
  /** Optional secondary subtitle below the title. */
  subtitle?: string;
  /** Optional trailing monospace metadata readout. */
  meta?: string;
  /** Optional status capsule label displayed alongside the title. */
  status?: string;
  /** Rich preview body rendered inside the recessed card well. */
  children?: ReactNode;
  /** Placement side relative to the trigger. */
  side?: HoverPeekSide;
  /** Hover/focus open delay in milliseconds. Defaults to 180. */
  delay?: number;
  /** Controlled open state. */
  open?: boolean;
  /** Initial uncontrolled open state. */
  defaultOpen?: boolean;
  /** Callback fired when open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Optional decorative effect layer rendered behind the preview card content. */
  effect?: ReactNode;
  /** Forwarded ref to the root wrapper element. */
  ref?: Ref<HTMLSpanElement>;
}

const CLOSE_GRACE_MS = 110;

export function HoverPeek({
  trigger,
  title,
  subtitle,
  meta,
  status,
  children,
  side = "bottom",
  delay = 180,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  effect,
  className,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  ref,
  ...rest
}: HoverPeekProps) {
  const baseId = useId();
  const cardId = `${baseId}-card`;
  const titleId = `${baseId}-title`;

  const isControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;
  const [mounted, setMounted] = useState(isOpen);

  const rootRef = useRef<HTMLSpanElement | null>(null);
  const positionerRef = useRef<HTMLDivElement | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const metaRef = useRef<HTMLDivElement | null>(null);

  const openTimerRef = useRef<number | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);

  const clearTimers = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
  }, []);

  const cancelAnims = useCallback(() => {
    for (const anim of animsRef.current) {
      anim.cancel();
    }
    animsRef.current = [];
  }, []);

  const setOpen = useCallback(
    (next: boolean) => {
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [isControlled, onOpenChange],
  );

  const scheduleOpen = useCallback(() => {
    clearTimers();
    if (isOpen) return;
    if (delay <= 0) {
      setOpen(true);
      return;
    }
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setOpen(true);
    }, delay);
  }, [clearTimers, delay, isOpen, setOpen]);

  const scheduleClose = useCallback(
    (immediate = false) => {
      clearTimers();
      if (!isOpen) return;
      if (immediate) {
        setOpen(false);
        return;
      }
      closeTimerRef.current = window.setTimeout(() => {
        closeTimerRef.current = null;
        setOpen(false);
      }, CLOSE_GRACE_MS);
    },
    [clearTimers, isOpen, setOpen],
  );

  const snapPositioner = useCallback(() => {
    const root = rootRef.current;
    const positioner = positionerRef.current;
    if (!root || !positioner) return;

    const rootW = root.offsetWidth;
    const posW = positioner.offsetWidth;
    if (posW <= 0) return;

    const centeredLeft = Math.round((rootW - posW) / 2);
    positioner.style.left = `${centeredLeft}px`;
  }, []);

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
    }
  }, [isOpen]);

  // Directional spring pop + diagonal surface shimmer + staggered inner reveal
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!mounted || !card) return;

    snapPositioner();
    cancelAnims();

    const reduced = prefersReducedMotion();
    const travelY = side === "top" ? 8 : -8;
    const innerParts = [headerRef.current, bodyRef.current, metaRef.current].filter(
      (node): node is HTMLDivElement => node !== null,
    );

    if (isOpen) {
      if (reduced) {
        card.style.opacity = "1";
        card.style.transform = "";
        for (const part of innerParts) {
          part.style.opacity = "1";
          part.style.transform = "";
        }
        if (shimmerRef.current) {
          shimmerRef.current.style.opacity = "0";
          shimmerRef.current.style.transform = "translate3d(-120%, 0, 0)";
        }
        return;
      }

      animsRef.current.push(
        animate(card, {
          opacity: [0, 1],
          scale: [0.94, 1],
          translateY: [travelY, 0],
          ease: spring({ stiffness: 460, damping: 26, mass: 0.78 }),
          onComplete: () => {
            card.style.transform = "";
          },
        }),
      );

      if (innerParts.length > 0) {
        animsRef.current.push(
          animate(innerParts, {
            opacity: [0, 1],
            translateY: [6, 0],
            duration: 210,
            delay: stagger(42, { start: 35 }),
            ease: "out(3)",
            onComplete: () => {
              for (const part of innerParts) {
                part.style.transform = "";
              }
            },
          }),
        );
      }

      const shimmer = shimmerRef.current;
      if (shimmer) {
        animsRef.current.push(
          animate(shimmer, {
            opacity: [0, 0.9, 0],
            translateX: ["-120%", "230%"],
            duration: 540,
            delay: 50,
            ease: "out(2)",
            onComplete: () => {
              shimmer.style.opacity = "0";
              shimmer.style.transform = "translate3d(-120%, 0, 0)";
            },
          }),
        );
      }
      return;
    }

    if (reduced) {
      card.style.opacity = "0";
      setMounted(false);
      return;
    }

    animsRef.current.push(
      animate(card, {
        opacity: 0,
        scale: 0.95,
        translateY: Math.round(travelY * 0.7),
        duration: 120,
        ease: "out(3)",
        onComplete: () => setMounted(false),
      }),
    );
  }, [isOpen, mounted, side, title, subtitle, meta, status, snapPositioner, cancelAnims]);

  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        scheduleClose(true);
      }
    };

    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      document.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [isOpen, scheduleClose]);

  useEffect(() => {
    return () => {
      clearTimers();
      cancelAnims();
    };
  }, [clearTimers, cancelAnims]);

  const handlePointerEnter = (event: PointerEvent<HTMLSpanElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") {
      scheduleOpen();
    }
  };

  const handlePointerLeave = (event: PointerEvent<HTMLSpanElement>) => {
    onPointerLeave?.(event);
    scheduleClose(false);
  };

  const handleFocus = (event: FocusEvent<HTMLSpanElement>) => {
    onFocus?.(event);
    scheduleOpen();
  };

  const handleBlur = (event: FocusEvent<HTMLSpanElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      scheduleClose(true);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    onKeyDown?.(event);
    if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      scheduleClose(true);
    }
  };

  const handleTriggerClick = () => {
    if (isOpen) {
      scheduleClose(true);
    } else {
      clearTimers();
      setOpen(true);
    }
  };

  return (
    <span
      {...rest}
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      className={cn("thesa-hover-peek", className)}
      data-state={isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      data-side={side}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <button
        type="button"
        className="thesa-hover-peek__trigger"
        aria-expanded={isOpen}
        aria-controls={mounted ? cardId : undefined}
        onClick={handleTriggerClick}
      >
        {trigger}
      </button>

      {mounted ? (
        <div
          ref={positionerRef}
          className={cn(
            "thesa-hover-peek__positioner",
            `thesa-hover-peek__positioner--${side}`,
          )}
        >
          <div
            ref={cardRef}
            id={cardId}
            role="region"
            aria-labelledby={titleId}
            className={cn("thesa-hover-peek__card", `thesa-hover-peek__card--${side}`)}
            data-state={isOpen ? "open" : "closed"}
          >
            {effect ? (
              <span className="thesa-hover-peek__effect" aria-hidden="true">
                {effect}
              </span>
            ) : null}

            <span className="thesa-hover-peek__rim" aria-hidden="true" />
            <span ref={shimmerRef} className="thesa-hover-peek__shimmer" aria-hidden="true" />

            <div ref={headerRef} className="thesa-hover-peek__header">
              <div className="thesa-hover-peek__heading">
                <span id={titleId} className="thesa-hover-peek__title">
                  {title}
                </span>
                {subtitle ? (
                  <span className="thesa-hover-peek__subtitle">{subtitle}</span>
                ) : null}
              </div>
              {status ? (
                <span className="thesa-hover-peek__status">{status}</span>
              ) : null}
            </div>

            {children ? (
              <div ref={bodyRef} className="thesa-hover-peek__body">
                {children}
              </div>
            ) : null}

            {meta ? (
              <div ref={metaRef} className="thesa-hover-peek__meta">
                {meta}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </span>
  );
}

export default HoverPeek;
