"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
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

export type ToggleStripType = "single" | "multiple";
export type ToggleStripSize = "sm" | "md";

export interface ToggleStripItem {
  id: string;
  label: string;
  icon?: ReactNode;
  disabled?: boolean;
}

export interface ToggleStripProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  items: ReadonlyArray<ToggleStripItem>;
  type?: ToggleStripType;
  value?: string | string[];
  defaultValue?: string | string[];
  onValueChange?: (val: string | string[]) => void;
  size?: ToggleStripSize;
  ariaLabel?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const SPARK_VECTORS: ReadonlyArray<{ x: number; y: number; rot: number; tone: number }> = [
  { x: -16, y: -14, rot: -38, tone: 0 },
  { x: 16, y: -15, rot: 42, tone: 1 },
  { x: -15, y: 14, rot: 32, tone: 2 },
  { x: 17, y: 13, rot: -34, tone: 3 },
];

function toSelectedSet(val: string | string[] | undefined, isMultiple: boolean): Set<string> {
  if (val === undefined) return new Set();
  if (Array.isArray(val)) {
    if (isMultiple) return new Set(val);
    return val[0] ? new Set([val[0]]) : new Set();
  }
  return val ? new Set([val]) : new Set();
}

export function ToggleStrip({
  items,
  type = "single",
  value,
  defaultValue,
  onValueChange,
  size = "md",
  ariaLabel = "Toggle options",
  effect,
  className,
  ref,
  ...rest
}: ToggleStripProps) {
  const isMultiple = type === "multiple";
  const isControlled = value !== undefined;
  const firstEnabledId = items.find((item) => !item.disabled)?.id ?? "";

  const [internalValue, setInternalValue] = useState<string | string[]>(() => {
    if (defaultValue !== undefined) return defaultValue;
    return isMultiple ? [] : firstEnabledId;
  });

  const currentValue = isControlled ? value : internalValue;
  const selectedSet = useMemo(
    () => toSelectedSet(currentValue, isMultiple),
    [currentValue, isMultiple],
  );

  const singleActiveId = useMemo(() => {
    if (isMultiple) return "";
    if (typeof currentValue === "string") return currentValue;
    return currentValue[0] ?? "";
  }, [currentValue, isMultiple]);

  const activeSingleIdx = isMultiple
    ? -1
    : items.findIndex((item) => item.id === singleActiveId);

  const trayRef = useRef<HTMLDivElement | null>(null);
  const gliderRef = useRef<HTMLSpanElement | null>(null);
  const gliderSheenRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const tileSheenRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const sparkRefs = useRef<Map<number, Array<SVGSVGElement | null>>>(new Map());

  const gliderAnimRef = useRef<JSAnimation | null>(null);
  const gliderSheenAnimRef = useRef<JSAnimation | null>(null);
  const tileAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const tileSheenAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const sparkAnimsRef = useRef<Map<number, JSAnimation[]>>(new Map());
  const hasPlacedGliderRef = useRef<boolean>(false);

  const sweepGliderSheen = useCallback(() => {
    const sheen = gliderSheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    gliderSheenAnimRef.current?.cancel();
    gliderSheenAnimRef.current = animate(sheen, {
      translateX: ["-135%", "220%"],
      opacity: [0, 0.9, 0],
      duration: 480,
      delay: 60,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.transform = "";
        sheen.style.opacity = "0";
      },
    });
  }, []);

  const syncGlider = useCallback(
    (shouldAnimate: boolean) => {
      const glider = gliderRef.current;
      if (!glider || isMultiple) return;

      const btn = activeSingleIdx >= 0 ? itemRefs.current[activeSingleIdx] : null;
      if (!btn) {
        glider.style.opacity = "0";
        return;
      }

      const targetX = Math.round(btn.offsetLeft);
      const targetW = Math.round(btn.offsetWidth);

      gliderAnimRef.current?.cancel();
      gliderAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasPlacedGliderRef.current) {
        glider.style.width = `${targetW}px`;
        glider.style.transform = `translate3d(${targetX}px, 0, 0)`;
        glider.style.opacity = "1";
        hasPlacedGliderRef.current = true;
        return;
      }

      glider.style.opacity = "1";
      glider.style.width = `${targetW}px`;
      gliderAnimRef.current = animate(glider, {
        translateX: targetX,
        ease: spring({ stiffness: 460, damping: 29, mass: 0.8 }),
        onComplete: () => {
          glider.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
      sweepGliderSheen();
    },
    [activeSingleIdx, isMultiple, sweepGliderSheen],
  );

  useIsomorphicLayoutEffect(() => {
    syncGlider(true);
  }, [syncGlider, items.length, size]);

  useEffect(() => {
    const tray = trayRef.current;
    if (!tray || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      syncGlider(false);
    });
    observer.observe(tray);
    return () => observer.disconnect();
  }, [syncGlider]);

  useEffect(() => {
    const tileMap = tileAnimsRef.current;
    const sheenMap = tileSheenAnimsRef.current;
    const sparkMap = sparkAnimsRef.current;
    return () => {
      gliderAnimRef.current?.cancel();
      gliderSheenAnimRef.current?.cancel();
      tileMap.forEach((a) => a.cancel());
      sheenMap.forEach((a) => a.cancel());
      sparkMap.forEach((list) => list.forEach((a) => a.cancel()));
      tileMap.clear();
      sheenMap.clear();
      sparkMap.clear();
    };
  }, []);

  const playMultiPop = useCallback((index: number, turningOn: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = itemRefs.current[index];
    if (btn) {
      tileAnimsRef.current.get(index)?.cancel();
      const anim = animate(btn, {
        scale: turningOn ? [0.94, 1.04, 1] : [1, 0.96, 1],
        ease: spring({ stiffness: 520, damping: 21, mass: 0.72 }),
        onComplete: () => {
          btn.style.transform = "";
        },
      });
      tileAnimsRef.current.set(index, anim);
    }

    if (!turningOn) return;

    const sheen = tileSheenRefs.current[index];
    if (sheen) {
      tileSheenAnimsRef.current.get(index)?.cancel();
      const sheenAnim = animate(sheen, {
        translateX: ["-130%", "220%"],
        opacity: [0, 0.9, 0],
        duration: 460,
        ease: "out(2)",
        onComplete: () => {
          sheen.style.transform = "";
          sheen.style.opacity = "0";
        },
      });
      tileSheenAnimsRef.current.set(index, sheenAnim);
    }

    const sparks = sparkRefs.current.get(index) ?? [];
    sparkAnimsRef.current.get(index)?.forEach((a) => a.cancel());
    const running: JSAnimation[] = [];
    sparks.forEach((sparkEl, sIdx) => {
      const vec = SPARK_VECTORS[sIdx];
      if (!sparkEl || !vec) return;
      running.push(
        animate(sparkEl, {
          translateX: [0, vec.x],
          translateY: [0, vec.y],
          scale: [0.25, 1.05, 0],
          rotate: [0, vec.rot],
          opacity: [0, 1, 0],
          duration: 440,
          delay: sIdx * 22,
          ease: "out(3)",
          onComplete: () => {
            sparkEl.style.transform = "";
            sparkEl.style.opacity = "0";
          },
        }),
      );
    });
    sparkAnimsRef.current.set(index, running);
  }, []);

  const handleToggle = (item: ToggleStripItem, index: number) => {
    if (item.disabled) return;

    if (isMultiple) {
      const next = new Set(selectedSet);
      const turningOn = !next.has(item.id);
      if (turningOn) {
        next.add(item.id);
      } else {
        next.delete(item.id);
      }
      const nextArr = Array.from(next);
      if (!isControlled) setInternalValue(nextArr);
      onValueChange?.(nextArr);
      playMultiPop(index, turningOn);
    } else {
      if (singleActiveId === item.id) return;
      if (!isControlled) setInternalValue(item.id);
      onValueChange?.(item.id);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (
      event.key !== "ArrowRight" &&
      event.key !== "ArrowLeft" &&
      event.key !== "Home" &&
      event.key !== "End"
    ) {
      return;
    }

    const enabledIndices = items
      .map((item, idx) => (!item.disabled ? idx : -1))
      .filter((idx) => idx >= 0);
    if (enabledIndices.length === 0) return;

    const pos = enabledIndices.indexOf(index);
    let targetIdx = index;
    if (event.key === "ArrowRight") {
      targetIdx = enabledIndices[(pos + 1) % enabledIndices.length] ?? index;
    } else if (event.key === "ArrowLeft") {
      targetIdx =
        enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length] ?? index;
    } else if (event.key === "Home") {
      targetIdx = enabledIndices[0] ?? index;
    } else if (event.key === "End") {
      targetIdx = enabledIndices[enabledIndices.length - 1] ?? index;
    }

    if (targetIdx !== index) {
      event.preventDefault();
      itemRefs.current[targetIdx]?.focus();
    }
  };

  const firstEnabledIdx = items.findIndex((item) => !item.disabled);
  const rovingTabIndex = (idx: number, isActive: boolean): number => {
    if (isMultiple) {
      return idx === firstEnabledIdx ? 0 : -1;
    }
    if (activeSingleIdx >= 0) {
      return isActive ? 0 : -1;
    }
    return idx === firstEnabledIdx ? 0 : -1;
  };

  return (
    <div
      ref={ref}
      role={isMultiple ? "group" : "radiogroup"}
      aria-label={ariaLabel}
      data-type={type}
      data-size={size}
      data-state={selectedSet.size > 0 ? "selected" : "idle"}
      className={cn("thesa-toggle-strip", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-toggle-strip__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div ref={trayRef} className="thesa-toggle-strip__tray">
        {!isMultiple ? (
          <span ref={gliderRef} className="thesa-toggle-strip__glider" aria-hidden="true">
            <span className="thesa-toggle-strip__glider-clip">
              <span ref={gliderSheenRef} className="thesa-toggle-strip__glider-sheen" />
            </span>
          </span>
        ) : null}

        {items.map((item, index) => {
          const isActive = selectedSet.has(item.id);
          return (
            <span key={item.id} className="thesa-toggle-strip__slot">
              <button
                ref={(node) => {
                  itemRefs.current[index] = node;
                }}
                type="button"
                role={isMultiple ? undefined : "radio"}
                aria-pressed={isMultiple ? isActive : undefined}
                aria-checked={isMultiple ? undefined : isActive}
                disabled={item.disabled}
                tabIndex={item.disabled ? -1 : rovingTabIndex(index, isActive)}
                data-active={isActive ? "true" : "false"}
                data-pressed={isActive ? "true" : "false"}
                className="thesa-toggle-strip__item"
                onClick={() => handleToggle(item, index)}
                onKeyDown={(e) => handleKeyDown(e, index)}
              >
                {isMultiple ? (
                  <span className="thesa-toggle-strip__sheen-clip" aria-hidden="true">
                    <span
                      ref={(node) => {
                        tileSheenRefs.current[index] = node;
                      }}
                      className="thesa-toggle-strip__sheen"
                    />
                  </span>
                ) : null}
                {item.icon ? (
                  <span className="thesa-toggle-strip__icon" aria-hidden="true">
                    {item.icon}
                  </span>
                ) : null}
                <span className="thesa-toggle-strip__label">{item.label}</span>
              </button>

              {isMultiple ? (
                <span className="thesa-toggle-strip__sparks" aria-hidden="true">
                  {SPARK_VECTORS.map((vec, sIdx) => (
                    <svg
                      key={sIdx}
                      ref={(node) => {
                        const list = sparkRefs.current.get(index) ?? [];
                        list[sIdx] = node;
                        sparkRefs.current.set(index, list);
                      }}
                      className="thesa-toggle-strip__spark"
                      data-tone={vec.tone}
                      width="10"
                      height="10"
                      viewBox="0 0 12 12"
                      fill="currentColor"
                    >
                      <path d="M6 0.6L7.35 4.65L11.4 6L7.35 7.35L6 11.4L4.65 7.35L0.6 6L4.65 4.65Z" />
                    </svg>
                  ))}
                </span>
              ) : null}
            </span>
          );
        })}
      </div>
    </div>
  );
}

export default ToggleStrip;
