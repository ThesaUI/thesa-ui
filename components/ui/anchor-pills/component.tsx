"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface AnchorPillItem {
  id: string;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface AnchorPillsProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  items: ReadonlyArray<AnchorPillItem>;
  value?: string | string[];
  defaultValue?: string | string[];
  multiple?: boolean;
  onValueChange?: (val: string | string[]) => void;
  ariaLabel?: string;
  effect?: ReactNode;
}

const STAR_BURST_VECTORS: ReadonlyArray<{ x: number; y: number; rot: number; tone: number }> = [
  { x: -18, y: -15, rot: -40, tone: 0 },
  { x: 18, y: -16, rot: 45, tone: 1 },
  { x: -16, y: 15, rot: 35, tone: 2 },
  { x: 19, y: 14, rot: -35, tone: 3 },
];

function toSelectedSet(val: string | string[] | undefined, multiple: boolean): Set<string> {
  if (val === undefined) return new Set();
  if (Array.isArray(val)) {
    if (multiple) return new Set(val);
    return val[0] ? new Set([val[0]]) : new Set();
  }
  return val ? new Set([val]) : new Set();
}

export function AnchorPills({
  ref,
  items,
  value,
  defaultValue,
  multiple = false,
  onValueChange,
  ariaLabel,
  effect,
  className,
  id,
  "aria-label": nativeAriaLabel,
  ...rest
}: AnchorPillsProps) {
  const generatedId = useId();
  const railId = id ?? generatedId;

  const firstEnabledId = items.find((item) => !item.disabled)?.id ?? "";
  const isControlled = value !== undefined;

  const [internalValue, setInternalValue] = useState<string | string[]>(() => {
    if (defaultValue !== undefined) return defaultValue;
    return multiple ? (firstEnabledId ? [firstEnabledId] : []) : firstEnabledId;
  });

  const currentValue = isControlled ? value : internalValue;
  const selectedSet = useMemo(
    () => toSelectedSet(currentValue, multiple),
    [currentValue, multiple],
  );

  const singleActiveId = useMemo(() => {
    if (multiple) return "";
    if (typeof currentValue === "string") return currentValue;
    return currentValue[0] ?? "";
  }, [currentValue, multiple]);

  const activeSingleIndex = multiple
    ? -1
    : items.findIndex((item) => item.id === singleActiveId);
  const firstEnabledIndex = items.findIndex((item) => !item.disabled);

  const scrollerRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const gliderSheenRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const shimmerRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const checkPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const sparkRefs = useRef<Map<number, Array<SVGSVGElement | null>>>(new Map());

  const mountAnimRef = useRef<JSAnimation | null>(null);
  const pillAnimRef = useRef<JSAnimation | null>(null);
  const gliderSheenAnimRef = useRef<JSAnimation | null>(null);
  const itemAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const shimmerAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const checkAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const sparkAnimsRef = useRef<Map<number, JSAnimation[]>>(new Map());
  const hasInitializedPillRef = useRef<boolean>(false);

  const [fadeLeft, setFadeLeft] = useState<boolean>(false);
  const [fadeRight, setFadeRight] = useState<boolean>(false);

  const updateScrollFades = useCallback(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const maxScroll = scroller.scrollWidth - scroller.clientWidth;
    setFadeLeft(scroller.scrollLeft > 4);
    setFadeRight(maxScroll - scroller.scrollLeft > 4);
  }, []);

  const sweepGliderSheen = useCallback(() => {
    const sheen = gliderSheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    gliderSheenAnimRef.current?.cancel();
    gliderSheenAnimRef.current = animate(sheen, {
      translateX: ["-135%", "220%"],
      opacity: [0, 0.95, 0],
      duration: 520,
      delay: 70,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.transform = "";
        sheen.style.opacity = "0";
      },
    });
  }, []);

  const syncSinglePill = useCallback(
    (shouldAnimate: boolean) => {
      const pill = pillRef.current;
      if (!pill || multiple) return;

      const activeBtn = activeSingleIndex >= 0 ? itemRefs.current[activeSingleIndex] : null;
      if (!activeBtn) {
        pill.style.opacity = "0";
        return;
      }

      const targetX = Math.round(activeBtn.offsetLeft);
      const targetW = Math.round(activeBtn.offsetWidth);

      pillAnimRef.current?.cancel();
      pillAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedPillRef.current) {
        pill.style.width = `${targetW}px`;
        pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
        pill.style.opacity = "1";
        hasInitializedPillRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      pill.style.width = `${targetW}px`;
      pillAnimRef.current = animate(pill, {
        translateX: targetX,
        ease: spring({ stiffness: 450, damping: 28, mass: 0.82 }),
        onComplete: () => {
          pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
      sweepGliderSheen();
    },
    [activeSingleIndex, multiple, sweepGliderSheen],
  );

  // Staggered mount entrance (StrictMode-safe: always restores opacity & transform on cleanup)
  useEffect(() => {
    const nodes = itemRefs.current.filter((n): n is HTMLButtonElement => n !== null);
    if (nodes.length === 0) return;

    if (prefersReducedMotion()) {
      for (const n of nodes) {
        n.style.opacity = "";
        n.style.transform = "";
      }
      return;
    }

    mountAnimRef.current?.cancel();
    mountAnimRef.current = animate(nodes, {
      opacity: [0, 1],
      translateY: [6, 0],
      scale: [0.96, 1],
      duration: 340,
      delay: stagger(32),
      ease: "out(3)",
      onComplete: () => {
        for (const n of nodes) {
          n.style.transform = "";
          n.style.opacity = "";
        }
      },
    });

    return () => {
      mountAnimRef.current?.cancel();
      mountAnimRef.current = null;
      for (const n of nodes) {
        n.style.transform = "";
        n.style.opacity = "";
      }
    };
  }, []);

  useIsomorphicLayoutEffect(() => {
    syncSinglePill(true);
    updateScrollFades();
  }, [syncSinglePill, updateScrollFades, items.length]);

  useEffect(() => {
    const scroller = scrollerRef.current;
    const track = trackRef.current;
    if (!scroller || !track) return;

    const handleScroll = () => updateScrollFades();
    scroller.addEventListener("scroll", handleScroll, { passive: true });

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(() => {
        syncSinglePill(false);
        updateScrollFades();
      });
      observer.observe(scroller);
      observer.observe(track);
      for (const btn of itemRefs.current) {
        if (btn) observer.observe(btn);
      }
    }

    return () => {
      scroller.removeEventListener("scroll", handleScroll);
      observer?.disconnect();
    };
  }, [items, syncSinglePill, updateScrollFades]);

  useEffect(() => {
    const itemMap = itemAnimsRef.current;
    const shimmerMap = shimmerAnimsRef.current;
    const checkMap = checkAnimsRef.current;
    const sparkMap = sparkAnimsRef.current;
    return () => {
      mountAnimRef.current?.cancel();
      pillAnimRef.current?.cancel();
      gliderSheenAnimRef.current?.cancel();
      itemMap.forEach((anim) => anim.cancel());
      itemMap.clear();
      shimmerMap.forEach((anim) => anim.cancel());
      shimmerMap.clear();
      checkMap.forEach((anim) => anim.cancel());
      checkMap.clear();
      sparkMap.forEach((list) => list.forEach((a) => a.cancel()));
      sparkMap.clear();
    };
  }, []);

  const triggerMultiPop = useCallback((index: number, turningOn: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = itemRefs.current[index];
    if (btn) {
      itemAnimsRef.current.get(index)?.cancel();
      const anim = animate(btn, {
        scale: turningOn ? [0.93, 1.06, 1] : [0.96, 1],
        ease: spring({ stiffness: 520, damping: 21, mass: 0.74 }),
        onComplete: () => {
          btn.style.transform = "";
        },
      });
      itemAnimsRef.current.set(index, anim);
    }

    if (!turningOn) return;

    // Diagonal shimmer sheen sweep
    const shimmer = shimmerRefs.current[index];
    if (shimmer) {
      shimmerAnimsRef.current.get(index)?.cancel();
      const sAnim = animate(shimmer, {
        translateX: ["-135%", "190%"],
        opacity: [0, 0.94, 0],
        duration: 480,
        ease: "out(2)",
        onComplete: () => {
          shimmer.style.transform = "";
          shimmer.style.opacity = "0";
        },
      });
      shimmerAnimsRef.current.set(index, sAnim);
    }

    // 4-star mini starlight sparkle burst around toggled pill
    const sparks = sparkRefs.current.get(index) ?? [];
    const existingSparks = sparkAnimsRef.current.get(index);
    if (existingSparks) {
      for (const a of existingSparks) a.cancel();
    }
    const nextSparks: JSAnimation[] = [];
    sparks.forEach((sparkEl, sIdx) => {
      const vec = STAR_BURST_VECTORS[sIdx];
      if (!sparkEl || !vec) return;
      nextSparks.push(
        animate(sparkEl, {
          translateX: [0, vec.x],
          translateY: [0, vec.y],
          scale: [0.25, 1.15, 0],
          rotate: [0, vec.rot],
          opacity: [0, 1, 0],
          duration: 520,
          delay: sIdx * 24,
          ease: "out(3)",
          onComplete: () => {
            sparkEl.style.transform = "";
            sparkEl.style.opacity = "0";
          },
        }),
      );
    });
    sparkAnimsRef.current.set(index, nextSparks);

    // Draw 1:1 mini checkmark via createDrawable on next frame after mount
    window.requestAnimationFrame(() => {
      const checkPath = checkPathRefs.current[index];
      if (!checkPath) return;
      checkAnimsRef.current.get(index)?.cancel();
      const drawables = createDrawable(checkPath, 0, 0);
      const cAnim = animate(drawables, {
        draw: "0 1",
        duration: 280,
        ease: "out(3)",
      });
      checkAnimsRef.current.set(index, cAnim);
    });
  }, []);

  const triggerDetent = useCallback((index: number, pressed: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = itemRefs.current[index];
    if (!btn) return;
    itemAnimsRef.current.get(index)?.cancel();
    const anim = pressed
      ? animate(btn, {
          scale: 0.96,
          duration: 70,
          ease: "outQuad",
        })
      : animate(btn, {
          scale: 1,
          ease: spring({ stiffness: 540, damping: 24, mass: 0.78 }),
          onComplete: () => {
            btn.style.transform = "";
          },
        });
    itemAnimsRef.current.set(index, anim);
  }, []);

  const activateIndex = useCallback(
    (index: number) => {
      const target = items[index];
      if (!target || target.disabled) return;

      if (multiple) {
        const nextSet = new Set(selectedSet);
        const turningOn = !nextSet.has(target.id);
        if (turningOn) {
          nextSet.add(target.id);
        } else {
          nextSet.delete(target.id);
        }
        const nextArr = items.filter((item) => nextSet.has(item.id)).map((item) => item.id);
        if (!isControlled) {
          setInternalValue(nextArr);
        }
        triggerMultiPop(index, turningOn);
        onValueChange?.(nextArr);
        return;
      }

      if (!isControlled) {
        setInternalValue(target.id);
      }
      if (target.id !== singleActiveId) {
        onValueChange?.(target.id);
      }
    },
    [isControlled, items, multiple, onValueChange, selectedSet, singleActiveId, triggerMultiPop],
  );

  const findEnabledFrom = useCallback(
    (startIndex: number, step: 1 | -1): number => {
      const len = items.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const candidate = (startIndex + i * step + len) % len;
        if (!items[candidate]?.disabled) return candidate;
      }
      return -1;
    },
    [items],
  );

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
      switch (event.key) {
        case "ArrowRight": {
          event.preventDefault();
          const next = findEnabledFrom(index + 1, 1);
          if (next >= 0) {
            itemRefs.current[next]?.focus();
            if (!multiple) activateIndex(next);
          }
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          const prev = findEnabledFrom(index - 1, -1);
          if (prev >= 0) {
            itemRefs.current[prev]?.focus();
            if (!multiple) activateIndex(prev);
          }
          break;
        }
        case "Home": {
          event.preventDefault();
          const first = findEnabledFrom(0, 1);
          if (first >= 0) {
            itemRefs.current[first]?.focus();
            if (!multiple) activateIndex(first);
          }
          break;
        }
        case "End": {
          event.preventDefault();
          const last = findEnabledFrom(items.length - 1, -1);
          if (last >= 0) {
            itemRefs.current[last]?.focus();
            if (!multiple) activateIndex(last);
          }
          break;
        }
        default:
          break;
      }
    },
    [activateIndex, findEnabledFrom, items.length, multiple],
  );

  const handlePointerDown = (
    index: number,
    disabled: boolean | undefined,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!disabled && event.button === 0) {
      triggerDetent(index, true);
    }
  };

  return (
    <div
      ref={ref}
      id={railId}
      role={multiple ? "group" : "radiogroup"}
      aria-label={ariaLabel ?? nativeAriaLabel ?? "Category filter pills"}
      className={cn("thesa-anchor-pills", className)}
      data-mode={multiple ? "multiple" : "single"}
      data-state={selectedSet.size > 0 ? "selected" : "idle"}
      data-fade-left={fadeLeft ? "true" : "false"}
      data-fade-right={fadeRight ? "true" : "false"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-anchor-pills__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div ref={scrollerRef} className="thesa-anchor-pills__scroller">
        <div ref={trackRef} className="thesa-anchor-pills__track">
          {!multiple ? (
            <span ref={pillRef} className="thesa-anchor-pills__glider" aria-hidden="true">
              <span className="thesa-anchor-pills__shimmer-clip">
                <span ref={gliderSheenRef} className="thesa-anchor-pills__glider-sheen" />
              </span>
            </span>
          ) : null}

          {items.map((item, index) => {
            const isSelected = selectedSet.has(item.id);
            const isTabbable = multiple
              ? !item.disabled
              : !item.disabled &&
                (isSelected || (activeSingleIndex < 0 && index === firstEnabledIndex));

            return (
              <div key={item.id} className="thesa-anchor-pills__slot">
                {multiple ? (
                  <span className="thesa-anchor-pills__sparks" aria-hidden="true">
                    {STAR_BURST_VECTORS.map((vec, sIdx) => (
                      <svg
                        key={sIdx}
                        ref={(node) => {
                          const list = sparkRefs.current.get(index) ?? [];
                          list[sIdx] = node;
                          sparkRefs.current.set(index, list);
                        }}
                        className="thesa-anchor-pills__spark"
                        data-tone={vec.tone}
                        width="10"
                        height="10"
                        viewBox="0 0 10 10"
                        fill="none"
                      >
                        <path
                          d="M5 0.5L6.1 3.9L9.5 5L6.1 6.1L5 9.5L3.9 6.1L0.5 5L3.9 3.9L5 0.5Z"
                          fill="currentColor"
                        />
                      </svg>
                    ))}
                  </span>
                ) : null}

                <button
                  ref={(node) => {
                    itemRefs.current[index] = node;
                  }}
                  type="button"
                  role={multiple ? undefined : "radio"}
                  aria-checked={multiple ? undefined : isSelected}
                  aria-pressed={multiple ? isSelected : undefined}
                  disabled={item.disabled}
                  tabIndex={isTabbable ? 0 : -1}
                  className="thesa-anchor-pills__item"
                  data-active={isSelected ? "true" : "false"}
                  data-disabled={item.disabled ? "true" : undefined}
                  onClick={() => activateIndex(index)}
                  onPointerDown={(e) => handlePointerDown(index, item.disabled, e)}
                  onPointerUp={() => triggerDetent(index, false)}
                  onPointerLeave={() => triggerDetent(index, false)}
                  onPointerCancel={() => triggerDetent(index, false)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                >
                  {multiple ? (
                    <span className="thesa-anchor-pills__shimmer-clip" aria-hidden="true">
                      <span
                        ref={(node) => {
                          shimmerRefs.current[index] = node;
                        }}
                        className="thesa-anchor-pills__shimmer"
                      />
                    </span>
                  ) : null}

                  {multiple && isSelected ? (
                    <svg
                      className="thesa-anchor-pills__check"
                      width="12"
                      height="12"
                      viewBox="0 0 12 12"
                      fill="none"
                      aria-hidden="true"
                    >
                      <path
                        ref={(node) => {
                          checkPathRefs.current[index] = node;
                        }}
                        d="M2.5 6.3L4.9 8.7L9.5 3.5"
                        stroke="currentColor"
                        strokeWidth="1.75"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  ) : null}

                  <span className="thesa-anchor-pills__label">{item.label}</span>
                  {item.count !== undefined ? (
                    <span className="thesa-anchor-pills__count">{item.count}</span>
                  ) : null}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export default AnchorPills;
