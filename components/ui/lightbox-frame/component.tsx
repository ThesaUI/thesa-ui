"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface LightboxSlide {
  id: string;
  title: string;
  caption?: string;
  aspect?: string;
  visual: ReactNode;
}

export interface LightboxFrameProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  slides: ReadonlyArray<LightboxSlide>;
  activeIndex?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  inlinePreview?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (!target) return;
  if (typeof target === "function") {
    target(node);
  } else {
    target.current = node;
  }
}

function Chevron({ dir }: { dir: "left" | "right" }) {
  return (
    <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
      <path
        d={dir === "left" ? "M10 3.5L5.5 8L10 12.5" : "M6 3.5L10.5 8L6 12.5"}
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function LightboxFrame({
  slides,
  activeIndex,
  defaultIndex = 0,
  onIndexChange,
  open = false,
  onOpenChange,
  inlinePreview = false,
  effect,
  className,
  ref,
  ...rest
}: LightboxFrameProps) {
  const titleId = useId();
  const isControlled = activeIndex !== undefined;
  const [internalIndex, setInternalIndex] = useState(defaultIndex);
  const count = slides.length;
  const rawIndex = isControlled ? activeIndex : internalIndex;
  const index = count === 0 ? 0 : ((rawIndex % count) + count) % count;
  const slide = slides[index];

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const slideRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const captionRef = useRef<HTMLDivElement | null>(null);
  const counterRef = useRef<HTMLSpanElement | null>(null);
  const prevBtnRef = useRef<HTMLButtonElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const indicatorThumbRef = useRef<HTMLSpanElement | null>(null);
  const dotBtnRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const prevFocusRef = useRef<HTMLElement | null>(null);

  const prevIndexRef = useRef(index);
  const directionRef = useRef<1 | -1>(1);
  const animsRef = useRef<JSAnimation[]>([]);
  const slideAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const captionAnimRef = useRef<JSAnimation | null>(null);
  const counterAnimRef = useRef<JSAnimation | null>(null);
  const navAnimRef = useRef<JSAnimation | null>(null);
  const thumbAnimRef = useRef<JSAnimation | null>(null);
  const thumbInitializedRef = useRef(false);
  const mountedRef = useRef(false);

  const triggerNavBounce = useCallback((dir: -1 | 1) => {
    if (prefersReducedMotion()) return;
    const btn = dir === -1 ? prevBtnRef.current : nextBtnRef.current;
    if (!btn) return;
    navAnimRef.current?.cancel();
    navAnimRef.current = animate(btn, {
      scale: [0.9, 1.08, 1],
      translateX: [0, dir * 2.5, 0],
      ease: spring({ stiffness: 520, damping: 22, mass: 0.7 }),
      onComplete: () => {
        btn.style.transform = "";
      },
    });
  }, []);

  const triggerSheen = useCallback((delayMs = 0) => {
    const sheen = sheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = animate(sheen, {
      translateX: ["-125%", "145%"],
      opacity: [0, 0.92, 0],
      duration: 740,
      delay: delayMs,
      ease: "outCubic",
      onComplete: () => {
        sheen.style.opacity = "0";
        sheen.style.transform = "";
      },
    });
  }, []);

  const goTo = useCallback(
    (nextIndex: number) => {
      if (count === 0) return;
      const normalized = ((nextIndex % count) + count) % count;
      if (normalized === index) return;
      directionRef.current = normalized > index ? 1 : -1;
      if (!isControlled) setInternalIndex(normalized);
      onIndexChange?.(normalized);
    },
    [count, index, isControlled, onIndexChange],
  );

  const go = useCallback(
    (delta: number) => {
      if (count === 0) return;
      const dir: 1 | -1 = delta >= 0 ? 1 : -1;
      directionRef.current = dir;
      triggerNavBounce(dir);
      const next = (((index + delta) % count) + count) % count;
      if (!isControlled) setInternalIndex(next);
      onIndexChange?.(next);
    },
    [count, index, isControlled, onIndexChange, triggerNavBounce],
  );

  const cancelAnims = useCallback(() => {
    for (const a of animsRef.current) a.cancel();
    animsRef.current = [];
  }, []);

  const syncIndicatorThumb = useCallback(
    (immediate: boolean) => {
      const thumb = indicatorThumbRef.current;
      const targetBtn = dotBtnRefs.current.get(index);
      if (!thumb || !targetBtn) return;

      const x = targetBtn.offsetLeft;
      const w = targetBtn.offsetWidth;
      thumbAnimRef.current?.cancel();
      thumbAnimRef.current = null;

      if (immediate || prefersReducedMotion()) {
        thumb.style.width = `${w}px`;
        thumb.style.transform = `translate3d(${x}px, 0, 0)`;
        thumb.style.opacity = "1";
        return;
      }

      thumb.style.opacity = "1";
      thumbAnimRef.current = animate(thumb, {
        translateX: x,
        width: w,
        ease: spring({ stiffness: 420, damping: 28, mass: 0.78 }),
      });
    },
    [index],
  );

  const runOpen = useCallback(() => {
    cancelAnims();
    const frame = frameRef.current;
    const backdrop = backdropRef.current;
    if (prefersReducedMotion()) {
      if (frame) {
        frame.style.opacity = "1";
        frame.style.transform = "";
      }
      if (backdrop) backdrop.style.opacity = "1";
      syncIndicatorThumb(true);
      return;
    }
    if (backdrop) {
      animsRef.current.push(
        animate(backdrop, { opacity: [0, 1], duration: 260, ease: "out(2)" }),
      );
    }
    if (frame) {
      animsRef.current.push(
        animate(frame, {
          opacity: [0, 1],
          scale: [0.9, 1],
          translateY: [10, 0],
          ease: spring({ stiffness: 320, damping: 25, mass: 0.88 }),
          onComplete: () => {
            frame.style.transform = "";
          },
        }),
      );
    }
    triggerSheen(140);
    syncIndicatorThumb(true);
  }, [cancelAnims, triggerSheen, syncIndicatorThumb]);

  const runClose = useCallback(
    (done?: () => void) => {
      cancelAnims();
      const frame = frameRef.current;
      const backdrop = backdropRef.current;
      if (prefersReducedMotion() || !frame) {
        if (frame) frame.style.opacity = "0";
        if (backdrop) backdrop.style.opacity = "0";
        done?.();
        return;
      }
      if (backdrop) {
        animsRef.current.push(animate(backdrop, { opacity: 0, duration: 180, ease: "out(2)" }));
      }
      animsRef.current.push(
        animate(frame, {
          opacity: 0,
          scale: 0.94,
          translateY: 6,
          duration: 170,
          ease: "out(2)",
          onComplete: () => {
            frame.style.transform = "";
            done?.();
          },
        }),
      );
    },
    [cancelAnims],
  );

  useEffect(() => {
    if (inlinePreview) {
      const frame = frameRef.current;
      if (frame) {
        frame.style.opacity = "1";
      }
      return;
    }
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        prevFocusRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        dialog.showModal();
      }
      runOpen();
      mountedRef.current = true;
      return;
    }

    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }
    if (dialog.open) {
      runClose(() => {
        if (dialog.open) dialog.close();
        prevFocusRef.current?.focus({ preventScroll: true });
      });
    }
  }, [open, inlinePreview, runOpen, runClose]);

  // Sync gliding active indicator pill on index change and resize
  useEffect(() => {
    const immediate = !thumbInitializedRef.current;
    thumbInitializedRef.current = true;
    syncIndicatorThumb(immediate);

    const handleResize = () => syncIndicatorThumb(true);
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [syncIndicatorThumb, count, open]);

  // Rich directional cross-slide + arrival glass sheen + frosted caption glide
  useEffect(() => {
    if (prevIndexRef.current === index) return;
    prevIndexRef.current = index;
    const el = slideRef.current;
    const caption = captionRef.current;
    const counter = counterRef.current;
    if (!el || prefersReducedMotion()) return;

    slideAnimRef.current?.cancel();
    captionAnimRef.current?.cancel();
    counterAnimRef.current?.cancel();

    const dir = directionRef.current;
    slideAnimRef.current = animate(el, {
      translateX: [dir * 44, 0],
      opacity: [0, 1],
      scale: [0.95, 1],
      duration: 380,
      ease: "out(4)",
      onComplete: () => {
        el.style.transform = "";
      },
    });

    triggerSheen(40);

    if (caption) {
      captionAnimRef.current = animate(caption, {
        translateY: [10, 0],
        scale: [0.97, 1],
        opacity: [0, 1],
        duration: 320,
        delay: 65,
        ease: "out(3)",
        onComplete: () => {
          caption.style.transform = "";
        },
      });
    }

    if (counter) {
      counterAnimRef.current = animate(counter, {
        scale: [1, 1.09, 1],
        duration: 240,
        ease: "out(3)",
        onComplete: () => {
          counter.style.transform = "";
        },
      });
    }
  }, [index, triggerSheen]);

  useEffect(() => {
    return () => {
      cancelAnims();
      slideAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      captionAnimRef.current?.cancel();
      counterAnimRef.current?.cancel();
      navAnimRef.current?.cancel();
      thumbAnimRef.current?.cancel();
    };
  }, [cancelAnims]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      go(1);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      go(-1);
    }
  };

  const tabIdx = inlinePreview ? -1 : 0;

  const body = (
    <>
      <div
        ref={backdropRef}
        className="thesa-lightbox-frame__backdrop"
        aria-hidden="true"
        onPointerDown={() => onOpenChange?.(false)}
      />

      <div ref={frameRef} className="thesa-lightbox-frame__frame">
        {effect ? (
          <span className="thesa-lightbox-frame__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div className="thesa-lightbox-frame__topbar">
          <span ref={counterRef} className="thesa-lightbox-frame__counter" aria-live="polite">
            {count === 0 ? "0 / 0" : `${index + 1} / ${count}`}
          </span>
          {!inlinePreview ? (
            <button
              type="button"
              className="thesa-lightbox-frame__close"
              aria-label="Close preview"
              onClick={() => onOpenChange?.(false)}
            >
              <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
                <path
                  d="M4 4l8 8M12 4l-8 8"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                />
              </svg>
            </button>
          ) : null}
        </div>

        <div className="thesa-lightbox-frame__stage">
          <button
            ref={prevBtnRef}
            type="button"
            className="thesa-lightbox-frame__nav thesa-lightbox-frame__nav--prev"
            aria-label="Previous slide"
            tabIndex={tabIdx}
            onClick={() => go(-1)}
          >
            <Chevron dir="left" />
          </button>

          <div className="thesa-lightbox-frame__viewport">
            {slide ? (
              <div
                ref={slideRef}
                key={slide.id}
                className="thesa-lightbox-frame__slide"
                style={slide.aspect ? { aspectRatio: slide.aspect } : undefined}
              >
                {slide.visual}
              </div>
            ) : null}
            <span ref={sheenRef} className="thesa-lightbox-frame__sheen" aria-hidden="true" />
          </div>

          <button
            ref={nextBtnRef}
            type="button"
            className="thesa-lightbox-frame__nav thesa-lightbox-frame__nav--next"
            aria-label="Next slide"
            tabIndex={tabIdx}
            onClick={() => go(1)}
          >
            <Chevron dir="right" />
          </button>
        </div>

        <div className="thesa-lightbox-frame__footer">
          {slide ? (
            <div ref={captionRef} className="thesa-lightbox-frame__caption">
              <span id={titleId} className="thesa-lightbox-frame__title">
                {slide.title}
              </span>
              {slide.caption ? (
                <span className="thesa-lightbox-frame__caption-text">{slide.caption}</span>
              ) : null}
            </div>
          ) : null}

          {count > 1 ? (
            <div
              className="thesa-lightbox-frame__indicators"
              role="tablist"
              aria-label="Slide selector"
            >
              <span
                ref={indicatorThumbRef}
                className="thesa-lightbox-frame__indicator-thumb"
                aria-hidden="true"
              />
              {slides.map((item, idx) => {
                const isActive = idx === index;
                return (
                  <button
                    key={item.id}
                    ref={(node) => {
                      if (node) dotBtnRefs.current.set(idx, node);
                      else dotBtnRefs.current.delete(idx);
                    }}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    aria-label={`Go to slide ${idx + 1}: ${item.title}`}
                    tabIndex={tabIdx}
                    data-active={isActive ? "true" : "false"}
                    className="thesa-lightbox-frame__indicator"
                    onClick={() => goTo(idx)}
                  >
                    <span className="thesa-lightbox-frame__indicator-dot" aria-hidden="true" />
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>
      </div>
    </>
  );

  const state = inlinePreview || open ? "open" : "closed";

  if (inlinePreview) {
    return (
      <section
        ref={(node) => assignRef(ref, node)}
        aria-roledescription="carousel"
        aria-label="Media preview"
        data-state={state}
        data-preview="inline"
        className={cn("thesa-lightbox-frame", "thesa-lightbox-frame--inline", className)}
        onKeyDown={handleKeyDown}
        {...rest}
      >
        {body}
      </section>
    );
  }

  return (
    <dialog
      ref={(node) => {
        dialogRef.current = node;
        assignRef(ref, node);
      }}
      aria-labelledby={titleId}
      data-state={state}
      className={cn("thesa-lightbox-frame", className)}
      onKeyDown={handleKeyDown}
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange?.(false);
      }}
      {...rest}
    >
      {body}
    </dialog>
  );
}

export default LightboxFrame;
