"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type PageToken = number | "ellipsis-left" | "ellipsis-right";

function buildPageTokens(
  current: number,
  total: number,
  siblingCount: number,
): PageToken[] {
  const safeSiblings = Math.max(0, Math.floor(siblingCount));
  const totalSlots = safeSiblings * 2 + 5;

  if (total <= totalSlots) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }

  const leftSibling = Math.max(current - safeSiblings, 1);
  const rightSibling = Math.min(current + safeSiblings, total);

  const showLeftEllipsis = leftSibling > 2;
  const showRightEllipsis = rightSibling < total - 1;

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftCount = 3 + safeSiblings * 2;
    const leftRange = Array.from({ length: leftCount }, (_, idx) => idx + 1);
    return [...leftRange, "ellipsis-right", total];
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightCount = 3 + safeSiblings * 2;
    const start = total - rightCount + 1;
    const rightRange = Array.from({ length: rightCount }, (_, idx) => start + idx);
    return [1, "ellipsis-left", ...rightRange];
  }

  const middleRange = Array.from(
    { length: rightSibling - leftSibling + 1 },
    (_, idx) => leftSibling + idx,
  );
  return [1, "ellipsis-left", ...middleRange, "ellipsis-right", total];
}

export interface PageBarProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Current 1-indexed active page. */
  page: number;
  /** Total number of pages (>= 1). */
  totalPages: number;
  /** Callback fired when a new page is selected. */
  onPageChange?: (page: number) => void;
  /** Number of sibling page cells shown on each side of the current page. */
  siblingCount?: number;
  /** Renders a tighter control geometry with reduced sibling density. */
  compact?: boolean;
  /** Accessible navigation landmark label. */
  ariaLabel?: string;
  /** Optional decorative effect layer rendered behind content. */
  effect?: ReactNode;
  /** Forwarded ref to the root `<nav>` element. */
  ref?: Ref<HTMLElement>;
}

