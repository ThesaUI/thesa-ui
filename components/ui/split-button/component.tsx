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
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type SplitButtonVariant = "primary" | "secondary";
export type SplitButtonSize = "sm" | "md";
export type SplitButtonAlign = "start" | "end";
export type SplitButtonSide = "bottom" | "top";

export interface SplitButtonItem {
  id: string;
  label: string;
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface SplitButtonProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  label: ReactNode;
  onPrimaryClick?: () => void;
  items: ReadonlyArray<SplitButtonItem>;
  variant?: SplitButtonVariant;
  size?: SplitButtonSize;
  align?: SplitButtonAlign;
  side?: SplitButtonSide;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  activeIndex?: number;
  autoFocusMenu?: boolean;
  disabled?: boolean;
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

function resolveTransformOrigin(side: SplitButtonSide, align: SplitButtonAlign): string {
  const vertical = side === "top" ? "bottom" : "top";
  const horizontal = align === "end" ? "right" : "left";
  return `${vertical} ${horizontal}`;
}

export function SplitButton({
  label,
  onPrimaryClick,
  items,
  variant = "primary",
  size = "md",
  align = "end",
  side = "bottom",
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  activeIndex: controlledActiveIndex,
  autoFocusMenu = true,
  disabled = false,
  effect,
  className,
  ref,
  ...rest
}: SplitButtonProps) {
  const baseId = useId();
  const menuId = `${baseId}-menu`;

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = !disabled && (controlledOpen !== undefined ? controlledOpen : uncontrolledOpen);
  const [rendered, setRendered] = useState(isOpen);
  const [primaryPressed, setPrimaryPressed] = useState(false);
  const [triggerPressed, setTriggerPressed] = useState(false);

  const firstEnabledIdx = useMemo(
    () => items.findIndex((item) => !item.disabled),
    [items],
  );

  const [internalActive, setInternalActive] = useState<number>(firstEnabledIdx);

  const activeIdx = useMemo(() => {
    if (items.length === 0) return -1;
    const candidate =
      controlledActiveIndex !== undefined ? controlledActiveIndex : internalActive;
    if (candidate >= 0 && candidate < items.length) {
      const entry = items[candidate];
      if (entry && !entry.disabled) return candidate;
    }
    return firstEnabledIdx;
  }, [controlledActiveIndex, internalActive, items, firstEnabledIdx]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const primaryRef = useRef<HTMLButtonElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const capsuleRef = useRef<HTMLSpanElement | null>(null);
  const capsuleSheenRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());

  const primaryAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const triggerAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const menuAnimRef = useRef<JSAnimation | null>(null);
  const capsuleAnimRef = useRef<JSAnimation | null>(null);
  const capsuleSheenAnimRef = useRef<JSAnimation | null>(null);

  const chevronMountedRef = useRef(false);
  const capsuleMeasuredRef = useRef(false);

  const setMergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const setOpen = useCallback(
    (next: boolean, returnFocus = false) => {
      if (disabled && next) return;
      if (controlledOpen === undefined) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
      if (!next && returnFocus && autoFocusMenu) {
        triggerRef.current?.focus();
      }
    },
    [disabled, controlledOpen, onOpenChange, autoFocusMenu],
  );

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
      capsuleMeasuredRef.current = false;
      if (controlledActiveIndex === undefined) {
        setInternalActive(firstEnabledIdx);
      }
    }
  }, [isOpen, firstEnabledIdx, controlledActiveIndex]);

  // Animate chevron 180deg spring rotation
  useEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;

    chevronAnimRef.current?.cancel();
    const closedDeg = side === "top" ? 180 : 0;
    const targetDeg = isOpen ? (side === "top" ? 0 : 180) : closedDeg;

    if (!chevronMountedRef.current || prefersReducedMotion()) {
      chevronMountedRef.current = true;
      chevron.style.transform = targetDeg === 0 ? "" : `rotate(${targetDeg}deg)`;
      return;
    }

    chevronAnimRef.current = animate(chevron, {
      rotate: targetDeg,
      ease: spring({ stiffness: 460, damping: 24, mass: 0.72 }),
      onComplete: () => {
        if (targetDeg === 0) {
          chevron.style.transform = "";
        }
      },
    });
  }, [isOpen, side]);

  // Dynamic transform-origin spring pop-in / crisp close
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!rendered || !menu) return;

    menuAnimRef.current?.cancel();
    menuAnimRef.current = null;

    const travelY = side === "top" ? 6 : -6;
    menu.style.transformOrigin = resolveTransformOrigin(side, align);

    if (isOpen) {
      if (prefersReducedMotion()) {
        menu.style.opacity = "1";
        menu.style.transform = "";
      } else {
        menuAnimRef.current = animate(menu, {
          opacity: [0, 1],
          scale: [0.92, 1],
          translateY: [travelY, 0],
          ease: spring({ stiffness: 520, damping: 28, mass: 0.72 }),
          onComplete: () => {
            menu.style.transform = "";
          },
        });
      }

      if (autoFocusMenu) {
        const frameId = window.requestAnimationFrame(() => {
          menu.focus({ preventScroll: true });
        });
        return () => window.cancelAnimationFrame(frameId);
      }
      return;
    }

    if (prefersReducedMotion()) {
      setRendered(false);
    } else {
      menuAnimRef.current = animate(menu, {
        opacity: 0,
        scale: 0.94,
        translateY: Math.round(travelY * 0.65),
        duration: 110,
        ease: "out(3)",
        onComplete: () => setRendered(false),
      });
    }
  }, [isOpen, rendered, autoFocusMenu, side, align]);

  // Gliding rounded pill highlight capsule (exact integer height + translate3d)
  const syncCapsule = useCallback(
    (instant: boolean) => {
      const capsule = capsuleRef.current;
      const sheen = capsuleSheenRef.current;
      if (!capsule) return;

      capsuleAnimRef.current?.cancel();
      capsuleAnimRef.current = null;
      capsuleSheenAnimRef.current?.cancel();
      capsuleSheenAnimRef.current = null;

      if (activeIdx < 0) {
        capsule.style.opacity = "0";
        return;
      }

      const row = itemRefs.current.get(activeIdx);
      if (!row) {
        capsule.style.opacity = "0";
        return;
      }

      const targetY = Math.round(row.offsetTop);
      const targetH = Math.round(row.offsetHeight);
      capsule.style.height = `${targetH}px`;

      if (instant || prefersReducedMotion()) {
        capsule.style.transform = `translate3d(0px, ${targetY}px, 0px)`;
        capsule.style.opacity = "1";
        if (sheen) {
          sheen.style.opacity = "0";
          sheen.style.transform = "translate3d(-110%, 0, 0)";
        }
        return;
      }

      capsuleAnimRef.current = animate(capsule, {
        translateY: targetY,
        opacity: 1,
        ease: spring({ stiffness: 560, damping: 32, mass: 0.7 }),
        onComplete: () => {
          capsule.style.transform = `translate3d(0px, ${targetY}px, 0px)`;
        },
      });

      if (sheen) {
        capsuleSheenAnimRef.current = animate(sheen, {
          translateX: ["-110%", "230%"],
          opacity: [0, 0.72, 0],
          duration: 380,
          ease: "out(2)",
        });
      }
    },
    [activeIdx],
  );

  useLayoutEffect(() => {
    if (!rendered || !isOpen) return;
    const instant = !capsuleMeasuredRef.current;
    capsuleMeasuredRef.current = true;
    syncCapsule(instant);
  }, [rendered, isOpen, activeIdx, syncCapsule]);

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

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      primaryAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      triggerAnimRef.current?.cancel();
      chevronAnimRef.current?.cancel();
      menuAnimRef.current?.cancel();
      capsuleAnimRef.current?.cancel();
      capsuleSheenAnimRef.current?.cancel();
    };
  }, []);

  const triggerPrimaryShimmer = useCallback(() => {
    const sheen = sheenRef.current;
    if (!sheen || disabled || prefersReducedMotion()) return;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = animate(sheen, {
      translateX: ["-135%", "275%"],
      opacity: [0, 0.92, 0],
      duration: 580,
      ease: "out(2)",
    });
  }, [disabled]);

  const animatePrimaryPress = useCallback(
    (down: boolean) => {
      const el = primaryRef.current;
      if (!el || prefersReducedMotion()) return;
      if (down && disabled) return;
      primaryAnimRef.current?.cancel();
      if (down) {
        primaryAnimRef.current = animate(el, {
          scale: 0.97,
          duration: 75,
          ease: "outQuad",
        });
      } else {
        primaryAnimRef.current = animate(el, {
          scale: 1,
          ease: spring({ stiffness: 540, damping: 24, mass: 0.72 }),
          onComplete: () => {
            el.style.transform = "";
          },
        });
      }
    },
    [disabled],
  );

  const animateTriggerPress = useCallback(
    (down: boolean) => {
      const el = triggerRef.current;
      if (!el || prefersReducedMotion()) return;
      if (down && disabled) return;
      triggerAnimRef.current?.cancel();
      if (down) {
        triggerAnimRef.current = animate(el, {
          scale: 0.95,
          duration: 75,
          ease: "outQuad",
        });
      } else {
        triggerAnimRef.current = animate(el, {
          scale: 1,
          ease: spring({ stiffness: 540, damping: 24, mass: 0.72 }),
          onComplete: () => {
            el.style.transform = "";
          },
        });
      }
    },
    [disabled],
  );

  const moveActive = useCallback(
    (direction: 1 | -1) => {
      if (items.length === 0) return;
      let cursor = activeIdx;
      for (let step = 0; step < items.length; step += 1) {
        cursor = (cursor + direction + items.length) % items.length;
        const candidate = items[cursor];
        if (candidate && !candidate.disabled) {
          setInternalActive(cursor);
          return;
        }
      }
    },
    [items, activeIdx],
  );

  const selectItem = useCallback(
    (item: SplitButtonItem) => {
      if (item.disabled) return;
      item.onSelect?.();
      setOpen(false, true);
    },
    [setOpen],
  );

  const handlePrimaryPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    setPrimaryPressed(true);
    animatePrimaryPress(true);
  };

  const handlePrimaryPointerUp = () => {
    if (primaryPressed) {
      setPrimaryPressed(false);
      animatePrimaryPress(false);
    }
  };

  const handlePrimaryKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === " " || event.key === "Enter") {
      setPrimaryPressed(true);
      animatePrimaryPress(true);
    }
  };

  const handlePrimaryKeyUp = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === " " || event.key === "Enter") {
      setPrimaryPressed(false);
      animatePrimaryPress(false);
    }
  };

  const handleTriggerPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (disabled || event.button !== 0) return;
    setTriggerPressed(true);
    animateTriggerPress(true);
  };

  const handleTriggerPointerUp = () => {
    if (triggerPressed) {
      setTriggerPressed(false);
      animateTriggerPress(false);
    }
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (disabled) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true, false);
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setOpen(false, true);
    }
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape") {
      event.preventDefault();
      setOpen(false, true);
      return;
    }
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveActive(1);
      return;
    }
    if (event.key === "ArrowUp") {
      event.preventDefault();
      moveActive(-1);
      return;
    }
    if (event.key === "Home") {
      event.preventDefault();
      if (firstEnabledIdx >= 0) setInternalActive(firstEnabledIdx);
      return;
    }
    if (event.key === "End") {
      event.preventDefault();
      for (let i = items.length - 1; i >= 0; i -= 1) {
        const candidate = items[i];
        if (candidate && !candidate.disabled) {
          setInternalActive(i);
          break;
        }
      }
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const activeEntry = activeIdx >= 0 ? items[activeIdx] : undefined;
      if (activeEntry) {
        selectItem(activeEntry);
      }
      return;
    }
    if (event.key === "Tab") {
      setOpen(false, false);
    }
  };

  const activeItem = activeIdx >= 0 ? items[activeIdx] : undefined;
  const activeDescendantId =
    isOpen && activeItem ? `${menuId}-item-${activeItem.id}` : undefined;

  return (
    <div
      ref={setMergedRef}
      className={cn("thesa-split-button", className)}
      data-variant={variant}
      data-size={size}
      data-open={isOpen ? "true" : "false"}
      data-state={disabled ? "disabled" : isOpen ? "open" : "idle"}
      data-disabled={disabled ? "true" : "false"}
      {...rest}
    >
      <div className="thesa-split-button__shell">
        {effect ? (
          <span className="thesa-split-button__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <button
          ref={primaryRef}
          type="button"
          className="thesa-split-button__primary"
          disabled={disabled}
          data-pressed={primaryPressed ? "true" : "false"}
          onClick={() => {
            if (disabled) return;
            onPrimaryClick?.();
          }}
          onPointerEnter={triggerPrimaryShimmer}
          onPointerDown={handlePrimaryPointerDown}
          onPointerUp={handlePrimaryPointerUp}
          onPointerLeave={handlePrimaryPointerUp}
          onPointerCancel={handlePrimaryPointerUp}
          onKeyDown={handlePrimaryKeyDown}
          onKeyUp={handlePrimaryKeyUp}
        >
          <span className="thesa-split-button__sheen-clip" aria-hidden="true">
            <span ref={sheenRef} className="thesa-split-button__sheen" />
          </span>
          <span className="thesa-split-button__label">{label}</span>
        </button>

        <button
          ref={triggerRef}
          type="button"
          className="thesa-split-button__trigger"
          disabled={disabled}
          aria-label="More actions"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-controls={rendered ? menuId : undefined}
          data-pressed={triggerPressed ? "true" : "false"}
          onClick={() => setOpen(!isOpen, false)}
          onPointerDown={handleTriggerPointerDown}
          onPointerUp={handleTriggerPointerUp}
          onPointerLeave={handleTriggerPointerUp}
          onPointerCancel={handleTriggerPointerUp}
          onKeyDown={handleTriggerKeyDown}
        >
          <svg
            ref={chevronRef}
            className="thesa-split-button__chevron"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M3.5 5.25L7 8.75L10.5 5.25"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {rendered ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-activedescendant={activeDescendantId}
          className={cn(
            "thesa-split-button__menu",
            `thesa-split-button__menu--${side}`,
            `thesa-split-button__menu--${align}`,
          )}
          onKeyDown={handleMenuKeyDown}
        >
          <div className="thesa-split-button__items">
            <span
              ref={capsuleRef}
              className="thesa-split-button__capsule"
              data-destructive={activeItem?.destructive ? "true" : "false"}
              aria-hidden="true"
            >
              <span ref={capsuleSheenRef} className="thesa-split-button__capsule-sheen" />
            </span>

            {items.map((item, idx) => {
              const isActive = idx === activeIdx;
              return (
                <button
                  key={item.id}
                  id={`${menuId}-item-${item.id}`}
                  ref={(node) => {
                    if (node) {
                      itemRefs.current.set(idx, node);
                    } else {
                      itemRefs.current.delete(idx);
                    }
                  }}
                  type="button"
                  role="menuitem"
                  tabIndex={-1}
                  disabled={item.disabled}
                  aria-disabled={item.disabled ? "true" : undefined}
                  className="thesa-split-button__item"
                  data-active={isActive ? "true" : "false"}
                  data-destructive={item.destructive ? "true" : "false"}
                  onPointerEnter={() => {
                    if (!item.disabled) setInternalActive(idx);
                  }}
                  onClick={() => selectItem(item)}
                >
                  <span className="thesa-split-button__item-label">{item.label}</span>
                  {item.shortcut ? (
                    <span className="thesa-split-button__shortcut">{item.shortcut}</span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default SplitButton;
