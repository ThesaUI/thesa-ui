"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type AvatarStackStatus = "online" | "busy" | "offline";
export type AvatarStackTone = "slate" | "emerald" | "gold" | "rose";
export type AvatarStackSize = "sm" | "md" | "lg";

export interface AvatarStackItem {
  id: string;
  name: string;
  initials: string;
  role?: string;
  status?: AvatarStackStatus;
  tone?: AvatarStackTone;
}

export interface AvatarStackProps extends HTMLAttributes<HTMLDivElement> {
  items: ReadonlyArray<AvatarStackItem>;
  max?: number;
  size?: AvatarStackSize;
  previewHoverIndex?: number;
  onSelectItem?: (item: AvatarStackItem, index: number) => void;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

export function AvatarStack({
  items,
  max = 5,
  size = "md",
  previewHoverIndex,
  onSelectItem,
  effect,
  className,
  ref,
  ...rest
}: AvatarStackProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const overflowRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const fanAnimsRef = useRef<JSAnimation[]>([]);
  const tooltipAnimsRef = useRef<JSAnimation[]>([]);
  const pulseAnimsRef = useRef<JSAnimation[]>([]);

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [inView, setInView] = useState(true);

  const safeMax = Math.max(1, max);
  const visibleItems = items.slice(0, safeMax);
  const overflowCount = Math.max(0, items.length - visibleItems.length);

  const controlledIndex =
    previewHoverIndex !== undefined &&
    previewHoverIndex >= 0 &&
    previewHoverIndex < visibleItems.length
      ? previewHoverIndex
      : null;

  const activeIndex = hoveredIndex ?? focusedIndex ?? controlledIndex;

  const setMergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  // Track viewport visibility so ambient online status pulses pause offscreen
  useEffect(() => {
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Gentle pulse for online status dots (pauses offscreen and on document.hidden)
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const stopPulses = () => {
      for (const anim of pulseAnimsRef.current) {
        anim.cancel();
      }
      pulseAnimsRef.current = [];
    };

    const startPulses = () => {
      stopPulses();
      const rings = host.querySelectorAll<HTMLSpanElement>(".thesa-avatar-stack__pulse");
      if (rings.length === 0) return;

      if (!inView || document.hidden || prefersReducedMotion()) {
        rings.forEach((ring) => {
          ring.style.opacity = "0";
          ring.style.transform = "";
        });
        return;
      }

      rings.forEach((ring, idx) => {
        pulseAnimsRef.current.push(
          animate(ring, {
            scale: [1, 2.05],
            opacity: [0.62, 0],
            duration: 1650,
            delay: idx * 240,
            loop: true,
            loopDelay: 650,
            ease: "outCubic",
          }),
        );
      });
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stopPulses();
      } else {
        startPulses();
      }
    };

    startPulses();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      stopPulses();
    };
  }, [inView, visibleItems.length]);

  // Fan neighboring medallions apart, lift active avatar, and reveal floating name/role pill
  useEffect(() => {
    for (const anim of fanAnimsRef.current) {
      anim.cancel();
    }
    fanAnimsRef.current = [];

    for (const anim of tooltipAnimsRef.current) {
      anim.cancel();
    }
    tooltipAnimsRef.current = [];

    const reduced = prefersReducedMotion();
    const spreadRight = size === "sm" ? 10 : size === "lg" ? 14 : 12;
    const spreadLeft = size === "sm" ? -5 : size === "lg" ? -7 : -6;
    const liftY = size === "sm" ? -3 : size === "lg" ? -5 : -4;

    visibleItems.forEach((_item, idx) => {
      const btn = itemRefs.current[idx];
      const tip = tooltipRefs.current[idx];

      let targetX = 0;
      let targetY = 0;
      let targetScale = 1;

      if (activeIndex !== null) {
        if (idx === activeIndex) {
          targetY = liftY;
          targetScale = 1.08;
        } else if (idx < activeIndex) {
          targetX = idx === activeIndex - 1 ? spreadLeft : Math.round(spreadLeft * 0.55);
        } else {
          targetX = idx === activeIndex + 1 ? spreadRight : Math.round(spreadRight * 0.72);
        }
      }

      if (btn) {
        if (reduced) {
          btn.style.transform =
            activeIndex === null
              ? ""
              : `translate3d(${targetX}px, ${targetY}px, 0px) scale(${targetScale})`;
        } else if (activeIndex === null) {
          fanAnimsRef.current.push(
            animate(btn, {
              translateX: 0,
              translateY: 0,
              scale: 1,
              ease: spring({ stiffness: 420, damping: 26, mass: 0.78 }),
              onComplete: () => {
                btn.style.transform = "";
              },
            }),
          );
        } else {
          fanAnimsRef.current.push(
            animate(btn, {
              translateX: targetX,
              translateY: targetY,
              scale: targetScale,
              ease: spring({
                stiffness: idx === activeIndex ? 480 : 390,
                damping: idx === activeIndex ? 21 : 25,
                mass: 0.74,
              }),
            }),
          );
        }
      }

      if (tip) {
        const isShown = activeIndex === idx;
        if (reduced) {
          tip.style.opacity = isShown ? "1" : "0";
          tip.style.transform = isShown ? "" : "translate3d(0px, 6px, 0px)";
        } else if (isShown) {
          tooltipAnimsRef.current.push(
            animate(tip, {
              opacity: [0, 1],
              translateY: [7, 0],
              scale: [0.92, 1],
              ease: spring({ stiffness: 470, damping: 23, mass: 0.7 }),
              onComplete: () => {
                tip.style.transform = "";
              },
            }),
          );
        } else {
          tooltipAnimsRef.current.push(
            animate(tip, {
              opacity: 0,
              translateY: 6,
              scale: 0.94,
              duration: 120,
              ease: "outQuad",
            }),
          );
        }
      }
    });

    const overflowEl = overflowRef.current;
    if (overflowEl) {
      const overflowX = activeIndex !== null ? Math.round(spreadRight * 0.72) : 0;
      if (reduced) {
        overflowEl.style.transform = overflowX === 0 ? "" : `translate3d(${overflowX}px, 0px, 0px)`;
      } else {
        fanAnimsRef.current.push(
          animate(overflowEl, {
            translateX: overflowX,
            ease: spring({ stiffness: 390, damping: 25, mass: 0.76 }),
            onComplete: () => {
              if (overflowX === 0) {
                overflowEl.style.transform = "";
              }
            },
          }),
        );
      }
    }

    return () => {
      for (const anim of fanAnimsRef.current) {
        anim.cancel();
      }
      for (const anim of tooltipAnimsRef.current) {
        anim.cancel();
      }
    };
  }, [activeIndex, size, visibleItems.length]);

  return (
    <div
      ref={setMergedRef}
      role="group"
      aria-label={rest["aria-label"] ?? "Team members"}
      data-size={size}
      data-state={activeIndex !== null ? "active" : "idle"}
      data-active-index={activeIndex !== null ? String(activeIndex) : undefined}
      className={cn("thesa-avatar-stack", className)}
      onPointerLeave={() => setHoveredIndex(null)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-avatar-stack__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-avatar-stack__rail">
        {visibleItems.map((item, idx) => {
          const isActive = activeIndex === idx;
          const tone = item.tone ?? "slate";
          const status = item.status;

          return (
            <div
              key={item.id}
              className="thesa-avatar-stack__slot"
              data-active={isActive ? "true" : "false"}
              style={{ zIndex: isActive ? visibleItems.length + 10 : visibleItems.length - idx }}
            >
              <span className="thesa-avatar-stack__tooltip-anchor" aria-hidden="true">
                <span
                  ref={(node) => {
                    tooltipRefs.current[idx] = node;
                  }}
                  className="thesa-avatar-stack__tooltip"
                  data-visible={isActive ? "true" : "false"}
                >
                  {status ? (
                    <span
                      className="thesa-avatar-stack__tooltip-dot"
                      data-status={status}
                    />
                  ) : null}
                  <span className="thesa-avatar-stack__tooltip-text">
                    <span className="thesa-avatar-stack__tooltip-name">{item.name}</span>
                    {item.role ? (
                      <span className="thesa-avatar-stack__tooltip-role">{item.role}</span>
                    ) : null}
                  </span>
                </span>
              </span>

              <button
                ref={(node) => {
                  itemRefs.current[idx] = node;
                }}
                type="button"
                className="thesa-avatar-stack__medallion"
                data-tone={tone}
                data-active={isActive ? "true" : "false"}
                aria-label={
                  item.role
                    ? `${item.name}, ${item.role}${status ? ` (${status})` : ""}`
                    : `${item.name}${status ? ` (${status})` : ""}`
                }
                onPointerEnter={() => setHoveredIndex(idx)}
                onPointerLeave={() => {
                  setHoveredIndex((prev) => (prev === idx ? null : prev));
                }}
                onFocus={() => setFocusedIndex(idx)}
                onBlur={() => {
                  setFocusedIndex((prev) => (prev === idx ? null : prev));
                }}
                onClick={() => onSelectItem?.(item, idx)}
              >
                <span className="thesa-avatar-stack__initials" aria-hidden="true">
                  {item.initials}
                </span>

                {status ? (
                  <span
                    className="thesa-avatar-stack__status"
                    data-status={status}
                    aria-hidden="true"
                  >
                    {status === "online" ? (
                      <span className="thesa-avatar-stack__pulse" />
                    ) : null}
                  </span>
                ) : null}
              </button>
            </div>
          );
        })}

        {overflowCount > 0 ? (
          <span
            ref={overflowRef}
            className="thesa-avatar-stack__overflow"
            aria-label={`${overflowCount} more members`}
          >
            +{overflowCount}
          </span>
        ) : null}
      </div>
    </div>
  );
}

export default AvatarStack;
