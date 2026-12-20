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
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

export interface DockBarItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: string;
  active?: boolean;
  onSelect?: () => void;
}

export interface DockBarProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  items: ReadonlyArray<DockBarItem>;
  activeId?: string;
  defaultActiveId?: string;
  onActiveChange?: (id: string) => void;
  previewHoverIndex?: number;
  effect?: ReactNode;
  ref?: Ref<HTMLElement>;
}

const MAX_SCALE = 1.22;
const MAX_LIFT = -6;
const GAUSSIAN_SIGMA_PX = 48;
const ORB_WIDTH = 14;
const FLOOR_GLOW_WIDTH = 44;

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

export function DockBar({
  items,
  activeId: controlledActiveId,
  defaultActiveId,
  onActiveChange,
  previewHoverIndex,
  effect,
  className,
  "aria-label": ariaLabel = "Dock navigation",
  ref,
  ...rest
}: DockBarProps) {
  const initialActive = useMemo(() => {
    if (defaultActiveId !== undefined) return defaultActiveId;
    const preset = items.find((item) => item.active);
    if (preset) return preset.id;
    return items[0]?.id ?? "";
  }, [defaultActiveId, items]);

  const [uncontrolledActiveId, setUncontrolledActiveId] = useState<string>(initialActive);
  const itemActiveId = useMemo(
    () => items.find((item) => item.active)?.id,
    [items],
  );
  const resolvedActiveId =
    controlledActiveId !== undefined
      ? controlledActiveId
      : itemActiveId !== undefined && defaultActiveId === undefined
        ? uncontrolledActiveId || itemActiveId
        : uncontrolledActiveId;

  const activeIndex = useMemo(
    () => items.findIndex((item) => item.id === resolvedActiveId),
    [items, resolvedActiveId],
  );

  const [pointerHoverIdx, setPointerHoverIdx] = useState<number | null>(null);
  const [focusedIdx, setFocusedIdx] = useState<number | null>(null);

  const effectiveHoverIdx =
    pointerHoverIdx !== null
      ? pointerHoverIdx
      : focusedIdx !== null
        ? focusedIdx
        : previewHoverIndex !== undefined &&
            previewHoverIndex >= 0 &&
            previewHoverIndex < items.length
          ? previewHoverIndex
          : null;

  const navRef = useRef<HTMLElement | null>(null);
  const trayRef = useRef<HTMLDivElement | null>(null);
  const orbRef = useRef<HTMLSpanElement | null>(null);
  const floorGlowRef = useRef<HTMLSpanElement | null>(null);
  const tooltipPosRef = useRef<HTMLSpanElement | null>(null);
  const tooltipPillRef = useRef<HTMLSpanElement | null>(null);
  const itemButtonRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const tileRefs = useRef<Map<number, HTMLSpanElement>>(new Map());
  const sheenRefs = useRef<Map<number, HTMLSpanElement>>(new Map());

  const itemAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const hopAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const sheenAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const orbAnimRef = useRef<JSAnimation | null>(null);
  const floorGlowPosAnimRef = useRef<JSAnimation | null>(null);
  const floorGlowVisAnimRef = useRef<JSAnimation | null>(null);
  const tooltipPosAnimRef = useRef<JSAnimation | null>(null);
  const tooltipVisAnimRef = useRef<JSAnimation | null>(null);

  const orbMeasuredRef = useRef(false);
  const tooltipVisibleRef = useRef(false);
  const floorGlowVisibleRef = useRef(false);
  const lastPointerLocalXRef = useRef<number | null>(null);
  const hoppingIdxRef = useRef<number | null>(null);
  const hopTimerRef = useRef<number | null>(null);

  const setMergedRef = useCallback(
    (node: HTMLElement | null) => {
      navRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  /** Computes exact resting center X relative to the tray container */
  const getItemCenterX = useCallback((index: number): number | null => {
    const btn = itemButtonRefs.current.get(index);
    const tray = trayRef.current;
    if (!btn || !tray) return null;

    // Walk offsetParent up to tray so padding/wrappers never introduce offset drift
    let x = btn.offsetLeft + btn.offsetWidth / 2;
    let parent = btn.offsetParent as HTMLElement | null;
    while (parent && parent !== tray && tray.contains(parent)) {
      x += parent.offsetLeft;
      parent = parent.offsetParent as HTMLElement | null;
    }
    return x;
  }, []);

  const applyGaussianWave = useCallback(
    (focalX: number | null) => {
      const reduced = prefersReducedMotion();

      items.forEach((_, idx) => {
        if (hoppingIdxRef.current === idx && focalX !== null) return;
        const tile = tileRefs.current.get(idx);
        if (!tile) return;

        itemAnimsRef.current.get(idx)?.cancel();

        if (focalX === null) {
          if (reduced) {
            tile.style.transform = "";
            return;
          }
          const anim = animate(tile, {
            scale: 1,
            translateY: 0,
            ease: spring({ stiffness: 420, damping: 26, mass: 0.68 }),
            onComplete: () => {
              tile.style.transform = "";
            },
          });
          itemAnimsRef.current.set(idx, anim);
          return;
        }

        const centerX = getItemCenterX(idx);
        if (centerX === null) return;

        const dist = Math.abs(focalX - centerX);
        const weight = Math.exp(-(dist * dist) / (2 * GAUSSIAN_SIGMA_PX * GAUSSIAN_SIGMA_PX));
        const targetScale = 1 + (MAX_SCALE - 1) * weight;
        const targetLift = MAX_LIFT * weight;

        if (reduced) {
          tile.style.transform =
            weight > 0.85 ? "translate3d(0px, -2px, 0px)" : "";
          return;
        }

        const anim = animate(tile, {
          scale: Number(targetScale.toFixed(3)),
          translateY: Number(targetLift.toFixed(2)),
          ease: spring({ stiffness: 470, damping: 25, mass: 0.64 }),
        });
        itemAnimsRef.current.set(idx, anim);
      });
    },
    [items, getItemCenterX],
  );

  // Sync Gaussian wave when previewHoverIndex or keyboard focus drives hover
  useEffect(() => {
    if (pointerHoverIdx !== null && lastPointerLocalXRef.current !== null) {
      return;
    }
    if (effectiveHoverIdx === null) {
      applyGaussianWave(null);
      return;
    }
    const center = getItemCenterX(effectiveHoverIdx);
    if (center !== null) {
      applyGaussianWave(center);
    }
  }, [effectiveHoverIdx, pointerHoverIdx, getItemCenterX, applyGaussianWave]);

  // Glide floating frosted tooltip pill + luminous floor glow under hovered item
  useIsomorphicLayoutEffect(() => {
    const posEl = tooltipPosRef.current;
    const pillEl = tooltipPillRef.current;
    const glowEl = floorGlowRef.current;

    tooltipPosAnimRef.current?.cancel();
    tooltipVisAnimRef.current?.cancel();
    floorGlowPosAnimRef.current?.cancel();
    floorGlowVisAnimRef.current?.cancel();

    const reduced = prefersReducedMotion();

    if (effectiveHoverIdx === null) {
      tooltipVisibleRef.current = false;
      floorGlowVisibleRef.current = false;

      if (pillEl) {
        if (reduced) {
          pillEl.style.opacity = "0";
          pillEl.style.transform = "translate3d(0px, 4px, 0px)";
        } else {
          tooltipVisAnimRef.current = animate(pillEl, {
            opacity: 0,
            translateY: 4,
            scale: 0.94,
            duration: 110,
            ease: "out(3)",
          });
        }
      }

      if (glowEl) {
        if (reduced) {
          glowEl.style.opacity = "0";
        } else {
          floorGlowVisAnimRef.current = animate(glowEl, {
            opacity: 0,
            duration: 160,
            ease: "out(2)",
          });
        }
      }
      return;
    }

    const center = getItemCenterX(effectiveHoverIdx);
    if (center === null) return;
    const targetX = Math.round(center);
    const glowTargetX = Math.round(center - FLOOR_GLOW_WIDTH / 2);

    if (posEl && pillEl) {
      if (!tooltipVisibleRef.current || reduced) {
        posEl.style.transform = `translate3d(${targetX}px, 0px, 0px)`;
      } else {
        tooltipPosAnimRef.current = animate(posEl, {
          translateX: targetX,
          ease: spring({ stiffness: 520, damping: 30, mass: 0.68 }),
          onComplete: () => {
            posEl.style.transform = `translate3d(${targetX}px, 0px, 0px)`;
          },
        });
      }

      if (reduced) {
        pillEl.style.opacity = "1";
        pillEl.style.transform = "";
      } else if (!tooltipVisibleRef.current) {
        tooltipVisAnimRef.current = animate(pillEl, {
          opacity: [0, 1],
          translateY: [6, 0],
          scale: [0.92, 1],
          ease: spring({ stiffness: 500, damping: 24, mass: 0.68 }),
          onComplete: () => {
            pillEl.style.transform = "";
          },
        });
      } else {
        pillEl.style.opacity = "1";
        pillEl.style.transform = "";
      }
      tooltipVisibleRef.current = true;
    }

    if (glowEl) {
      if (!floorGlowVisibleRef.current || reduced) {
        glowEl.style.transform = `translate3d(${glowTargetX}px, 0px, 0px)`;
      } else {
        floorGlowPosAnimRef.current = animate(glowEl, {
          translateX: glowTargetX,
          ease: spring({ stiffness: 460, damping: 28, mass: 0.7 }),
          onComplete: () => {
            glowEl.style.transform = `translate3d(${glowTargetX}px, 0px, 0px)`;
          },
        });
      }

      if (reduced) {
        glowEl.style.opacity = "1";
      } else {
        floorGlowVisAnimRef.current = animate(glowEl, {
          opacity: 1,
          duration: 170,
          ease: "out(3)",
        });
      }
      floorGlowVisibleRef.current = true;
    }
  }, [effectiveHoverIdx, getItemCenterX]);

  // Glide luminous active indicator orb/pill underneath active icon (Math.round integer translateX)
  const syncOrb = useCallback(
    (instant: boolean) => {
      const orb = orbRef.current;
      if (!orb) return;

      orbAnimRef.current?.cancel();
      if (activeIndex < 0) {
        orb.style.opacity = "0";
        return;
      }

      const center = getItemCenterX(activeIndex);
      if (center === null) {
        orb.style.opacity = "0";
        return;
      }

      const targetX = Math.round(center - ORB_WIDTH / 2);
      orb.style.opacity = "1";

      if (instant || prefersReducedMotion()) {
        orb.style.transform = `translate3d(${targetX}px, 0px, 0px)`;
        return;
      }

      orbAnimRef.current = animate(orb, {
        translateX: targetX,
        scaleX: [0.75, 1.32, 1],
        ease: spring({ stiffness: 500, damping: 26, mass: 0.68 }),
        onComplete: () => {
          orb.style.transform = `translate3d(${targetX}px, 0px, 0px)`;
        },
      });
    },
    [activeIndex, getItemCenterX],
  );

  useIsomorphicLayoutEffect(() => {
    const instant = !orbMeasuredRef.current;
    orbMeasuredRef.current = true;
    syncOrb(instant);
  }, [activeIndex, items.length, syncOrb]);

  // Re-measure orb on resize
  useEffect(() => {
    const tray = trayRef.current;
    if (!tray || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      syncOrb(true);
    });
    observer.observe(tray);
    return () => observer.disconnect();
  }, [syncOrb]);

  // Cleanup animations on unmount
  useEffect(() => {
    const itemAnims = itemAnimsRef.current;
    const hopAnims = hopAnimsRef.current;
    const sheenAnims = sheenAnimsRef.current;
    return () => {
      if (hopTimerRef.current !== null) window.clearTimeout(hopTimerRef.current);
      for (const anim of itemAnims.values()) anim.cancel();
      itemAnims.clear();
      for (const anim of hopAnims.values()) anim.cancel();
      hopAnims.clear();
      for (const anim of sheenAnims.values()) anim.cancel();
      sheenAnims.clear();
      orbAnimRef.current?.cancel();
      floorGlowPosAnimRef.current?.cancel();
      floorGlowVisAnimRef.current?.cancel();
      tooltipPosAnimRef.current?.cancel();
      tooltipVisAnimRef.current?.cancel();
    };
  }, []);

  const triggerClickHop = useCallback((idx: number) => {
    if (prefersReducedMotion()) return;
    const tile = tileRefs.current.get(idx);
    if (!tile) return;

    itemAnimsRef.current.get(idx)?.cancel();
    hopAnimsRef.current.get(idx)?.cancel();

    hoppingIdxRef.current = idx;
    if (hopTimerRef.current !== null) window.clearTimeout(hopTimerRef.current);

    const isHoveredNow = lastPointerLocalXRef.current !== null;
    const hopAnim = animate(tile, {
      translateY: isHoveredNow ? [-6, -12, -5] : [0, -11, 0],
      scale: isHoveredNow ? [1.14, 1.24, 1.2] : [0.95, 1.12, 1],
      ease: spring({ stiffness: 520, damping: 18, mass: 0.62 }),
      onComplete: () => {
        if (hoppingIdxRef.current === idx) {
          hoppingIdxRef.current = null;
        }
        if (lastPointerLocalXRef.current === null && previewHoverIndex === undefined) {
          tile.style.transform = "";
        }
      },
    });
    hopAnimsRef.current.set(idx, hopAnim);

    hopTimerRef.current = window.setTimeout(() => {
      if (hoppingIdxRef.current === idx) hoppingIdxRef.current = null;
      hopTimerRef.current = null;
    }, 320);

    const sheen = sheenRefs.current.get(idx);
    if (sheen) {
      sheenAnimsRef.current.get(idx)?.cancel();
      const sAnim = animate(sheen, {
        translateX: ["-135%", "175%"],
        opacity: [0, 0.88, 0],
        duration: 460,
        ease: "out(2)",
        onComplete: () => {
          sheen.style.transform = "";
          sheen.style.opacity = "0";
        },
      });
      sheenAnimsRef.current.set(idx, sAnim);
    }
  }, [previewHoverIndex]);

  const selectItem = useCallback(
    (item: DockBarItem, idx: number) => {
      if (controlledActiveId === undefined) {
        setUncontrolledActiveId(item.id);
      }
      triggerClickHop(idx);
      onActiveChange?.(item.id);
      item.onSelect?.();
    },
    [controlledActiveId, onActiveChange, triggerClickHop],
  );

  const handleTrayPointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const tray = trayRef.current;
    if (!tray) return;
    const rect = tray.getBoundingClientRect();
    const localX = event.clientX - rect.left;
    lastPointerLocalXRef.current = localX;

    let nearestIdx = 0;
    let nearestDist = Number.POSITIVE_INFINITY;
    items.forEach((_, idx) => {
      const center = getItemCenterX(idx);
      if (center === null) return;
      const dist = Math.abs(localX - center);
      if (dist < nearestDist) {
        nearestDist = dist;
        nearestIdx = idx;
      }
    });

    setPointerHoverIdx(nearestIdx);
    applyGaussianWave(localX);
  };

  const handleTrayPointerLeave = () => {
    lastPointerLocalXRef.current = null;
    hoppingIdxRef.current = null;
    setPointerHoverIdx(null);
    if (previewHoverIndex === undefined && focusedIdx === null) {
      applyGaussianWave(null);
    }
  };

  const handleButtonKeyDown = (event: KeyboardEvent<HTMLButtonElement>, idx: number) => {
    if (items.length === 0) return;
    let nextIdx: number | null = null;
    if (event.key === "ArrowRight") {
      nextIdx = (idx + 1) % items.length;
    } else if (event.key === "ArrowLeft") {
      nextIdx = (idx - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIdx = 0;
    } else if (event.key === "End") {
      nextIdx = items.length - 1;
    }
    if (nextIdx !== null) {
      event.preventDefault();
      itemButtonRefs.current.get(nextIdx)?.focus();
    }
  };

  const hoveredItem = effectiveHoverIdx !== null ? items[effectiveHoverIdx] : undefined;

  return (
    <nav
      ref={setMergedRef}
      aria-label={ariaLabel}
      className={cn("thesa-dock-bar", className)}
      data-state={effectiveHoverIdx !== null ? "hovering" : "idle"}
      data-active-id={resolvedActiveId}
      {...rest}
    >
      <div
        ref={trayRef}
        className="thesa-dock-bar__tray"
        onPointerMove={handleTrayPointerMove}
        onPointerLeave={handleTrayPointerLeave}
      >
        {effect ? (
          <span className="thesa-dock-bar__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <span ref={floorGlowRef} className="thesa-dock-bar__floor-glow" aria-hidden="true" />

        <span
          ref={tooltipPosRef}
          className="thesa-dock-bar__tooltip-anchor"
          aria-hidden="true"
        >
          <span className="thesa-dock-bar__tooltip-center">
            <span ref={tooltipPillRef} className="thesa-dock-bar__tooltip">
              {hoveredItem?.label ?? ""}
            </span>
          </span>
        </span>

        <div className="thesa-dock-bar__items" role="list">
          {items.map((item, idx) => {
            const isActive = item.id === resolvedActiveId;
            const isHovered = idx === effectiveHoverIdx;

            return (
              <div key={item.id} className="thesa-dock-bar__slot" role="listitem">
                <button
                  ref={(node) => {
                    if (node) {
                      itemButtonRefs.current.set(idx, node);
                    } else {
                      itemButtonRefs.current.delete(idx);
                    }
                  }}
                  type="button"
                  aria-label={item.label}
                  aria-current={isActive ? "page" : undefined}
                  className="thesa-dock-bar__button"
                  data-active={isActive ? "true" : "false"}
                  data-hovered={isHovered ? "true" : "false"}
                  onClick={() => selectItem(item, idx)}
                  onFocus={() => setFocusedIdx(idx)}
                  onBlur={() => setFocusedIdx((prev) => (prev === idx ? null : prev))}
                  onKeyDown={(event) => handleButtonKeyDown(event, idx)}
                >
                  <span
                    ref={(node) => {
                      if (node) {
                        tileRefs.current.set(idx, node);
                      } else {
                        tileRefs.current.delete(idx);
                      }
                    }}
                    className="thesa-dock-bar__tile"
                  >
                    <span className="thesa-dock-bar__tile-sheen-clip" aria-hidden="true">
                      <span
                        ref={(node) => {
                          if (node) {
                            sheenRefs.current.set(idx, node);
                          } else {
                            sheenRefs.current.delete(idx);
                          }
                        }}
                        className="thesa-dock-bar__tile-sheen"
                      />
                    </span>
                    <span className="thesa-dock-bar__icon" aria-hidden="true">
                      {item.icon}
                    </span>
                    {item.badge ? (
                      <span className="thesa-dock-bar__badge">{item.badge}</span>
                    ) : null}
                  </span>
                </button>
              </div>
            );
          })}
        </div>

        <span ref={orbRef} className="thesa-dock-bar__orb" aria-hidden="true" />
      </div>
    </nav>
  );
}

export default DockBar;
