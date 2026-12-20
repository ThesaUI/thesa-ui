"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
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

export interface SlideDeckItem {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  visual: ReactNode;
}

export interface SlideDeckProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  slides: ReadonlyArray<SlideDeckItem>;
  activeIndex?: number;
  defaultIndex?: number;
  onIndexChange?: (idx: number) => void;
  loop?: boolean;
  effect?: ReactNode;
}

const SWIPE_THRESHOLD_PX = 42;

export function SlideDeck({
  ref,
  slides,
  activeIndex,
  defaultIndex = 0,
  onIndexChange,
  loop = true,
  effect,
  className,
  "aria-label": ariaLabel = "Slide deck",
  ...rest
}: SlideDeckProps) {
  const count = slides.length;
  const clampIndex = useCallback(
    (idx: number): number => {
      if (count <= 0) return 0;
      if (loop) {
        return ((idx % count) + count) % count;
      }
      return Math.max(0, Math.min(count - 1, idx));
    },
    [count, loop],
  );

  const isControlled = activeIndex !== undefined;
  const [internalIndex, setInternalIndex] = useState<number>(() => clampIndex(defaultIndex));
  const [isSwiping, setIsSwiping] = useState<boolean>(false);

  const currentIndex = clampIndex(isControlled ? activeIndex : internalIndex);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const prevChevronRef = useRef<SVGSVGElement | null>(null);
  const nextChevronRef = useRef<SVGSVGElement | null>(null);
  const dotRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dotGliderRef = useRef<HTMLSpanElement | null>(null);

  const trackAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const dotGliderAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);

  const hasInitializedTrackRef = useRef<boolean>(false);
  const hasInitializedDotsRef = useRef<boolean>(false);
  const viewportWidthRef = useRef<number>(0);

  const swipeRef = useRef<{
    pointerId: number;
    startX: number;
    baseTranslateX: number;
    deltaX: number;
  } | null>(null);

  const goTo = useCallback(
    (nextRaw: number) => {
      if (count <= 0) return;
      const next = clampIndex(nextRaw);
      if (next === currentIndex) return;
      if (!isControlled) {
        setInternalIndex(next);
      }
      onIndexChange?.(next);
    },
    [clampIndex, count, currentIndex, isControlled, onIndexChange],
  );

  const bounceChevron = useCallback((el: SVGSVGElement | null, dir: -1 | 1) => {
    if (!el || prefersReducedMotion()) return;
    chevronAnimRef.current?.cancel();
    chevronAnimRef.current = animate(el, {
      translateX: [0, dir * 3, 0],
      duration: 240,
      ease: "out(2)",
      onComplete: () => {
        el.style.transform = "";
      },
    });
  }, []);

  const sweepSheen = useCallback(() => {
    const sheen = sheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = animate(sheen, {
      translateX: ["-135%", "225%"],
      opacity: [0, 0.72, 0],
      duration: 540,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.transform = "";
        sheen.style.opacity = "0";
      },
    });
  }, []);

  const syncTrack = useCallback(
    (shouldAnimate: boolean) => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track) return;

      const width = viewport.clientWidth;
      viewportWidthRef.current = width;
      const targetX = -Math.round(currentIndex * width);

      trackAnimRef.current?.cancel();
      trackAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedTrackRef.current) {
        track.style.transform = `translate3d(${targetX}px, 0, 0)`;
        hasInitializedTrackRef.current = true;
        return;
      }

      trackAnimRef.current = animate(track, {
        translateX: targetX,
        ease: spring({ stiffness: 360, damping: 32, mass: 0.9 }),
        onComplete: () => {
          track.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
      sweepSheen();
    },
    [currentIndex, sweepSheen],
  );

  const syncDotGlider = useCallback(
    (shouldAnimate: boolean) => {
      const glider = dotGliderRef.current;
      const activeDot = dotRefs.current[currentIndex];
      if (!glider || !activeDot) return;

      const targetX = Math.round(activeDot.offsetLeft);
      const targetW = Math.round(activeDot.offsetWidth);

      dotGliderAnimRef.current?.cancel();
      dotGliderAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedDotsRef.current) {
        glider.style.width = `${targetW}px`;
        glider.style.transform = `translate3d(${targetX}px, 0, 0)`;
        glider.style.opacity = "1";
        hasInitializedDotsRef.current = true;
        return;
      }

      glider.style.opacity = "1";
      glider.style.width = `${targetW}px`;
      dotGliderAnimRef.current = animate(glider, {
        translateX: targetX,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.8 }),
        onComplete: () => {
          glider.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
    },
    [currentIndex],
  );

  useIsomorphicLayoutEffect(() => {
    syncTrack(true);
    syncDotGlider(true);
    return () => {
      trackAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      dotGliderAnimRef.current?.cancel();
      chevronAnimRef.current?.cancel();
      if (sheenRef.current) {
        sheenRef.current.style.opacity = "0";
        sheenRef.current.style.transform = "";
      }
    };
  }, [syncTrack, syncDotGlider]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      syncTrack(false);
      syncDotGlider(false);
    });
    ro.observe(viewport);
    return () => ro.disconnect();
  }, [syncDotGlider, syncTrack]);

  const handleViewportPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0 || count <= 1) return;
      const viewport = viewportRef.current;
      if (!viewport) return;

      trackAnimRef.current?.cancel();
      const width = viewport.clientWidth;
      viewportWidthRef.current = width;

      swipeRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        baseTranslateX: -Math.round(currentIndex * width),
        deltaX: 0,
      };
      setIsSwiping(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [count, currentIndex],
  );

  const handleViewportPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const swipe = swipeRef.current;
      const track = trackRef.current;
      if (!swipe || !track || swipe.pointerId !== event.pointerId) return;

      let deltaX = event.clientX - swipe.startX;
      if (!loop) {
        if ((currentIndex === 0 && deltaX > 0) || (currentIndex === count - 1 && deltaX < 0)) {
          deltaX *= 0.28;
        }
      }
      swipe.deltaX = deltaX;
      const nextX = Math.round(swipe.baseTranslateX + deltaX);
      track.style.transform = `translate3d(${nextX}px, 0, 0)`;
    },
    [count, currentIndex, loop],
  );

  const endSwipe = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const swipe = swipeRef.current;
      if (!swipe || swipe.pointerId !== event.pointerId) return;
      swipeRef.current = null;
      setIsSwiping(false);

      if (event.currentTarget.hasPointerCapture(event.pointerId)) {
        event.currentTarget.releasePointerCapture(event.pointerId);
      }

      if (swipe.deltaX <= -SWIPE_THRESHOLD_PX) {
        const next = clampIndex(currentIndex + 1);
        if (next !== currentIndex) {
          goTo(next);
          return;
        }
      } else if (swipe.deltaX >= SWIPE_THRESHOLD_PX) {
        const prev = clampIndex(currentIndex - 1);
        if (prev !== currentIndex) {
          goTo(prev);
          return;
        }
      }

      syncTrack(true);
    },
    [clampIndex, currentIndex, goTo, syncTrack],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      if (count <= 1) return;
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        goTo(currentIndex - 1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        goTo(currentIndex + 1);
      } else if (event.key === "Home") {
        event.preventDefault();
        goTo(0);
      } else if (event.key === "End") {
        event.preventDefault();
        goTo(count - 1);
      }
    },
    [count, currentIndex, goTo],
  );

  const canPrev = count > 1 && (loop || currentIndex > 0);
  const canNext = count > 1 && (loop || currentIndex < count - 1);
  const activeSlide = slides[currentIndex];

  return (
    <div
      ref={ref}
      role="region"
      aria-roledescription="carousel"
      aria-label={ariaLabel}
      data-state={isSwiping ? "swiping" : "idle"}
      data-index={currentIndex}
      className={cn("thesa-slide-deck", className)}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {effect ? (
        <span className="thesa-slide-deck__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-slide-deck__stage">
        <div
          ref={viewportRef}
          className="thesa-slide-deck__viewport"
          onPointerDown={handleViewportPointerDown}
          onPointerMove={handleViewportPointerMove}
          onPointerUp={endSwipe}
          onPointerCancel={endSwipe}
        >
          <span ref={sheenRef} className="thesa-slide-deck__sheen" aria-hidden="true" />
          <div ref={trackRef} className="thesa-slide-deck__track">
            {slides.map((slide, idx) => (
              <div
                key={slide.id}
                role="group"
                aria-roledescription="slide"
                aria-label={`${idx + 1} of ${count}: ${slide.title}`}
                aria-hidden={idx !== currentIndex}
                className="thesa-slide-deck__slide"
              >
                <div className="thesa-slide-deck__visual">{slide.visual}</div>
              </div>
            ))}
          </div>
        </div>

        <button
          type="button"
          className="thesa-slide-deck__nav thesa-slide-deck__nav--prev"
          aria-label="Previous slide"
          disabled={!canPrev}
          onClick={() => {
            bounceChevron(prevChevronRef.current, -1);
            goTo(currentIndex - 1);
          }}
        >
          <svg
            ref={prevChevronRef}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M9.75 3.75L5.5 8L9.75 12.25"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <button
          type="button"
          className="thesa-slide-deck__nav thesa-slide-deck__nav--next"
          aria-label="Next slide"
          disabled={!canNext}
          onClick={() => {
            bounceChevron(nextChevronRef.current, 1);
            goTo(currentIndex + 1);
          }}
        >
          <svg
            ref={nextChevronRef}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6.25 3.75L10.5 8L6.25 12.25"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      <div className="thesa-slide-deck__footer">
        <div className="thesa-slide-deck__meta">
          <div className="thesa-slide-deck__title-row">
            <span className="thesa-slide-deck__title">{activeSlide?.title ?? ""}</span>
            {activeSlide?.badge ? (
              <span className="thesa-slide-deck__badge">{activeSlide.badge}</span>
            ) : null}
          </div>
          {activeSlide?.subtitle ? (
            <span className="thesa-slide-deck__subtitle">{activeSlide.subtitle}</span>
          ) : null}
        </div>

        {count > 1 ? (
          <div className="thesa-slide-deck__dots" role="tablist" aria-label="Slide selector">
            <span ref={dotGliderRef} className="thesa-slide-deck__dot-glider" aria-hidden="true" />
            {slides.map((slide, idx) => {
              const active = idx === currentIndex;
              return (
                <button
                  key={slide.id}
                  ref={(node) => {
                    dotRefs.current[idx] = node;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`Go to slide ${idx + 1}: ${slide.title}`}
                  data-active={active ? "true" : "false"}
                  className="thesa-slide-deck__dot"
                  onClick={() => goTo(idx)}
                >
                  <span className="thesa-slide-deck__dot-core" aria-hidden="true" />
                </button>
              );
            })}
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default SlideDeck;