export function PageBar({
  page,
  totalPages,
  onPageChange,
  siblingCount = 1,
  compact = false,
  ariaLabel = "Pagination",
  effect,
  className,
  ref,
  ...rest
}: PageBarProps) {
  const safeTotal = Math.max(1, Math.floor(totalPages));
  const clampedPage = Math.min(safeTotal, Math.max(1, Math.floor(page)));
  const effectiveSiblings = compact ? 0 : siblingCount;

  const tokens = useMemo(
    () => buildPageTokens(clampedPage, safeTotal, effectiveSiblings),
    [clampedPage, safeTotal, effectiveSiblings],
  );

  const trackRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const indicatorBodyRef = useRef<HTMLSpanElement | null>(null);
  const indicatorGlintRef = useRef<HTMLSpanElement | null>(null);
  const prevChevronRef = useRef<SVGSVGElement | null>(null);
  const nextChevronRef = useRef<SVGSVGElement | null>(null);
  const prevBtnRef = useRef<HTMLButtonElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const cellRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const glideAnimRef = useRef<JSAnimation | null>(null);
  const detentAnimRef = useRef<JSAnimation | null>(null);
  const glintAnimRef = useRef<JSAnimation | null>(null);
  const prevChevronAnimRef = useRef<JSAnimation | null>(null);
  const nextChevronAnimRef = useRef<JSAnimation | null>(null);
  const prevBtnAnimRef = useRef<JSAnimation | null>(null);
  const nextBtnAnimRef = useRef<JSAnimation | null>(null);
  const pressAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const hoveredNavRef = useRef<{ prev: boolean; next: boolean }>({ prev: false, next: false });
  const hasMeasuredRef = useRef(false);

  const positionIndicator = useCallback(
    (instant: boolean) => {
      const track = trackRef.current;
      const indicator = indicatorRef.current;
      const activeCell = cellRefs.current.get(clampedPage);
      if (!track || !indicator || !activeCell) return;

      const targetX = Math.round(activeCell.offsetLeft);
      const targetW = Math.round(activeCell.offsetWidth);

      glideAnimRef.current?.cancel();
      glideAnimRef.current = null;

      if (instant || prefersReducedMotion()) {
        const prevTransition = indicator.style.transition;
        indicator.style.transition = "none";
        indicator.style.width = `${targetW}px`;
        indicator.style.transform = `translate3d(${targetX}px, 0, 0)`;
        indicator.style.opacity = "1";
        void indicator.offsetWidth;
        indicator.style.transition = prevTransition;
        return;
      }

      indicator.style.opacity = "1";
      indicator.style.width = `${targetW}px`;
      glideAnimRef.current = animate(indicator, {
        translateX: targetX,
        ease: spring({ stiffness: 430, damping: 27, mass: 0.84 }),
      });

      if (indicatorBodyRef.current) {
        detentAnimRef.current?.cancel();
        detentAnimRef.current = animate(indicatorBodyRef.current, {
          scaleY: [0.93, 1.05, 1],
          duration: 320,
          ease: "out(3)",
        });
      }

      if (indicatorGlintRef.current) {
        glintAnimRef.current?.cancel();
        glintAnimRef.current = animate(indicatorGlintRef.current, {
          opacity: [0.85, 0.25],
          scale: [0.82, 1.15],
          duration: 360,
          ease: "out(3)",
        });
      }
    },
    [clampedPage],
  );

  useIsomorphicLayoutEffect(() => {
    const instant = !hasMeasuredRef.current;
    positionIndicator(instant);
    hasMeasuredRef.current = true;
  }, [positionIndicator, safeTotal, effectiveSiblings, compact]);

  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") {
      return () => {
        glideAnimRef.current?.cancel();
      };
    }

    const ro = new ResizeObserver(() => {
      positionIndicator(true);
    });
    ro.observe(track);

    return () => {
      ro.disconnect();
      glideAnimRef.current?.cancel();
      glideAnimRef.current = null;
    };
  }, [positionIndicator, safeTotal, effectiveSiblings, compact]);

  useEffect(() => {
    const pressAnims = pressAnimsRef.current;
    return () => {
      glideAnimRef.current?.cancel();
      detentAnimRef.current?.cancel();
      glintAnimRef.current?.cancel();
      prevChevronAnimRef.current?.cancel();
      nextChevronAnimRef.current?.cancel();
      prevBtnAnimRef.current?.cancel();
      nextBtnAnimRef.current?.cancel();
      pressAnims.forEach((anim) => anim.cancel());
      pressAnims.clear();
    };
  }, []);

  // Coordinated directional micro-bounce spring on Prev/Next buttons and chevrons (hover, press, click)
  const animateNavBounce = useCallback(
    (which: "prev" | "next", phase: "enter" | "leave" | "down" | "click", disabled: boolean) => {
      const btn = which === "prev" ? prevBtnRef.current : nextBtnRef.current;
      const chevron = which === "prev" ? prevChevronRef.current : nextChevronRef.current;
      const btnSlot = which === "prev" ? prevBtnAnimRef : nextBtnAnimRef;
      const chevSlot = which === "prev" ? prevChevronAnimRef : nextChevronAnimRef;
      const dir = which === "prev" ? -1 : 1;

      if (phase === "enter") hoveredNavRef.current[which] = true;
      if (phase === "leave") hoveredNavRef.current[which] = false;

      if (prefersReducedMotion()) return;

      btnSlot.current?.cancel();
      chevSlot.current?.cancel();

      if (disabled || phase === "leave") {
        if (btn) {
          btnSlot.current = animate(btn, {
            translateX: 0,
            scale: 1,
            ease: spring({ stiffness: 480, damping: 26, mass: 0.82 }),
          });
        }
        if (chevron) {
          chevSlot.current = animate(chevron, {
            translateX: 0,
            ease: spring({ stiffness: 520, damping: 24, mass: 0.8 }),
          });
        }
        return;
      }

      if (phase === "enter") {
        if (btn) {
          btnSlot.current = animate(btn, {
            translateX: dir * 2,
            scale: 1,
            ease: spring({ stiffness: 520, damping: 22, mass: 0.78 }),
          });
        }
        if (chevron) {
          chevSlot.current = animate(chevron, {
            translateX: dir * 3,
            ease: spring({ stiffness: 560, damping: 21, mass: 0.76 }),
          });
        }
      } else if (phase === "down") {
        if (btn) {
          btnSlot.current = animate(btn, {
            translateX: dir * 3,
            scale: 0.94,
            duration: 70,
            ease: "outQuad",
          });
        }
        if (chevron) {
          chevSlot.current = animate(chevron, {
            translateX: dir * 4,
            duration: 70,
            ease: "outQuad",
          });
        }
      } else {
        // Click micro-bounce spring
        const hoverRestX = hoveredNavRef.current[which] ? dir * 2 : 0;
        if (btn) {
          btnSlot.current = animate(btn, {
            translateX: [dir * 5, hoverRestX],
            scale: [0.94, 1.04, 1],
            ease: spring({ stiffness: 580, damping: 19, mass: 0.72 }),
          });
        }
        if (chevron) {
          chevSlot.current = animate(chevron, {
            translateX: [dir * 6, hoveredNavRef.current[which] ? dir * 3 : 0],
            ease: spring({ stiffness: 600, damping: 18, mass: 0.7 }),
          });
        }
      }
    },
    [],
  );

  const animateDetent = useCallback(
    (key: string, target: HTMLElement | null, pressed: boolean, isActiveTile = false) => {
      if (prefersReducedMotion()) return;
      if (target) {
        pressAnimsRef.current.get(key)?.cancel();
        const anim = pressed
          ? animate(target, {
              scale: 0.92,
              duration: 70,
              ease: "outQuad",
            })
          : animate(target, {
              scale: 1,
              ease: spring({ stiffness: 560, damping: 24, mass: 0.8 }),
            });
        pressAnimsRef.current.set(key, anim);
      }

      if (isActiveTile && indicatorBodyRef.current) {
        detentAnimRef.current?.cancel();
        detentAnimRef.current = pressed
          ? animate(indicatorBodyRef.current, {
              scaleY: 0.92,
              duration: 70,
              ease: "outQuad",
            })
          : animate(indicatorBodyRef.current, {
              scaleY: 1,
              ease: spring({ stiffness: 560, damping: 24, mass: 0.8 }),
            });
      }
    },
    [],
  );

  const isFirst = clampedPage <= 1;
  const isLast = clampedPage >= safeTotal;
  const boundaryState =
    safeTotal <= 1
      ? "single"
      : isFirst
        ? "start"
        : isLast
          ? "end"
          : "middle";

  const handleSelect = (next: number) => {
    const bounded = Math.min(safeTotal, Math.max(1, next));
    if (bounded !== clampedPage) {
      onPageChange?.(bounded);
    }
  };

  const handleCellPointerDown = (
    key: string,
    target: HTMLElement | null,
    isActiveTile: boolean,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (event.button === 0) {
      animateDetent(key, target, true, isActiveTile);
    }
  };

  return (
    <nav
      ref={ref}
      aria-label={ariaLabel}
      data-state={boundaryState}
      data-page={clampedPage}
      data-total={safeTotal}
      data-compact={compact ? "true" : "false"}
      className={cn("thesa-page-bar", compact && "thesa-page-bar--compact", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-page-bar__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <button
        ref={prevBtnRef}
        type="button"
        className="thesa-page-bar__nav"
        aria-label="Previous page"
        disabled={isFirst}
        onClick={() => {
          animateNavBounce("prev", "click", isFirst);
          handleSelect(clampedPage - 1);
        }}
        onPointerEnter={() => animateNavBounce("prev", "enter", isFirst)}
        onPointerLeave={() => animateNavBounce("prev", "leave", isFirst)}
        onPointerDown={(e) => {
          if (!isFirst && e.button === 0) animateNavBounce("prev", "down", false);
        }}
        onPointerCancel={() => animateNavBounce("prev", "leave", isFirst)}
      >
        <svg
          ref={prevChevronRef}
          className="thesa-page-bar__chevron"
          viewBox="0 0 16 16"
          width="14"
          height="14"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M9.75 3.75L5.5 8l4.25 4.25"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        {!compact ? <span className="thesa-page-bar__nav-label">Prev</span> : null}
      </button>

      <div ref={trackRef} className="thesa-page-bar__track" role="list">
        <span
          ref={indicatorRef}
          className="thesa-page-bar__indicator"
          aria-hidden="true"
        >
          <span ref={indicatorBodyRef} className="thesa-page-bar__indicator-body">
            <span ref={indicatorGlintRef} className="thesa-page-bar__indicator-glint" />
          </span>
        </span>
        {tokens.map((token) => {
          if (typeof token !== "number") {
            return (
              <span
                key={token}
                className="thesa-page-bar__ellipsis"
                aria-hidden="true"
              >
                &hellip;
              </span>
            );
          }

          const active = token === clampedPage;
          const cellKey = `page-${token}`;
          return (
            <button
              key={token}
              ref={(node) => {
                if (node) {
                  cellRefs.current.set(token, node);
                } else {
                  cellRefs.current.delete(token);
                }
              }}
              type="button"
              role="listitem"
              aria-label={`Page ${token}`}
              aria-current={active ? "page" : undefined}
              data-active={active ? "true" : "false"}
              className="thesa-page-bar__cell"
              onClick={() => handleSelect(token)}
              onPointerDown={(e) =>
                handleCellPointerDown(cellKey, cellRefs.current.get(token) ?? null, active, e)
              }
              onPointerUp={() =>
                animateDetent(cellKey, cellRefs.current.get(token) ?? null, false, active)
              }
              onPointerLeave={() =>
                animateDetent(cellKey, cellRefs.current.get(token) ?? null, false, active)
              }
              onPointerCancel={() =>
                animateDetent(cellKey, cellRefs.current.get(token) ?? null, false, active)
              }
            >
              <span className="thesa-page-bar__num">{token}</span>
            </button>
          );
        })}
      </div>

      <button
        ref={nextBtnRef}
        type="button"
        className="thesa-page-bar__nav"
        aria-label="Next page"
        disabled={isLast}
        onClick={() => {
          animateNavBounce("next", "click", isLast);
          handleSelect(clampedPage + 1);
        }}
        onPointerEnter={() => animateNavBounce("next", "enter", isLast)}
        onPointerLeave={() => animateNavBounce("next", "leave", isLast)}
        onPointerDown={(e) => {
          if (!isLast && e.button === 0) animateNavBounce("next", "down", false);
        }}
        onPointerCancel={() => animateNavBounce("next", "leave", isLast)}
      >
        {!compact ? <span className="thesa-page-bar__nav-label">Next</span> : null}
        <svg
          ref={nextChevronRef}
          className="thesa-page-bar__chevron"
          viewBox="0 0 16 16"
          width="14"
          height="14"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M6.25 3.75L10.5 8l-4.25 4.25"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </nav>
  );
}

export default PageBar;
