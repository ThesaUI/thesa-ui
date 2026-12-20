"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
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

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

export type FloatMenuAlign = "start" | "end";
export type FloatMenuSide = "bottom" | "top";

export interface FloatMenuItem {
  id: string;
  label: string;
  shortcut?: string;
  destructive?: boolean;
  separator?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface FloatMenuProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Content rendered inside the anchored trigger button. */
  trigger: ReactNode;
  /** Menu items rendered inside the floating surface. */
  items: ReadonlyArray<FloatMenuItem>;
  /** Horizontal alignment of the floating menu relative to the trigger. */
  align?: FloatMenuAlign;
  /** Vertical placement side relative to the trigger; dynamically updates transform-origin. */
  side?: FloatMenuSide;
  /** Controlled open state. */
  open?: boolean;
  /** Initial uncontrolled open state. */
  defaultOpen?: boolean;
  /** Callback invoked whenever open state changes. */
  onOpenChange?: (open: boolean) => void;
  /** Optional controlled active highlight index (useful for automated previews). */
  activeIndex?: number;
  /** Automatically focuses the menu surface when opened. Defaults to true. */
  autoFocusMenu?: boolean;
  /** Renders an animated directional chevron inside the trigger button. Defaults to true. */
  showChevron?: boolean;
  /** Optional decorative effect layer rendered behind menu content. */
  effect?: ReactNode;
  /** Forwarded ref to the root wrapper element. */
  ref?: Ref<HTMLDivElement>;
}

function resolveTransformOrigin(side: FloatMenuSide, align: FloatMenuAlign): string {
  const vertical = side === "top" ? "bottom" : "top";
  const horizontal = align === "end" ? "right" : "left";
  return `${vertical} ${horizontal}`;
}

