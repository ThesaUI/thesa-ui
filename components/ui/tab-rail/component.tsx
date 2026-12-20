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

export type TabRailVariant = "pill" | "floating";

export interface TabRailItem {
  value: string;
  label: string;
  badge?: string;
  content: ReactNode;
  disabled?: boolean;
}

export interface TabRailProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  items: ReadonlyArray<TabRailItem>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  variant?: TabRailVariant;
  effect?: ReactNode;
}

export function TabRail({
  ref,
  items,
  value,
  defaultValue,
  onValueChange,
  variant = "pill",
  effect,
  className,
  id,
  ...rest
}: TabRailProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;

  const firstEnabledValue = items.find((item) => !item.disabled)?.value ?? "";
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(
    defaultValue ?? firstEnabledValue,
  );
  const currentValue = isControlled ? value : internalValue;

  const activeIndex = items.findIndex((item) => item.value === currentValue);
  const firstEnabledIndex = items.findIndex((item) => !item.disabled);
  const activeItem = activeIndex >= 0 ? items[activeIndex] : undefined;

  const [direction, setDirection] = useState<"forward" | "backward">("forward");

  const listRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const panelContentRef = useRef<HTMLDivElement | null>(null);

  const indicatorAnimRef = useRef<JSAnimation | null>(null);
  const panelAnimRef = useRef<JSAnimation | null>(null);
  const tabPressAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const hasInitializedRef = useRef<boolean>(false);
  const prevIndexRef = useRef<number>(activeIndex);

  const syncIndicator = useCallback(
    (shouldAnimate: boolean) => {
      const indicator = indicatorRef.current;
      if (!indicator) return;

      const activeTab = activeIndex >= 0 ? tabRefs.current[activeIndex] : null;
      if (!activeTab) {
        indicator.style.opacity = "0";
        return;
      }

      const targetX = Math.round(activeTab.offsetLeft);
      const targetWidth = Math.round(activeTab.offsetWidth);

      indicatorAnimRef.current?.cancel();
      indicatorAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedRef.current) {
        indicator.style.transition = "none";
        indicator.style.width = `${targetWidth}px`;
        indicator.style.opacity = "1";
        indicator.style.transform = `translate3d(${targetX}px, 0, 0)`;
        hasInitializedRef.current = true;
        return;
      }

      indicator.style.transition = "";
      indicator.style.width = `${targetWidth}px`;
      indicator.style.opacity = "1";
      indicatorAnimRef.current = animate(indicator, {
        translateX: targetX,
        ease: spring({ stiffness: 430, damping: 28, mass: 0.86 }),
        onComplete: () => {
          indicator.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
    },
    [activeIndex],
  );

  // Glide pixel-perfect sculpted capsule on tab or variant change
  useIsomorphicLayoutEffect(() => {
    syncIndicator(true);
  }, [syncIndicator, variant, items.length]);

  // Directional horizontal slide + subtle scale-fade for tabpanel content
  useIsomorphicLayoutEffect(() => {
    const prevIdx = prevIndexRef.current;
    if (prevIdx === activeIndex) return;

    const dirSign = activeIndex >= prevIdx ? 1 : -1;
    setDirection(dirSign > 0 ? "forward" : "backward");
    prevIndexRef.current = activeIndex;

    const panelInner = panelContentRef.current;
    if (prefersReducedMotion() || !panelInner) return;

    panelAnimRef.current?.cancel();
    panelAnimRef.current = animate(panelInner, {
      translateX: [dirSign * 22, 0],
      scale: [0.985, 1],
      opacity: [0, 1],
      duration: 280,
      ease: "outExpo",
      onComplete: () => {
        panelInner.style.transform = "";
      },
    });
  }, [activeIndex]);

  // Dynamically match exact integer pixel width on ResizeObserver updates
  useEffect(() => {
    const listEl = listRef.current;
    if (!listEl || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      syncIndicator(false);
    });

    observer.observe(listEl);
    for (const tabEl of tabRefs.current) {
      if (tabEl) observer.observe(tabEl);
    }

    return () => {
      observer.disconnect();
    };
  }, [items, syncIndicator]);

  // Cleanup animations on unmount
  useEffect(() => {
    const tabAnims = tabPressAnimsRef.current;
    return () => {
      indicatorAnimRef.current?.cancel();
      indicatorAnimRef.current = null;
      panelAnimRef.current?.cancel();
      panelAnimRef.current = null;
      tabAnims.forEach((anim) => anim.cancel());
      tabAnims.clear();
    };
  }, []);

  const animateTabPress = useCallback((index: number, pressed: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = tabRefs.current[index];
    if (!btn) return;
    tabPressAnimsRef.current.get(index)?.cancel();
    const anim = pressed
      ? animate(btn, {
          scale: 0.965,
          duration: 70,
          ease: "outQuad",
        })
      : animate(btn, {
          scale: 1,
          ease: spring({ stiffness: 520, damping: 24, mass: 0.78 }),
          onComplete: () => {
            btn.style.transform = "";
          },
        });
    tabPressAnimsRef.current.set(index, anim);
  }, []);

  const selectByIndex = useCallback(
    (index: number, shouldFocus: boolean) => {
      const target = items[index];
      if (!target || target.disabled) return;
      if (!isControlled) {
        setInternalValue(target.value);
      }
      if (target.value !== currentValue) {
        onValueChange?.(target.value);
      }
      if (shouldFocus) {
        tabRefs.current[index]?.focus();
      }
    },
    [currentValue, isControlled, items, onValueChange],
  );

  const findEnabledFrom = useCallback(
    (startIndex: number, step: 1 | -1): number => {
      const len = items.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const candidate = (startIndex + i * step + len) % len;
        if (!items[candidate]?.disabled) {
          return candidate;
        }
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
          if (next >= 0) selectByIndex(next, true);
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          const prev = findEnabledFrom(index - 1, -1);
          if (prev >= 0) selectByIndex(prev, true);
          break;
        }
        case "Home": {
          event.preventDefault();
          const first = findEnabledFrom(0, 1);
          if (first >= 0) selectByIndex(first, true);
          break;
        }
        case "End": {
          event.preventDefault();
          const last = findEnabledFrom(items.length - 1, -1);
          if (last >= 0) selectByIndex(last, true);
          break;
        }
        default:
          break;
      }
    },
    [findEnabledFrom, items.length, selectByIndex],
  );

  const handleTabPointerDown = (
    index: number,
    disabled: boolean | undefined,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!disabled && event.button === 0) {
      animateTabPress(index, true);
    }
  };

  return (
    <div
      ref={ref}
      id={baseId}
      className={cn("thesa-tab-rail", className)}
      data-variant={variant}
      data-value={currentValue}
      data-state={activeIndex >= 0 ? "active" : "idle"}
      data-direction={direction}
      {...rest}
    >
      {effect ? (
        <span className="thesa-tab-rail__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div
        ref={listRef}
        role="tablist"
        aria-orientation="horizontal"
        className="thesa-tab-rail__list"
      >
        <span
          ref={indicatorRef}
          className="thesa-tab-rail__indicator"
          aria-hidden="true"
        />

        {items.map((item, index) => {
          const isSelected = item.value === currentValue;
          const isTabbable =
            !item.disabled &&
            (isSelected || (activeIndex < 0 && index === firstEnabledIndex));

          return (
            <button
              key={item.value}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              id={`${baseId}-tab-${index}`}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-controls={`${baseId}-panel-${index}`}
              disabled={item.disabled}
              tabIndex={isTabbable ? 0 : -1}
              className="thesa-tab-rail__tab"
              data-active={isSelected ? "true" : "false"}
              data-disabled={item.disabled ? "true" : undefined}
              onClick={() => selectByIndex(index, false)}
              onPointerDown={(e) => handleTabPointerDown(index, item.disabled, e)}
              onPointerUp={() => animateTabPress(index, false)}
              onPointerLeave={() => animateTabPress(index, false)}
              onPointerCancel={() => animateTabPress(index, false)}
              onKeyDown={(event) => handleKeyDown(index, event)}
            >
              <span className="thesa-tab-rail__label">{item.label}</span>
              {item.badge ? (
                <span className="thesa-tab-rail__badge">{item.badge}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {activeItem && activeIndex >= 0 ? (
        <div
          id={`${baseId}-panel-${activeIndex}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeIndex}`}
          tabIndex={0}
          className="thesa-tab-rail__panel"
        >
          <div ref={panelContentRef} className="thesa-tab-rail__panel-inner">
            {activeItem.content}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default TabRail;
