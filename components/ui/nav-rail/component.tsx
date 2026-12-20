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
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface NavRailItem {
  id: string;
  label: string;
  icon: ReactNode;
  badge?: string;
  group?: string;
  disabled?: boolean;
}

export interface NavRailProps extends Omit<HTMLAttributes<HTMLElement>, "onChange"> {
  ref?: Ref<HTMLElement>;
  items: ReadonlyArray<NavRailItem>;
  activeId?: string;
  defaultActiveId?: string;
  onActiveChange?: (id: string) => void;
  collapsed?: boolean;
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  collapsible?: boolean;
  ariaLabel?: string;
  effect?: ReactNode;
}

interface NavRailGroup {
  name: string | undefined;
  entries: Array<{ item: NavRailItem; flatIndex: number }>;
}

export function NavRail({
  ref,
  items,
  activeId,
  defaultActiveId,
  onActiveChange,
  collapsed,
  defaultCollapsed = false,
  onCollapsedChange,
  collapsible = true,
  ariaLabel,
  effect,
  className,
  id,
  "aria-label": nativeAriaLabel,
  ...rest
}: NavRailProps) {
  const generatedId = useId();
  const railId = id ?? generatedId;

  const firstEnabledId = items.find((item) => !item.disabled)?.id ?? "";
  const isActiveControlled = activeId !== undefined;
  const [internalActiveId, setInternalActiveId] = useState<string>(
    defaultActiveId ?? firstEnabledId,
  );
  const currentActiveId = isActiveControlled ? activeId : internalActiveId;

  const isCollapsedControlled = collapsed !== undefined;
  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(defaultCollapsed);
  const isCollapsed = isCollapsedControlled ? collapsed : internalCollapsed;

  const listRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const toggleIconRef = useRef<SVGSVGElement | null>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const labelRefs = useRef<Array<HTMLSpanElement | null>>([]);

  const pillAnimRef = useRef<JSAnimation | null>(null);
  const toggleAnimRef = useRef<JSAnimation | null>(null);
  const labelsAnimRef = useRef<JSAnimation | null>(null);
  const pressAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const hasInitializedPillRef = useRef<boolean>(false);
  const prevCollapsedRef = useRef<boolean>(isCollapsed);

  const activeIndex = items.findIndex((item) => item.id === currentActiveId);
  const firstEnabledIndex = items.findIndex((item) => !item.disabled);

  const groups = useMemo<NavRailGroup[]>(() => {
    const ordered: NavRailGroup[] = [];
    const byName = new Map<string, NavRailGroup>();

    items.forEach((item, flatIndex) => {
      const key = item.group ?? "__ungrouped__";
      let bucket = byName.get(key);
      if (!bucket) {
        bucket = { name: item.group, entries: [] };
        byName.set(key, bucket);
        ordered.push(bucket);
      }
      bucket.entries.push({ item, flatIndex });
    });

    return ordered;
  }, [items]);

  const syncPill = useCallback(
    (shouldAnimate: boolean) => {
      const pill = pillRef.current;
      const list = listRef.current;
      if (!pill || !list) return;

      const activeBtn = activeIndex >= 0 ? itemRefs.current[activeIndex] : null;
      if (!activeBtn) {
        pill.style.opacity = "0";
        return;
      }

      const listRect = list.getBoundingClientRect();
      const btnRect = activeBtn.getBoundingClientRect();
      const targetY = Math.round(btnRect.top - listRect.top + list.scrollTop);
      const targetH = Math.round(btnRect.height);

      pillAnimRef.current?.cancel();
      pillAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedPillRef.current) {
        pill.style.height = `${targetH}px`;
        pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
        pill.style.opacity = "1";
        hasInitializedPillRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      pillAnimRef.current = animate(pill, {
        translateY: targetY,
        height: targetH,
        ease: spring({ stiffness: 430, damping: 29, mass: 0.84 }),
      });
    },
    [activeIndex],
  );

  useIsomorphicLayoutEffect(() => {
    syncPill(true);
  }, [syncPill, items.length, isCollapsed]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      syncPill(false);
    });
    observer.observe(list);
    for (const btn of itemRefs.current) {
      if (btn) observer.observe(btn);
    }

    return () => {
      observer.disconnect();
    };
  }, [items, syncPill]);

  useEffect(() => {
    const didChange = prevCollapsedRef.current !== isCollapsed;
    prevCollapsedRef.current = isCollapsed;

    const icon = toggleIconRef.current;
    const labels = labelRefs.current.filter((el): el is HTMLSpanElement => el !== null);

    toggleAnimRef.current?.cancel();
    labelsAnimRef.current?.cancel();

    const reduced = prefersReducedMotion();

    if (icon) {
      if (reduced || !didChange) {
        icon.style.transform = isCollapsed ? "rotate(180deg)" : "";
      } else {
        toggleAnimRef.current = animate(icon, {
          rotate: isCollapsed ? [0, 180] : [180, 0],
          ease: spring({ stiffness: 440, damping: 25, mass: 0.78 }),
          onComplete: () => {
            if (!isCollapsed) {
              icon.style.transform = "";
            }
          },
        });
      }
    }

    if (labels.length > 0 && didChange) {
      if (reduced) {
        for (const label of labels) {
          label.style.opacity = isCollapsed ? "0" : "1";
          label.style.transform = "";
        }
      } else if (!isCollapsed) {
        labelsAnimRef.current = animate(labels, {
          opacity: [0, 1],
          translateX: [-6, 0],
          delay: stagger(24),
          duration: 210,
          ease: "out(3)",
          onComplete: () => {
            for (const label of labels) {
              label.style.transform = "";
              label.style.opacity = "";
            }
          },
        });
      } else {
        for (const label of labels) {
          label.style.transform = "";
          label.style.opacity = "";
        }
      }
    }
  }, [isCollapsed]);

  useEffect(() => {
    const pressMap = pressAnimsRef.current;
    return () => {
      pillAnimRef.current?.cancel();
      toggleAnimRef.current?.cancel();
      labelsAnimRef.current?.cancel();
      pressMap.forEach((anim) => anim.cancel());
      pressMap.clear();
    };
  }, []);

  const selectItem = useCallback(
    (index: number, shouldFocus: boolean) => {
      const target = items[index];
      if (!target || target.disabled) return;
      if (!isActiveControlled) {
        setInternalActiveId(target.id);
      }
      if (target.id !== currentActiveId) {
        onActiveChange?.(target.id);
      }
      if (shouldFocus) {
        itemRefs.current[index]?.focus();
      }
    },
    [currentActiveId, isActiveControlled, items, onActiveChange],
  );

  const toggleCollapsed = useCallback(() => {
    if (!collapsible) return;
    const next = !isCollapsed;
    if (!isCollapsedControlled) {
      setInternalCollapsed(next);
    }
    onCollapsedChange?.(next);
  }, [collapsible, isCollapsed, isCollapsedControlled, onCollapsedChange]);

  const triggerPress = useCallback((index: number, pressed: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = itemRefs.current[index];
    if (!btn) return;
    pressAnimsRef.current.get(index)?.cancel();
    const anim = pressed
      ? animate(btn, {
          scale: 0.975,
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
    pressAnimsRef.current.set(index, anim);
  }, []);

  const findEnabledFrom = useCallback(
    (start: number, step: 1 | -1): number => {
      const len = items.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const idx = (start + i * step + len) % len;
        if (!items[idx]?.disabled) return idx;
      }
      return -1;
    },
    [items],
  );

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLButtonElement>) => {
      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          const next = findEnabledFrom(index + 1, 1);
          if (next >= 0) selectItem(next, true);
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          const prev = findEnabledFrom(index - 1, -1);
          if (prev >= 0) selectItem(prev, true);
          break;
        }
        case "Home": {
          event.preventDefault();
          const first = findEnabledFrom(0, 1);
          if (first >= 0) selectItem(first, true);
          break;
        }
        case "End": {
          event.preventDefault();
          const last = findEnabledFrom(items.length - 1, -1);
          if (last >= 0) selectItem(last, true);
          break;
        }
        default:
          break;
      }
    },
    [findEnabledFrom, items.length, selectItem],
  );

  const handlePointerDown = (
    index: number,
    disabled: boolean | undefined,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!disabled && event.button === 0) {
      triggerPress(index, true);
    }
  };

  return (
    <nav
      ref={ref}
      id={railId}
      aria-label={ariaLabel ?? nativeAriaLabel ?? "Primary navigation"}
      className={cn("thesa-nav-rail", className)}
      data-state={isCollapsed ? "collapsed" : "expanded"}
      data-collapsed={isCollapsed ? "true" : "false"}
      data-active-id={currentActiveId}
      {...rest}
    >
      {effect ? (
        <span className="thesa-nav-rail__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-nav-rail__surface">
        {collapsible ? (
          <div className="thesa-nav-rail__header">
            <button
              type="button"
              className="thesa-nav-rail__toggle"
              aria-expanded={!isCollapsed}
              aria-label={isCollapsed ? "Expand navigation rail" : "Collapse navigation rail"}
              onClick={toggleCollapsed}
            >
              <span className="thesa-nav-rail__icon" aria-hidden="true">
                <svg
                  ref={toggleIconRef}
                  className="thesa-nav-rail__toggle-icon"
                  width="16"
                  height="16"
                  viewBox="0 0 16 16"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M10 3.5L5.5 8L10 12.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </span>
              <span className="thesa-nav-rail__brand" aria-hidden={isCollapsed}>
                Workspace
              </span>
            </button>
          </div>
        ) : null}

        <div ref={listRef} className="thesa-nav-rail__list" role="list">
          <span ref={pillRef} className="thesa-nav-rail__pill" aria-hidden="true" />

          {groups.map((group, groupIdx) => (
            <div
              key={group.name ?? `group-${groupIdx}`}
              className="thesa-nav-rail__group"
              data-grouped={groupIdx > 0 ? "true" : "false"}
            >
              {group.name ? (
                <div className="thesa-nav-rail__group-label" aria-hidden={isCollapsed}>
                  {group.name}
                </div>
              ) : null}

              <div className="thesa-nav-rail__items">
                {group.entries.map(({ item, flatIndex }) => {
                  const isActive = item.id === currentActiveId;
                  const isTabbable =
                    !item.disabled &&
                    (isActive || (activeIndex < 0 && flatIndex === firstEnabledIndex));

                  return (
                    <div key={item.id} role="listitem" className="thesa-nav-rail__listitem">
                      <button
                        ref={(node) => {
                          itemRefs.current[flatIndex] = node;
                        }}
                        type="button"
                        className="thesa-nav-rail__item"
                        aria-current={isActive ? "page" : undefined}
                        aria-label={isCollapsed ? item.label : undefined}
                        title={isCollapsed ? item.label : undefined}
                        disabled={item.disabled}
                        tabIndex={isTabbable ? 0 : -1}
                        data-active={isActive ? "true" : "false"}
                        data-disabled={item.disabled ? "true" : undefined}
                        onClick={() => selectItem(flatIndex, false)}
                        onPointerDown={(e) => handlePointerDown(flatIndex, item.disabled, e)}
                        onPointerUp={() => triggerPress(flatIndex, false)}
                        onPointerLeave={() => triggerPress(flatIndex, false)}
                        onPointerCancel={() => triggerPress(flatIndex, false)}
                        onKeyDown={(e) => handleKeyDown(flatIndex, e)}
                      >
                        <span className="thesa-nav-rail__icon" aria-hidden="true">
                          {item.icon}
                        </span>
                        <span
                          ref={(node) => {
                            labelRefs.current[flatIndex] = node;
                          }}
                          className="thesa-nav-rail__label"
                        >
                          {item.label}
                        </span>
                        {item.badge ? (
                          <span className="thesa-nav-rail__badge">{item.badge}</span>
                        ) : null}
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </nav>
  );
}

export default NavRail;
