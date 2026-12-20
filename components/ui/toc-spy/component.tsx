"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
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

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface TocSpyItem {
  id: string;
  label: string;
  depth?: 1 | 2;
}

export interface TocSpyProps extends Omit<HTMLAttributes<HTMLElement>, "onSelect"> {
  ref?: Ref<HTMLElement>;
  items: ReadonlyArray<TocSpyItem>;
  activeId?: string;
  defaultActiveId?: string;
  onSelect?: (id: string) => void;
  title?: string;
  ariaLabel?: string;
  effect?: ReactNode;
}

export function TocSpy({
  ref,
  items,
  activeId,
  defaultActiveId,
  onSelect,
  title = "On this page",
  ariaLabel,
  effect,
  className,
  id,
  "aria-label": nativeAriaLabel,
  ...rest
}: TocSpyProps) {
  const generatedId = useId();
  const tocId = id ?? generatedId;

  const firstId = items[0]?.id ?? "";
  const isControlled = activeId !== undefined;
  const [internalActiveId, setInternalActiveId] = useState<string>(defaultActiveId ?? firstId);
  const currentActiveId = isControlled ? activeId : internalActiveId;

  const listRef = useRef<HTMLUListElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const beaconRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const labelRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const pillAnimRef = useRef<JSAnimation | null>(null);
  const beaconAnimRef = useRef<JSAnimation | null>(null);
  const beaconPulseRef = useRef<JSAnimation | null>(null);
  const hoverAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const hasInitializedRef = useRef<boolean>(false);

  const activeIndex = items.findIndex((item) => item.id === currentActiveId);

  const syncIndicators = useCallback(
    (shouldAnimate: boolean) => {
      const list = listRef.current;
      const pill = pillRef.current;
      const beacon = beaconRef.current;
      if (!list || !pill || !beacon) return;

      const activeBtn = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
      if (!activeBtn) {
        pill.style.opacity = "0";
        beacon.style.opacity = "0";
        return;
      }

      const listRect = list.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      const targetY = Math.round(btnRect.top - listRect.top);
      const targetH = Math.round(btnRect.height);
      const beaconY = Math.round(targetY + targetH / 2 - 4);

      pillAnimRef.current?.cancel();
      beaconAnimRef.current?.cancel();
      beaconPulseRef.current?.cancel();

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedRef.current) {
        pill.style.height = `${targetH}px`;
        pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
        pill.style.opacity = "1";
        beacon.style.transform = `translate3d(0, ${beaconY}px, 0)`;
        beacon.style.opacity = "1";
        hasInitializedRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      beacon.style.opacity = "1";

      pillAnimRef.current = animate(pill, {
        translateY: targetY,
        height: targetH,
        ease: spring({ stiffness: 420, damping: 28, mass: 0.84 }),
      });

      beaconAnimRef.current = animate(beacon, {
        translateY: beaconY,
        ease: spring({ stiffness: 460, damping: 24, mass: 0.72 }),
      });

      const dot = beacon.firstElementChild;
      if (dot instanceof HTMLElement) {
        beaconPulseRef.current = animate(dot, {
          scale: [0.8, 1.24, 1],
          duration: 340,
          ease: "out(3)",
          onComplete: () => {
            dot.style.transform = "";
          },
        });
      }
    },
    [activeIndex],
  );

  useIsomorphicLayoutEffect(() => {
    syncIndicators(true);
  }, [syncIndicators, items.length]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      syncIndicators(false);
    });
    observer.observe(list);
    for (const btn of itemRefs.current) {
      if (btn) observer.observe(btn);
    }

    return () => {
      observer.disconnect();
    };
  }, [items, syncIndicators]);

  useEffect(() => {
    const hoverMap = hoverAnimsRef.current;
    return () => {
      pillAnimRef.current?.cancel();
      beaconAnimRef.current?.cancel();
      beaconPulseRef.current?.cancel();
      hoverMap.forEach((anim) => anim.cancel());
      hoverMap.clear();
    };
  }, []);

  const nudgeLabel = useCallback((index: number, hovering: boolean) => {
    const label = labelRefs.current[index];
    if (!label) return;
    hoverAnimsRef.current.get(index)?.cancel();

    if (prefersReducedMotion()) {
      label.style.transform = "";
      return;
    }

    const anim = animate(label, {
      translateX: hovering ? 2 : 0,
      ease: spring({ stiffness: 480, damping: 26, mass: 0.7 }),
      onComplete: () => {
        if (!hovering) {
          label.style.transform = "";
        }
      },
    });
    hoverAnimsRef.current.set(index, anim);
  }, []);

  const selectByIndex = useCallback(
    (index: number, shouldFocus: boolean) => {
      const target = items[index];
      if (!target) return;
      if (!isControlled) {
        setInternalActiveId(target.id);
      }
      onSelect?.(target.id);
      if (shouldFocus) {
        itemRefs.current[index]?.focus();
      }
    },
    [isControlled, items, onSelect],
  );

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
      const len = items.length;
      if (len === 0) return;

      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          selectByIndex((index + 1) % len, true);
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          selectByIndex((index - 1 + len) % len, true);
          break;
        }
        case "Home": {
          event.preventDefault();
          selectByIndex(0, true);
          break;
        }
        case "End": {
          event.preventDefault();
          selectByIndex(len - 1, true);
          break;
        }
        default:
          break;
      }
    },
    [items.length, selectByIndex],
  );

  return (
    <nav
      ref={ref}
      id={tocId}
      aria-label={ariaLabel ?? nativeAriaLabel ?? title ?? "Table of contents"}
      className={cn("thesa-toc-spy", className)}
      data-state={activeIndex >= 0 ? "active" : "idle"}
      data-active-id={currentActiveId}
      {...rest}
    >
      {effect ? (
        <span className="thesa-toc-spy__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-toc-spy__body">
        {title ? <div className="thesa-toc-spy__title">{title}</div> : null}

        <ul ref={listRef} className="thesa-toc-spy__list">
          <span ref={pillRef} className="thesa-toc-spy__pill" aria-hidden="true" />
          <span ref={beaconRef} className="thesa-toc-spy__beacon" aria-hidden="true">
            <span className="thesa-toc-spy__beacon-orb" />
          </span>

          {items.map((item, index) => {
            const isActive = item.id === currentActiveId;
            const depth = item.depth ?? 1;
            const isTabbable = isActive || (activeIndex < 0 && index === 0);

            return (
              <li key={item.id} className="thesa-toc-spy__listitem">
                <button
                  ref={(node) => {
                    itemRefs.current[index] = node;
                  }}
                  type="button"
                  className="thesa-toc-spy__item"
                  aria-current={isActive ? "location" : undefined}
                  tabIndex={isTabbable ? 0 : -1}
                  data-active={isActive ? "true" : "false"}
                  data-depth={depth}
                  onClick={() => selectByIndex(index, false)}
                  onPointerEnter={() => nudgeLabel(index, true)}
                  onPointerLeave={() => nudgeLabel(index, false)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                >
                  <span
                    ref={(node) => {
                      labelRefs.current[index] = node;
                    }}
                    className="thesa-toc-spy__label"
                  >
                    {item.label}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </nav>
  );
}

export default TocSpy;
