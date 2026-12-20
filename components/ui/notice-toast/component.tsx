"use client";

import {
  useCallback,
  useEffect,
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

export type NoticeToastVariant = "neutral" | "success" | "warning" | "destructive";
export type NoticeToastPosition = "bottom-right" | "top-right" | "inline";

export interface NoticeToastItem {
  id: string;
  title: string;
  description?: string;
  variant?: NoticeToastVariant;
  duration?: number;
  actionLabel?: string;
  onAction?: () => void;
}

export interface NoticeToastProps extends HTMLAttributes<HTMLDivElement> {
  items: NoticeToastItem[];
  onDismiss: (id: string) => void;
  position?: NoticeToastPosition;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const SWIPE_THRESHOLD = 80;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function StatusGlyph({ variant }: { variant: NoticeToastVariant }) {
  if (variant === "success") {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path
          d="M3.5 8.5L6.5 11.5L12.5 5"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === "warning") {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path
          d="M8 4.25V8.75M8 11.5H8.01"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === "destructive") {
    return (
      <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
        <path
          d="M5 5L11 11M11 5L5 11"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return <span className="thesa-notice-toast__dot-core" aria-hidden="true" />;
}

interface NoticeToastCardProps {
  item: NoticeToastItem;
  position: NoticeToastPosition;
  onDismiss: (id: string) => void;
}

function NoticeToastCard({ item, position, onDismiss }: NoticeToastCardProps) {
  const variant: NoticeToastVariant = item.variant ?? "neutral";
  const duration = item.duration ?? 5000;
  const hasCountdown = duration > 0;

  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [inView, setInView] = useState(true);
  const [docHidden, setDocHidden] = useState(false);
  const [exiting, setExiting] = useState(false);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const progressClipRef = useRef<HTMLSpanElement | null>(null);
  const progressInnerRef = useRef<HTMLSpanElement | null>(null);
  const progressShineRef = useRef<HTMLSpanElement | null>(null);
  const progressDotRef = useRef<HTMLSpanElement | null>(null);

  const enterAnimRef = useRef<JSAnimation | null>(null);
  const medallionAnimRef = useRef<JSAnimation | null>(null);
  const hoverAnimRef = useRef<JSAnimation | null>(null);
  const swipeAnimRef = useRef<JSAnimation | null>(null);
  const exitAnimRef = useRef<JSAnimation | null>(null);
  const countdownAnimRef = useRef<JSAnimation | null>(null);
  const shineAnimRef = useRef<JSAnimation | null>(null);

  const timerRef = useRef<number | null>(null);
  const remainingRef = useRef<number>(duration);
  const startedAtRef = useRef<number | null>(null);
  const exitingRef = useRef<boolean>(false);
  const enteredRef = useRef<boolean>(false);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    rawDx: number;
    active: boolean;
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    rawDx: 0,
    active: false,
  });

  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  const paused = hovered || focused || dragging || docHidden;

  const applyProgressPosition = useCallback((p: number) => {
    const safeP = Math.min(1, Math.max(0, p));
    const clip = progressClipRef.current;
    const inner = progressInnerRef.current;
    const dot = progressDotRef.current;
    if (clip) {
      clip.style.transform = `translate3d(${(safeP - 1) * 100}%, 0, 0)`;
    }
    if (inner) {
      inner.style.transform = `translate3d(${(1 - safeP) * 100}%, 0, 0)`;
    }
    if (dot) {
      dot.style.opacity = safeP > 0.03 ? "1" : String(Math.max(0, safeP / 0.03));
    }
  }, []);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const triggerDismiss = useCallback(
    (direction: 1 | -1 = 1, flickDistance = 24) => {
      if (exitingRef.current) return;
      exitingRef.current = true;
      clearTimer();
      countdownAnimRef.current?.pause();
      shineAnimRef.current?.cancel();
      enterAnimRef.current?.cancel();
      hoverAnimRef.current?.cancel();
      swipeAnimRef.current?.cancel();

      const card = cardRef.current;
      if (!card || prefersReducedMotion()) {
        onDismissRef.current(item.id);
        return;
      }

      setExiting(true);
      exitAnimRef.current = animate(card, {
        translateX: direction * flickDistance,
        scale: 0.94,
        opacity: 0,
        duration: flickDistance > 60 ? 185 : 165,
        ease: "out(3)",
        onComplete: () => {
          onDismissRef.current(item.id);
        },
      });
    },
    [clearTimer, item.id]
  );

  // Track document visibility & viewport intersection to pause animations cleanly
  useEffect(() => {
    const node = cardRef.current;
    if (typeof window === "undefined" || !node) return;

    setDocHidden(document.hidden);
    const handleVisibility = () => {
      setDocHidden(document.hidden);
    };
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const first = entries[0];
          if (first) setInView(first.isIntersecting);
        },
        { threshold: 0.05 }
      );
      observer.observe(node);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // Stackable spring slide-in from corner
  useEffect(() => {
    const card = cardRef.current;
    const medallion = medallionRef.current;
    if (!card) return;

    if (prefersReducedMotion()) {
      card.style.opacity = "1";
      card.style.transform = "";
      if (medallion) medallion.style.transform = "";
      enteredRef.current = true;
      return;
    }

    const fromY = position === "top-right" ? -14 : 14;
    const fromX = position === "inline" ? 0 : 18;

    enterAnimRef.current = animate(card, {
      translateY: [fromY, 0],
      translateX: [fromX, 0],
      scale: [0.94, 1],
      opacity: [0, 1],
      ease: spring({ stiffness: 410, damping: 27, mass: 0.84 }),
      onComplete: () => {
        card.style.transform = "";
        enteredRef.current = true;
      },
    });

    if (medallion) {
      medallionAnimRef.current = animate(medallion, {
        scale: [0.68, 1],
        opacity: [0, 1],
        delay: 45,
        ease: spring({ stiffness: 460, damping: 22, mass: 0.7 }),
      });
    }

    return () => {
      enterAnimRef.current?.cancel();
      enterAnimRef.current = null;
      medallionAnimRef.current?.cancel();
      medallionAnimRef.current = null;
    };
  }, [position]);

  // Gentle hover elevation lift (suppressed while dragging or exiting)
  useEffect(() => {
    if (exitingRef.current || !enteredRef.current || dragging) return;
    const card = cardRef.current;
    if (!card || prefersReducedMotion()) return;

    hoverAnimRef.current?.cancel();
    hoverAnimRef.current = animate(card, {
      translateY: hovered ? -2 : 0,
      scale: hovered ? 1.006 : 1,
      duration: 180,
      ease: "out(3)",
      onComplete: () => {
        if (!hovered) {
          card.style.transform = "";
        }
      },
    });

    return () => {
      hoverAnimRef.current?.cancel();
    };
  }, [hovered, dragging]);

  // Luminous meter-bar-DNA countdown capsule setup (inverse-translate clip pair)
  useEffect(() => {
    if (!hasCountdown) return;
    const clip = progressClipRef.current;
    if (!clip) return;

    remainingRef.current = duration;
    applyProgressPosition(1);

    if (prefersReducedMotion()) {
      return;
    }

    const state = { p: 1 };
    const anim = animate(state, {
      p: 0,
      duration,
      ease: "linear",
      autoplay: false,
      onUpdate: () => {
        applyProgressPosition(state.p);
      },
    });
    countdownAnimRef.current = anim;

    return () => {
      anim.cancel();
      countdownAnimRef.current = null;
    };
  }, [duration, hasCountdown, applyProgressPosition]);

  // Continuous luminous shimmer sheen along the shrinking countdown capsule
  useEffect(() => {
    shineAnimRef.current?.cancel();
    shineAnimRef.current = null;

    const shine = progressShineRef.current;
    if (!shine || !hasCountdown) return;

    const shouldFlow = !paused && !exiting && inView && !prefersReducedMotion();
    if (!shouldFlow) {
      shine.style.transform = "translate3d(-130%, 0, 0)";
      return;
    }

    shineAnimRef.current = animate(shine, {
      translateX: ["-130%", "240%"],
      duration: 1750,
      delay: 180,
      ease: "inOut(2)",
      loop: true,
    });

    return () => {
      shineAnimRef.current?.cancel();
      shineAnimRef.current = null;
    };
  }, [hasCountdown, paused, exiting, inView]);

  // Pause / resume countdown timer and capsule animation
  useEffect(() => {
    if (!hasCountdown || exitingRef.current) return;

    if (paused) {
      if (startedAtRef.current !== null) {
        const elapsed = Date.now() - startedAtRef.current;
        remainingRef.current = Math.max(0, remainingRef.current - elapsed);
        startedAtRef.current = null;
      }
      clearTimer();
      countdownAnimRef.current?.pause();
      return;
    }

    if (remainingRef.current <= 0) {
      triggerDismiss();
      return;
    }

    startedAtRef.current = Date.now();
    countdownAnimRef.current?.play();
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      startedAtRef.current = null;
      remainingRef.current = 0;
      triggerDismiss();
    }, remainingRef.current);

    return () => {
      clearTimer();
    };
  }, [clearTimer, hasCountdown, paused, triggerDismiss]);

  // Cleanup all animations & timers on unmount
  useEffect(() => {
    return () => {
      clearTimer();
      enterAnimRef.current?.cancel();
      medallionAnimRef.current?.cancel();
      hoverAnimRef.current?.cancel();
      swipeAnimRef.current?.cancel();
      exitAnimRef.current?.cancel();
      countdownAnimRef.current?.cancel();
      shineAnimRef.current?.cancel();
    };
  }, [clearTimer]);

  // Elastic horizontal pointer swipe-to-dismiss
  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (exitingRef.current || event.button !== 0) return;
    const target = event.target as HTMLElement | null;
    if (target?.closest("button, a, input")) return;

    dragStateRef.current = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
      rawDx: 0,
      active: false,
    };
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (exitingRef.current || drag.pointerId !== event.pointerId) return;

    const rawDx = event.clientX - drag.startX;
    const rawDy = event.clientY - drag.startY;

    if (!drag.active) {
      if (Math.abs(rawDx) < 5) return;
      if (Math.abs(rawDy) > Math.abs(rawDx)) {
        drag.pointerId = null;
        return;
      }
      drag.active = true;
      setDragging(true);
      hoverAnimRef.current?.cancel();
      swipeAnimRef.current?.cancel();
      try {
        event.currentTarget.setPointerCapture(event.pointerId);
      } catch {
        // Ignore pointer capture errors on synthetic events
      }
    }

    drag.rawDx = rawDx;
    const card = cardRef.current;
    if (!card) return;

    const absDx = Math.abs(rawDx);
    const sign = rawDx >= 0 ? 1 : -1;
    const resisted =
      absDx <= SWIPE_THRESHOLD
        ? absDx * 0.92
        : SWIPE_THRESHOLD * 0.92 + (absDx - SWIPE_THRESHOLD) * 0.45;
    const offsetX = sign * resisted;
    const fade = Math.max(0.26, 1 - Math.abs(offsetX) / 210);

    card.style.transform = `translate3d(${offsetX.toFixed(1)}px, 0px, 0px)`;
    card.style.opacity = fade.toFixed(3);
  };

  const finishDrag = (event: PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const drag = dragStateRef.current;
    if (drag.pointerId !== event.pointerId) return;

    const wasActive = drag.active;
    const rawDx = drag.rawDx;

    drag.pointerId = null;
    drag.active = false;
    drag.rawDx = 0;

    if (!wasActive) return;

    try {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }
    } catch {
      // Ignore release errors
    }

    setDragging(false);

    if (!cancelled && Math.abs(rawDx) >= SWIPE_THRESHOLD) {
      triggerDismiss(rawDx >= 0 ? 1 : -1, 240);
      return;
    }

    const card = cardRef.current;
    if (!card) return;

    if (prefersReducedMotion()) {
      card.style.transform = "";
      card.style.opacity = "1";
      return;
    }

    swipeAnimRef.current?.cancel();
    swipeAnimRef.current = animate(card, {
      translateX: 0,
      opacity: 1,
      ease: spring({ stiffness: 480, damping: 24, mass: 0.78 }),
      onComplete: () => {
        card.style.transform = "";
      },
    });
  };

  const handleFocus = (_event: FocusEvent<HTMLDivElement>) => {
    setFocused(true);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.stopPropagation();
      triggerDismiss();
    }
  };

  return (
    <div
      ref={cardRef}
      role={variant === "destructive" ? "alert" : "status"}
      aria-live={variant === "destructive" ? "assertive" : "polite"}
      className="thesa-notice-toast__card"
      data-variant={variant}
      data-dragging={dragging ? "true" : "false"}
      data-state={exiting ? "exiting" : dragging ? "dragging" : paused ? "paused" : "open"}
      onPointerEnter={(event) => {
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={(event) => finishDrag(event, false)}
      onPointerCancel={(event) => finishDrag(event, true)}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
    >
      <div className="thesa-notice-toast__row">
        <span ref={medallionRef} className="thesa-notice-toast__medallion" aria-hidden="true">
          <StatusGlyph variant={variant} />
        </span>
        <div className="thesa-notice-toast__content">
          <div className="thesa-notice-toast__title">{item.title}</div>
          {item.description ? (
            <div className="thesa-notice-toast__description">{item.description}</div>
          ) : null}
        </div>
        <div className="thesa-notice-toast__controls">
          {item.actionLabel && item.onAction ? (
            <button
              type="button"
              className="thesa-notice-toast__action"
              onClick={() => {
                item.onAction?.();
                triggerDismiss();
              }}
            >
              {item.actionLabel}
            </button>
          ) : null}
          <button
            type="button"
            className="thesa-notice-toast__close"
            aria-label={`Dismiss ${item.title}`}
            onClick={() => triggerDismiss()}
          >
            <svg viewBox="0 0 14 14" width="12" height="12" fill="none" aria-hidden="true">
              <path
                d="M3.5 3.5L10.5 10.5M10.5 3.5L3.5 10.5"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      {hasCountdown ? (
        <span className="thesa-notice-toast__progress-track" aria-hidden="true">
          <span className="thesa-notice-toast__progress-groove">
            <span ref={progressClipRef} className="thesa-notice-toast__progress-clip">
              <span ref={progressInnerRef} className="thesa-notice-toast__progress-inner">
                <span className="thesa-notice-toast__progress-fill" />
                <span ref={progressShineRef} className="thesa-notice-toast__progress-shine" />
              </span>
              <span ref={progressDotRef} className="thesa-notice-toast__progress-dot" />
            </span>
          </span>
        </span>
      ) : null}
    </div>
  );
}

export function NoticeToast({
  items,
  onDismiss,
  position = "bottom-right",
  effect,
  className,
  ref,
  ...rest
}: NoticeToastProps) {
  return (
    <div
      ref={ref}
      role="region"
      aria-label="Notifications"
      className={cn("thesa-notice-toast", className)}
      data-position={position}
      data-state={items.length > 0 ? "active" : "empty"}
      data-count={items.length}
      {...rest}
    >
      {effect ? (
        <span className="thesa-notice-toast__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <div className="thesa-notice-toast__stack">
        {items.map((item) => (
          <NoticeToastCard
            key={item.id}
            item={item}
            position={position}
            onDismiss={onDismiss}
          />
        ))}
      </div>
    </div>
  );
}

export default NoticeToast;