export function FloatMenu({
  trigger,
  items,
  align = "start",
  side = "bottom",
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  activeIndex: controlledActiveIndex,
  autoFocusMenu = true,
  showChevron = true,
  effect,
  className,
  ref,
  ...rest
}: FloatMenuProps) {
  const baseId = useId();
  const menuId = `${baseId}-menu`;

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const [rendered, setRendered] = useState(isOpen);

  const actionableItems = useMemo(
    () =>
      items
        .map((item, rawIndex) => ({ item, rawIndex }))
        .filter(({ item }) => item.label.trim().length > 0),
    [items],
  );

  const firstEnabledIdx = useMemo(
    () => actionableItems.findIndex(({ item }) => !item.disabled),
    [actionableItems],
  );

  const [internalActive, setInternalActive] = useState<number>(firstEnabledIdx);

  const activeIdx = useMemo(() => {
    if (actionableItems.length === 0) return -1;
    const candidate =
      controlledActiveIndex !== undefined ? controlledActiveIndex : internalActive;
    if (candidate >= 0 && candidate < actionableItems.length) {
      const entry = actionableItems[candidate];
      if (entry && !entry.item.disabled) return candidate;
    }
    return firstEnabledIdx;
  }, [controlledActiveIndex, internalActive, actionableItems, firstEnabledIdx]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const popoverRef = useRef<HTMLDivElement | null>(null);
  const capsuleRef = useRef<HTMLSpanElement | null>(null);
  const capsuleSheenRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const menuAnimRef = useRef<JSAnimation | null>(null);
  const capsuleAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const triggerAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const capsuleMeasuredRef = useRef(false);
  const chevronMountedRef = useRef(false);

  const setOpen = useCallback(
    (next: boolean, returnFocus = false) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
      if (!next && returnFocus && autoFocusMenu) {
        triggerRef.current?.focus();
      }
    },
    [controlledOpen, onOpenChange, autoFocusMenu],
  );

  // Sync rendered state on open
  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      capsuleMeasuredRef.current = false;
      if (controlledActiveIndex === undefined) {
        setInternalActive(firstEnabledIdx);
      }
    }
  }, [isOpen, firstEnabledIdx, controlledActiveIndex]);

  // Animate trigger chevron rotation smoothly
  useEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;

    chevronAnimRef.current?.cancel();
    const closedDeg = side === "top" ? 180 : 0;
    const targetDeg = isOpen ? (side === "top" ? 0 : 180) : closedDeg;

    if (!chevronMountedRef.current || prefersReducedMotion()) {
      chevronMountedRef.current = true;
      chevron.style.transform = `rotate(${targetDeg}deg)`;
      return;
    }

    chevronAnimRef.current = animate(chevron, {
      rotate: targetDeg,
      ease: spring({ stiffness: 460, damping: 24, mass: 0.72 }),
    });
  }, [isOpen, side]);

  // Dynamic anchor transform-origin fast spring pop-in (scale 0.9 -> 1 + fade) / crisp close
  useLayoutEffect(() => {
    const popover = popoverRef.current;
    if (!rendered || !popover) return;

    menuAnimRef.current?.cancel();
    menuAnimRef.current = null;

    const travelY = side === "top" ? 6 : -6;
    popover.style.transformOrigin = resolveTransformOrigin(side, align);

    if (isOpen) {
      if (prefersReducedMotion()) {
        popover.style.opacity = "1";
        popover.style.transform = "";
      } else {
        menuAnimRef.current = animate(popover, {
          opacity: [0, 1],
          scale: [0.9, 1],
          translateY: [travelY, 0],
          ease: spring({ stiffness: 520, damping: 28, mass: 0.72 }),
          onComplete: () => {
            popover.style.transform = "";
          },
        });
      }

      if (autoFocusMenu) {
        const frameId = window.requestAnimationFrame(() => {
          popover.focus({ preventScroll: true });
        });
        return () => window.cancelAnimationFrame(frameId);
      }
      return;
    }

    if (prefersReducedMotion()) {
      setRendered(false);
    } else {
      menuAnimRef.current = animate(popover, {
        opacity: 0,
        scale: 0.92,
        translateY: travelY * 0.65,
        duration: 110,
        ease: "out(3)",
        onComplete: () => setRendered(false),
      });
    }
  }, [isOpen, rendered, autoFocusMenu, side, align]);

  // Outside click dismissal
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      if (event.target instanceof Node && !root.contains(event.target)) {
        setOpen(false, false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen, setOpen]);

  // Cleanup animations on unmount
  useEffect(() => {
    return () => {
      menuAnimRef.current?.cancel();
      capsuleAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      triggerAnimRef.current?.cancel();
      chevronAnimRef.current?.cancel();
    };
  }, []);

  // Gliding rounded hover/focus highlight capsule with subtle luminous sheen pulse
  const syncCapsule = useCallback(
    (instant: boolean) => {
      const capsule = capsuleRef.current;
      const sheen = capsuleSheenRef.current;
      if (!capsule) return;

      capsuleAnimRef.current?.cancel();
      capsuleAnimRef.current = null;
      sheenAnimRef.current?.cancel();
      sheenAnimRef.current = null;

      if (activeIdx < 0) {
        capsule.style.opacity = "0";
        return;
      }

      const row = itemRefs.current.get(activeIdx);
      if (!row) {
        capsule.style.opacity = "0";
        return;
      }

      const targetY = row.offsetTop;
      capsule.style.height = `${row.offsetHeight}px`;

      if (instant || prefersReducedMotion()) {
        capsule.style.transform = `translate3d(0px, ${targetY}px, 0px)`;
        capsule.style.opacity = "1";
        if (sheen) {
          sheen.style.opacity = "0";
          sheen.style.transform = "translate3d(-110%, 0, 0)";
        }
      } else {
        capsuleAnimRef.current = animate(capsule, {
          translateY: targetY,
          opacity: 1,
          ease: spring({ stiffness: 520, damping: 30, mass: 0.72 }),
        });

        if (sheen) {
          sheenAnimRef.current = animate(sheen, {
            translateX: ["-110%", "145%"],
            opacity: [0, 0.9, 0],
            duration: 380,
            ease: "out(2)",
          });
        }
      }
    },
    [activeIdx],
  );

  useLayoutEffect(() => {
    if (!rendered || !isOpen) return;
    const instant = !capsuleMeasuredRef.current;
    syncCapsule(instant);
    if (activeIdx >= 0) {
      capsuleMeasuredRef.current = true;
    }
  }, [rendered, isOpen, activeIdx, items, syncCapsule]);

  const animateTriggerPress = (pressed: boolean) => {
    const btn = triggerRef.current;
    if (!btn || prefersReducedMotion()) return;
    triggerAnimRef.current?.cancel();
    triggerAnimRef.current = animate(btn, {
      scale: pressed ? 0.96 : 1,
      ease: spring({ stiffness: 480, damping: 24, mass: 0.72 }),
      onComplete: () => {
        if (!pressed) {
          btn.style.transform = "";
        }
      },
    });
  };

  const moveSelection = useCallback(
    (direction: 1 | -1) => {
      if (actionableItems.length === 0) return;
      const start = activeIdx < 0 ? (direction === 1 ? -1 : 0) : activeIdx;
      for (let step = 1; step <= actionableItems.length; step += 1) {
        const next =
          (start + direction * step + actionableItems.length) %
          actionableItems.length;
        const candidate = actionableItems[next];
        if (candidate && !candidate.item.disabled) {
          setInternalActive(next);
          return;
        }
      }
    },
    [actionableItems, activeIdx],
  );

  const jumpEdge = useCallback(
    (edge: "start" | "end") => {
      if (actionableItems.length === 0) return;
      if (edge === "start") {
        const idx = actionableItems.findIndex(({ item }) => !item.disabled);
        if (idx >= 0) setInternalActive(idx);
      } else {
        for (let idx = actionableItems.length - 1; idx >= 0; idx -= 1) {
          const entry = actionableItems[idx];
          if (entry && !entry.item.disabled) {
            setInternalActive(idx);
            return;
          }
        }
      }
    },
    [actionableItems],
  );

  const selectEntry = useCallback(
    (entry: { item: FloatMenuItem; rawIndex: number } | undefined) => {
      if (!entry || entry.item.disabled) return;
      entry.item.onSelect?.();
      setOpen(false, true);
    },
    [setOpen],
  );

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      if (!isOpen) {
        setOpen(true, false);
        jumpEdge("start");
      } else {
        moveSelection(1);
      }
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        setOpen(true, false);
        jumpEdge("end");
      } else {
        moveSelection(-1);
      }
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setOpen(false, true);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveSelection(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveSelection(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      jumpEdge("start");
    } else if (event.key === "End") {
      event.preventDefault();
      jumpEdge("end");
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectEntry(actionableItems[activeIdx]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false, true);
    } else if (event.key === "Tab") {
      setOpen(false, false);
    }
  };

  const activeEntry = activeIdx >= 0 ? actionableItems[activeIdx] : undefined;
  const activeDestructive = Boolean(activeEntry?.item.destructive);

  const rawToActionIndex = useMemo(() => {
    const map = new Map<number, number>();
    actionableItems.forEach(({ rawIndex }, actIdx) => {
      map.set(rawIndex, actIdx);
    });
    return map;
  }, [actionableItems]);

  const originValue = resolveTransformOrigin(side, align);

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      data-open={isOpen ? "true" : "false"}
      data-state={isOpen ? "open" : "closed"}
      data-align={align}
      data-side={side}
      className={cn("thesa-float-menu", className)}
      {...rest}
    >
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-controls={rendered ? menuId : undefined}
        className="thesa-float-menu__trigger"
        onPointerDown={() => animateTriggerPress(true)}
        onPointerUp={() => animateTriggerPress(false)}
        onPointerLeave={() => animateTriggerPress(false)}
        onClick={() => setOpen(!isOpen, false)}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="thesa-float-menu__trigger-content">{trigger}</span>
        {showChevron ? (
          <svg
            ref={chevronRef}
            className="thesa-float-menu__chevron"
            viewBox="0 0 16 16"
            width="14"
            height="14"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M4.25 6.25L8 10L11.75 6.25"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </button>

      {rendered ? (
        <div
          ref={popoverRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-activedescendant={
            activeEntry ? `${baseId}-item-${activeEntry.item.id}` : undefined
          }
          data-align={align}
          data-side={side}
          style={{ transformOrigin: originValue }}
          className={cn(
            "thesa-float-menu__surface",
            align === "end"
              ? "thesa-float-menu__surface--end"
              : "thesa-float-menu__surface--start",
            side === "top"
              ? "thesa-float-menu__surface--top"
              : "thesa-float-menu__surface--bottom",
          )}
          onKeyDown={handleMenuKeyDown}
        >
          {effect ? (
            <span className="thesa-float-menu__effect" aria-hidden="true">
              {effect}
            </span>
          ) : null}

          <span className="thesa-float-menu__rim" aria-hidden="true" />

          <div className="thesa-float-menu__items">
            <span
              ref={capsuleRef}
              className="thesa-float-menu__capsule"
              data-destructive={activeDestructive ? "true" : "false"}
              aria-hidden="true"
            >
              <span ref={capsuleSheenRef} className="thesa-float-menu__capsule-sheen" />
            </span>

            {items.map((item, rawIndex) => {
              const actIdx = rawToActionIndex.get(rawIndex);
              const isActionable = actIdx !== undefined;
              const isActive = isActionable && actIdx === activeIdx;

              return (
                <Fragment key={item.id}>
                  {item.separator ? (
                    <div
                      role="separator"
                      className="thesa-float-menu__spacer"
                    />
                  ) : null}

                  {isActionable ? (
                    <button
                      id={`${baseId}-item-${item.id}`}
                      ref={(node) => {
                        if (node) {
                          itemRefs.current.set(actIdx, node);
                        } else {
                          itemRefs.current.delete(actIdx);
                        }
                      }}
                      type="button"
                      role="menuitem"
                      tabIndex={-1}
                      disabled={item.disabled}
                      aria-disabled={item.disabled || undefined}
                      data-active={isActive ? "true" : "false"}
                      data-destructive={item.destructive ? "true" : "false"}
                      className="thesa-float-menu__item"
                      onPointerEnter={(event) => {
                        if (
                          event.pointerType !== "touch" &&
                          !item.disabled &&
                          controlledActiveIndex === undefined
                        ) {
                          setInternalActive(actIdx);
                        }
                      }}
                      onFocus={() => {
                        if (!item.disabled && controlledActiveIndex === undefined) {
                          setInternalActive(actIdx);
                        }
                      }}
                      onClick={() => selectEntry({ item, rawIndex })}
                    >
                      <span className="thesa-float-menu__label">{item.label}</span>
                      {item.shortcut ? (
                        <kbd className="thesa-float-menu__shortcut">
                          {item.shortcut}
                        </kbd>
                      ) : null}
                    </button>
                  ) : null}
                </Fragment>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default FloatMenu;
