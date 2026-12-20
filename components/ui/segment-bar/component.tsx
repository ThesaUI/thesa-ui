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

export interface SegmentBarItem {
  value: string;
  label: string;
  count?: number;
  disabled?: boolean;
}

export interface SegmentBarProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  items: ReadonlyArray<SegmentBarItem>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  size?: "sm" | "md";
  ariaLabel?: string;
  effect?: ReactNode;
}

export function SegmentBar({
  ref,
  items,
  value,
  defaultValue,
  onValueChange,
  size = "md",
  ariaLabel,
  effect,
  className,
  id,
  "aria-label": nativeAriaLabel,
  ...rest
}: SegmentBarProps) {
  const generatedId = useId();
  const barId = id ?? generatedId;

  const firstEnabledValue = items.find((item) => !item.disabled)?.value ?? "";
  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(
    defaultValue ?? firstEnabledValue,
  );
  const currentValue = isControlled ? value : internalValue;

  const trackRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const pillBodyRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const pillAnimRef = useRef<JSAnimation | null>(null);
  const detentAnimRef = useRef<JSAnimation | null>(null);
  const itemPressAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const hasInitializedRef = useRef<boolean>(false);

  const activeIndex = items.findIndex((item) => item.value === currentValue);
  const firstEnabledIndex = items.findIndex((item) => !item.disabled);

  const syncPill = useCallback(
    (shouldAnimate: boolean) => {
      const pill = pillRef.current;
      if (!pill) return;

      const activeBtn = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
      if (!activeBtn) {
        pill.style.opacity = "0";
        return;
      }

      const targetX = Math.round(activeBtn.offsetLeft);
      const targetW = Math.round(activeBtn.offsetWidth);

      pillAnimRef.current?.cancel();
      pillAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedRef.current) {
        const prevTransition = pill.style.transition;
        pill.style.transition = "none";
        pill.style.width = `${targetW}px`;
        pill.style.transform = `translate3d(${targetX}px, 0, 0)`;
        pill.style.opacity = "1";
        void pill.offsetWidth;
        pill.style.transition = prevTransition;
        hasInitializedRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      pill.style.width = `${targetW}px`;
      pillAnimRef.current = animate(pill, {
        translateX: targetX,
        ease: spring({ stiffness: 440, damping: 28, mass: 0.85 }),
      });

      const body = pillBodyRef.current;
      if (body) {
        detentAnimRef.current?.cancel();
        detentAnimRef.current = animate(body, {
          scaleY: [0.94, 1],
          ease: spring({ stiffness: 500, damping: 24, mass: 0.8 }),
        });
      }
    },
    [activeIndex],
  );

  // Glide shared-layout elevated pill whenever active segment changes
  useIsomorphicLayoutEffect(() => {
    syncPill(true);
  }, [syncPill, size, items.length]);

  // Re-sync capsule immediately on layout resize
  useEffect(() => {
    const track = trackRef.current;
    if (!track || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      syncPill(false);
    });

    observer.observe(track);
    for (const btn of itemRefs.current) {
      if (btn) observer.observe(btn);
    }

    return () => {
      observer.disconnect();
    };
  }, [items, syncPill]);

  // Cleanup animations on unmount
  useEffect(() => {
    const itemAnims = itemPressAnimsRef.current;
    return () => {
      pillAnimRef.current?.cancel();
      pillAnimRef.current = null;
      detentAnimRef.current?.cancel();
      detentAnimRef.current = null;
      itemAnims.forEach((anim) => anim.cancel());
      itemAnims.clear();
    };
  }, []);

  const triggerDetent = useCallback((index: number, pressed: boolean, isSelected: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = itemRefs.current[index];
    if (btn) {
      itemPressAnimsRef.current.get(index)?.cancel();
      const anim = pressed
        ? animate(btn, {
            scale: 0.96,
            duration: 70,
            ease: "outQuad",
          })
        : animate(btn, {
            scale: 1,
            ease: spring({ stiffness: 540, damping: 24, mass: 0.78 }),
          });
      itemPressAnimsRef.current.set(index, anim);
    }

    const body = pillBodyRef.current;
    if (body && isSelected) {
      detentAnimRef.current?.cancel();
      detentAnimRef.current = pressed
        ? animate(body, {
            scaleY: 0.92,
            duration: 70,
            ease: "outQuad",
          })
        : animate(body, {
            scaleY: 1,
            ease: spring({ stiffness: 540, damping: 24, mass: 0.78 }),
          });
    }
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
        itemRefs.current[index]?.focus();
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
        case "ArrowRight":
        case "ArrowDown": {
          event.preventDefault();
          const next = findEnabledFrom(index + 1, 1);
          if (next >= 0) selectByIndex(next, true);
          break;
        }
        case "ArrowLeft":
        case "ArrowUp": {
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

  const handlePointerDown = (
    index: number,
    isSelected: boolean,
    disabled: boolean | undefined,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!disabled && event.button === 0) {
      triggerDetent(index, true, isSelected);
    }
  };

  return (
    <div
      ref={ref}
      id={barId}
      role="radiogroup"
      aria-label={ariaLabel ?? nativeAriaLabel ?? "Segmented control"}
      className={cn("thesa-segment-bar", className)}
      data-size={size}
      data-value={currentValue}
      data-state={activeIndex >= 0 ? "selected" : "idle"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-segment-bar__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div ref={trackRef} className="thesa-segment-bar__track">
        <span
          ref={pillRef}
          className="thesa-segment-bar__pill"
          aria-hidden="true"
        >
          <span ref={pillBodyRef} className="thesa-segment-bar__pill-body" />
        </span>

        {items.map((item, index) => {
          const isSelected = item.value === currentValue;
          const isTabbable =
            !item.disabled &&
            (isSelected || (activeIndex < 0 && index === firstEnabledIndex));

          return (
            <button
              key={item.value}
              ref={(node) => {
                itemRefs.current[index] = node;
              }}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={item.disabled}
              tabIndex={isTabbable ? 0 : -1}
              className="thesa-segment-bar__item"
              data-active={isSelected ? "true" : "false"}
              data-disabled={item.disabled ? "true" : undefined}
              onClick={() => selectByIndex(index, false)}
              onPointerDown={(e) => handlePointerDown(index, isSelected, item.disabled, e)}
              onPointerUp={() => triggerDetent(index, false, isSelected)}
              onPointerLeave={() => triggerDetent(index, false, isSelected)}
              onPointerCancel={() => triggerDetent(index, false, isSelected)}
              onKeyDown={(event) => handleKeyDown(index, event)}
            >
              <span className="thesa-segment-bar__label">{item.label}</span>
              {item.count !== undefined ? (
                <span className="thesa-segment-bar__count">{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default SegmentBar;
