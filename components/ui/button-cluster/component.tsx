"use client";

import {
  useCallback,
  useEffect,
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

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type ButtonClusterSize = "sm" | "md";
export type ButtonClusterOrientation = "horizontal" | "vertical";

export interface ButtonClusterItem {
  id: string;
  label: string;
  icon?: ReactNode;
  active?: boolean;
  disabled?: boolean;
  onClick?: () => void;
}

export interface ButtonClusterProps extends HTMLAttributes<HTMLDivElement> {
  items: ReadonlyArray<ButtonClusterItem>;
  size?: ButtonClusterSize;
  orientation?: ButtonClusterOrientation;
  ariaLabel?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function ButtonCluster({
  items,
  size = "md",
  orientation = "horizontal",
  ariaLabel = "Action group",
  effect,
  className,
  ref,
  ...rest
}: ButtonClusterProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number>(-1);
  const [pressedId, setPressedId] = useState<string | null>(null);

  const trayRef = useRef<HTMLDivElement | null>(null);
  const hoverPillRef = useRef<HTMLSpanElement | null>(null);
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const sheenRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const hoverAnimRef = useRef<JSAnimation | null>(null);
  const pressAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const sheenAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const hasPlacedHoverRef = useRef<boolean>(false);

  const syncHoverCapsule = useCallback(
    (index: number, instant = false) => {
      const pill = hoverPillRef.current;
      if (!pill) return;

      if (index < 0 || !buttonRefs.current[index] || items[index]?.disabled) {
        hoverAnimRef.current?.cancel();
        hoverAnimRef.current = null;
        pill.style.opacity = "0";
        hasPlacedHoverRef.current = false;
        return;
      }

      const btn = buttonRefs.current[index];
      if (!btn) return;

      const x = Math.round(btn.offsetLeft);
      const y = Math.round(btn.offsetTop);
      const w = Math.round(btn.offsetWidth);
      const h = Math.round(btn.offsetHeight);

      hoverAnimRef.current?.cancel();
      hoverAnimRef.current = null;

      pill.style.width = `${w}px`;
      pill.style.height = `${h}px`;

      if (instant || prefersReducedMotion() || !hasPlacedHoverRef.current) {
        pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        pill.style.opacity = "1";
        hasPlacedHoverRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      hoverAnimRef.current = animate(pill, {
        translateX: x,
        translateY: y,
        ease: spring({ stiffness: 460, damping: 30, mass: 0.8 }),
        onComplete: () => {
          pill.style.transform = `translate3d(${x}px, ${y}px, 0)`;
        },
      });
    },
    [items],
  );

  useEffect(() => {
    syncHoverCapsule(hoveredIdx, false);
  }, [hoveredIdx, orientation, size, syncHoverCapsule]);

  useEffect(() => {
    const tray = trayRef.current;
    if (!tray || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (hoveredIdx >= 0) {
        syncHoverCapsule(hoveredIdx, true);
      }
    });
    observer.observe(tray);
    return () => observer.disconnect();
  }, [hoveredIdx, syncHoverCapsule]);

  useEffect(() => {
    const pressMap = pressAnimsRef.current;
    const sheenMap = sheenAnimsRef.current;
    return () => {
      hoverAnimRef.current?.cancel();
      pressMap.forEach((a) => a.cancel());
      sheenMap.forEach((a) => a.cancel());
      pressMap.clear();
      sheenMap.clear();
    };
  }, []);

  const triggerClickMotion = useCallback((index: number) => {
    if (prefersReducedMotion()) return;
    const btn = buttonRefs.current[index];
    if (btn) {
      pressAnimsRef.current.get(index)?.cancel();
      const anim = animate(btn, {
        scale: [1, 0.96, 1],
        ease: spring({ stiffness: 520, damping: 22, mass: 0.72 }),
        onComplete: () => {
          btn.style.transform = "";
        },
      });
      pressAnimsRef.current.set(index, anim);
    }

    const sheen = sheenRefs.current[index];
    if (sheen) {
      sheenAnimsRef.current.get(index)?.cancel();
      const sheenAnim = animate(sheen, {
        translateX: ["-135%", "220%"],
        opacity: [0, 0.9, 0],
        duration: 460,
        ease: "out(2)",
        onComplete: () => {
          sheen.style.transform = "";
          sheen.style.opacity = "0";
        },
      });
      sheenAnimsRef.current.set(index, sheenAnim);
    }
  }, []);

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    const isVert = orientation === "vertical";
    const nextKey = isVert ? "ArrowDown" : "ArrowRight";
    const prevKey = isVert ? "ArrowUp" : "ArrowLeft";
    if (
      event.key !== nextKey &&
      event.key !== prevKey &&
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
    if (event.key === nextKey) {
      targetIdx = enabledIndices[(pos + 1) % enabledIndices.length] ?? index;
    } else if (event.key === prevKey) {
      targetIdx =
        enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length] ?? index;
    } else if (event.key === "Home") {
      targetIdx = enabledIndices[0] ?? index;
    } else if (event.key === "End") {
      targetIdx = enabledIndices[enabledIndices.length - 1] ?? index;
    }

    if (targetIdx !== index) {
      event.preventDefault();
      buttonRefs.current[targetIdx]?.focus();
      setHoveredIdx(targetIdx);
    }
  };

  const hasActive = items.some((item) => item.active);

  return (
    <div
      ref={ref}
      role="group"
      aria-label={ariaLabel}
      data-orientation={orientation}
      data-size={size}
      data-state={pressedId ? "pressed" : hasActive ? "active" : "idle"}
      className={cn("thesa-button-cluster", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-button-cluster__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div
        ref={trayRef}
        className="thesa-button-cluster__tray"
        onPointerLeave={() => setHoveredIdx(-1)}
      >
        <span
          ref={hoverPillRef}
          className="thesa-button-cluster__hover-capsule"
          aria-hidden="true"
        />

        {items.map((item, index) => {
          const isActive = Boolean(item.active);
          return (
            <button
              key={item.id}
              ref={(node) => {
                buttonRefs.current[index] = node;
              }}
              type="button"
              disabled={item.disabled}
              aria-pressed={item.active !== undefined ? isActive : undefined}
              data-active={isActive ? "true" : "false"}
              data-pressed={pressedId === item.id ? "true" : "false"}
              className="thesa-button-cluster__btn"
              onPointerEnter={() => {
                if (!item.disabled) setHoveredIdx(index);
              }}
              onFocus={() => {
                if (!item.disabled) setHoveredIdx(index);
              }}
              onBlur={(e) => {
                if (!trayRef.current?.contains(e.relatedTarget as Node | null)) {
                  setHoveredIdx(-1);
                }
              }}
              onPointerDown={() => {
                if (!item.disabled) setPressedId(item.id);
              }}
              onPointerUp={() => setPressedId(null)}
              onPointerCancel={() => setPressedId(null)}
              onKeyDown={(e) => handleKeyDown(e, index)}
              onClick={() => {
                if (item.disabled) return;
                triggerClickMotion(index);
                item.onClick?.();
              }}
            >
              <span className="thesa-button-cluster__sheen-clip" aria-hidden="true">
                <span
                  ref={(node) => {
                    sheenRefs.current[index] = node;
                  }}
                  className="thesa-button-cluster__sheen"
                />
              </span>
              {item.icon ? (
                <span className="thesa-button-cluster__icon" aria-hidden="true">
                  {item.icon}
                </span>
              ) : null}
              <span className="thesa-button-cluster__label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default ButtonCluster;
