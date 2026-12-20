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
  type MouseEvent,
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

export interface ContextSheetItem {
  id: string;
  label: string;
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
  group?: string;
  onSelect?: () => void;
}

export interface ContextSheetProps extends HTMLAttributes<HTMLDivElement> {
  /** Action rows rendered inside the sculpted context menu. */
  items: ReadonlyArray<ContextSheetItem>;
  /** Target surface content that responds to right-click and Shift+F10. */
  children: ReactNode;
  /** Focus-free preview toggle that displays the context menu inside the surface. */
  previewOpen?: boolean;
  /** Optional controlled highlighted index (useful for automated showcase previews). */
  activeIndex?: number;
  /** Callback fired when menu visibility changes. */
  onOpenChange?: (open: boolean) => void;
  /** Accessible label for the fallback menu trigger button. */
  triggerLabel?: string;
  /** Optional decorative effect layer rendered behind menu rows. */
  effect?: ReactNode;
  /** Forwarded ref to the root target wrapper. */
  ref?: Ref<HTMLDivElement>;
}

interface MenuPosition {
  x: number;
  y: number;
  origin: string;
}

export function ContextSheet({
  items,
  children,
  previewOpen,
  activeIndex: controlledActiveIndex,
  onOpenChange,
  triggerLabel = "Open context menu",
  effect,
  className,
  onContextMenu,
  onKeyDown,
  ref,
  ...rest
}: ContextSheetProps) {
  const baseId = useId();
  const menuId = `${baseId}-menu`;

  const isPreviewControlled = previewOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(Boolean(previewOpen));
  const isOpen = isPreviewControlled ? previewOpen : internalOpen;
  const [mounted, setMounted] = useState(isOpen);

  const [position, setPosition] = useState<MenuPosition>({
    x: 24,
    y: 24,
    origin: "top left",
  });

  const firstEnabledIdx = useMemo(
    () => items.findIndex((item) => !item.disabled),
    [items],
  );

  const [internalActive, setInternalActive] = useState<number>(firstEnabledIdx);

  const activeIdx = useMemo(() => {
    if (items.length === 0) return -1;
    const candidate =
      controlledActiveIndex !== undefined ? controlledActiveIndex : internalActive;
    if (candidate >= 0 && candidate < items.length && !items[candidate]?.disabled) {
      return candidate;
    }
    return firstEnabledIdx;
  }, [controlledActiveIndex, internalActive, items, firstEnabledIdx]);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const fallbackBtnRef = useRef<HTMLButtonElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const capsuleRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const pendingCoordsRef = useRef<{ rawX: number; rawY: number } | null>(null);

  const menuAnimRef = useRef<JSAnimation | null>(null);
  const capsuleAnimRef = useRef<JSAnimation | null>(null);
  const capsuleMeasuredRef = useRef(false);

  const closeMenu = useCallback(
    (restoreFocus = false) => {
      if (!isPreviewControlled) {
        setInternalOpen(false);
      }
      onOpenChange?.(false);
      if (restoreFocus && !isPreviewControlled) {
        fallbackBtnRef.current?.focus();
      }
    },
    [isPreviewControlled, onOpenChange],
  );

  const clampAndPlace = useCallback((rawX: number, rawY: number) => {
    const root = rootRef.current;
    const menu = menuRef.current;
    if (!root) return;

    const rootW = root.clientWidth;
    const rootH = root.clientHeight;
    const menuW = menu ? menu.offsetWidth : 216;
    const menuH = menu ? menu.offsetHeight : 180;
    const pad = 8;

    let x = rawX;
    let y = rawY;
    let originX: "left" | "right" = "left";
    let originY: "top" | "bottom" = "top";

    if (x + menuW > rootW - pad) {
      x = Math.max(pad, rawX - menuW);
      originX = "right";
    }
    if (x + menuW > rootW - pad) {
      x = Math.max(pad, rootW - menuW - pad);
    }
    if (x < pad) x = pad;

    if (y + menuH > rootH - pad) {
      y = Math.max(pad, rawY - menuH);
      originY = "bottom";
    }
    if (y + menuH > rootH - pad) {
      y = Math.max(pad, rootH - menuH - pad);
    }
    if (y < pad) y = pad;

    setPosition({
      x: Math.round(x),
      y: Math.round(y),
      origin: `${originY} ${originX}`,
    });
  }, []);

  const openAt = useCallback(
    (rawX: number, rawY: number) => {
      pendingCoordsRef.current = { rawX, rawY };
      capsuleMeasuredRef.current = false;
      if (controlledActiveIndex === undefined) {
        setInternalActive(firstEnabledIdx);
      }
      if (!isPreviewControlled) {
        setInternalOpen(true);
      }
      setMounted(true);
      onOpenChange?.(true);
      clampAndPlace(rawX, rawY);
    },
    [clampAndPlace, controlledActiveIndex, firstEnabledIdx, isPreviewControlled, onOpenChange],
  );

  useEffect(() => {
    if (isOpen) {
      setMounted(true);
      capsuleMeasuredRef.current = false;
      if (controlledActiveIndex === undefined) {
        setInternalActive(firstEnabledIdx);
      }
      if (isPreviewControlled) {
        const root = rootRef.current;
        if (root) {
          const defaultX = Math.max(12, Math.round((root.clientWidth - 216) / 2));
          pendingCoordsRef.current = { rawX: defaultX, rawY: 16 };
        }
      }
    }
  }, [isOpen, isPreviewControlled, firstEnabledIdx, controlledActiveIndex]);

  // Clamp exact measured dimensions once mounted and animate origin-aware spring pop-in
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!mounted || !menu) return;

    if (pendingCoordsRef.current) {
      const { rawX, rawY } = pendingCoordsRef.current;
      pendingCoordsRef.current = null;
      clampAndPlace(rawX, rawY);
    }

    menuAnimRef.current?.cancel();
    menuAnimRef.current = null;

    if (isOpen) {
      if (prefersReducedMotion()) {
        menu.style.opacity = "1";
        menu.style.transform = "";
      } else {
        menuAnimRef.current = animate(menu, {
          opacity: [0, 1],
          scale: [0.92, 1],
          ease: spring({ stiffness: 520, damping: 28, mass: 0.72 }),
          onComplete: () => {
            menu.style.transform = "";
          },
        });
      }

      if (!isPreviewControlled) {
        const frameId = window.requestAnimationFrame(() => {
          menu.focus({ preventScroll: true });
        });
        return () => window.cancelAnimationFrame(frameId);
      }
      return;
    }

    if (prefersReducedMotion()) {
      menu.style.opacity = "0";
      setMounted(false);
    } else {
      menuAnimRef.current = animate(menu, {
        opacity: 0,
        scale: 0.94,
        duration: 110,
        ease: "out(3)",
        onComplete: () => setMounted(false),
      });
    }
  }, [isOpen, mounted, isPreviewControlled, clampAndPlace]);

  // Gliding rounded pill highlight (exact integer translateY, zero scaleY distortion)
  const syncCapsule = useCallback(
    (instant: boolean) => {
      const capsule = capsuleRef.current;
      if (!capsule) return;

      capsuleAnimRef.current?.cancel();
      capsuleAnimRef.current = null;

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
        return;
      }

      capsule.style.opacity = "1";
      capsuleAnimRef.current = animate(capsule, {
        translateY: targetY,
        ease: spring({ stiffness: 520, damping: 32, mass: 0.65 }),
      });
    },
    [activeIdx],
  );

  useLayoutEffect(() => {
    if (!mounted || !isOpen) return;
    const instant = !capsuleMeasuredRef.current;
    capsuleMeasuredRef.current = true;
    syncCapsule(instant);
  }, [mounted, isOpen, activeIdx, items, syncCapsule]);

  // Outside click dismissal
  useEffect(() => {
    if (!isOpen || isPreviewControlled) return;

    const handlePointerDown = (event: PointerEvent) => {
      const menu = menuRef.current;
      if (!menu) return;
      if (event.target instanceof Node && !menu.contains(event.target)) {
        closeMenu(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen, isPreviewControlled, closeMenu]);

  useEffect(() => {
    return () => {
      menuAnimRef.current?.cancel();
      capsuleAnimRef.current?.cancel();
    };
  }, []);

  const stepActive = useCallback(
    (delta: 1 | -1) => {
      if (items.length === 0) return;
      const start = activeIdx < 0 ? 0 : activeIdx;
      for (let i = 1; i <= items.length; i += 1) {
        const next = (start + delta * i + items.length) % items.length;
        if (!items[next]?.disabled) {
          setInternalActive(next);
          return;
        }
      }
    },
    [items, activeIdx],
  );

  const selectItem = useCallback(
    (item: ContextSheetItem) => {
      if (item.disabled) return;
      item.onSelect?.();
      closeMenu(true);
    },
    [closeMenu],
  );

  const handleContextMenu = (event: MouseEvent<HTMLDivElement>) => {
    onContextMenu?.(event);
    if (event.defaultPrevented || isPreviewControlled) return;
    event.preventDefault();
    const root = rootRef.current;
    if (!root) return;
    const rect = root.getBoundingClientRect();
    openAt(event.clientX - rect.left, event.clientY - rect.top);
  };

  const handleTargetKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (isPreviewControlled) return;
    if ((event.shiftKey && event.key === "F10") || event.key === "ContextMenu") {
      event.preventDefault();
      const root = rootRef.current;
      if (!root) return;
      openAt(Math.round(root.clientWidth * 0.45), Math.round(root.clientHeight * 0.35));
    }
  };

  const handleFallbackClick = () => {
    if (isPreviewControlled) return;
    if (isOpen) {
      closeMenu(false);
      return;
    }
    const root = rootRef.current;
    const btn = fallbackBtnRef.current;
    if (!root || !btn) {
      openAt(16, 40);
      return;
    }
    openAt(btn.offsetLeft - 180, btn.offsetTop + btn.offsetHeight + 6);
  };

  const handleMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      stepActive(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      stepActive(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      if (firstEnabledIdx >= 0) setInternalActive(firstEnabledIdx);
    } else if (event.key === "End") {
      event.preventDefault();
      for (let i = items.length - 1; i >= 0; i -= 1) {
        if (!items[i]?.disabled) {
          setInternalActive(i);
          break;
        }
      }
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const entry = items[activeIdx];
      if (entry && !entry.disabled) {
        selectItem(entry);
      }
    } else if (event.key === "Escape") {
      event.preventDefault();
      event.stopPropagation();
      closeMenu(true);
    } else if (event.key === "Tab") {
      closeMenu(false);
    }
  };

  const activeItem = activeIdx >= 0 ? items[activeIdx] : undefined;

  return (
    <div
      {...rest}
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      className={cn("thesa-context-sheet", className)}
      data-state={isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      onContextMenu={handleContextMenu}
      onKeyDown={handleTargetKeyDown}
    >
      <div className="thesa-context-sheet__surface" tabIndex={isPreviewControlled ? undefined : 0}>
        {children}
      </div>

      {!isPreviewControlled ? (
        <button
          ref={fallbackBtnRef}
          type="button"
          className="thesa-context-sheet__fallback"
          aria-label={triggerLabel}
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-controls={mounted ? menuId : undefined}
          onClick={handleFallbackClick}
        >
          <svg
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            aria-hidden="true"
          >
            <circle cx="3" cy="7" r="1.2" fill="currentColor" />
            <circle cx="7" cy="7" r="1.2" fill="currentColor" />
            <circle cx="11" cy="7" r="1.2" fill="currentColor" />
          </svg>
        </button>
      ) : null}

      {mounted ? (
        <div
          ref={menuRef}
          id={menuId}
          role="menu"
          tabIndex={-1}
          aria-activedescendant={activeItem ? `${menuId}-item-${activeItem.id}` : undefined}
          className="thesa-context-sheet__menu"
          style={{
            left: `${position.x}px`,
            top: `${position.y}px`,
            transformOrigin: position.origin,
          }}
          onKeyDown={handleMenuKeyDown}
        >
          {effect ? (
            <span className="thesa-context-sheet__effect" aria-hidden="true">
              {effect}
            </span>
          ) : null}

          <span className="thesa-context-sheet__rim" aria-hidden="true" />

          <div className="thesa-context-sheet__items">
            <span
              ref={capsuleRef}
              className="thesa-context-sheet__capsule"
              data-destructive={activeItem?.destructive ? "true" : "false"}
              aria-hidden="true"
            />

            {items.map((item, idx) => {
              const prevGroup = idx > 0 ? items[idx - 1]?.group : undefined;
              const needsGroupGap = idx > 0 && item.group !== prevGroup;
              const isActive = idx === activeIdx;

              return (
                <Fragment key={item.id}>
                  {needsGroupGap ? (
                    <span className="thesa-context-sheet__group-gap" aria-hidden="true" />
                  ) : null}
                  <button
                    ref={(node) => {
                      if (node) {
                        itemRefs.current.set(idx, node);
                      } else {
                        itemRefs.current.delete(idx);
                      }
                    }}
                    id={`${menuId}-item-${item.id}`}
                    type="button"
                    role="menuitem"
                    disabled={item.disabled}
                    tabIndex={-1}
                    data-active={isActive ? "true" : "false"}
                    data-destructive={item.destructive ? "true" : "false"}
                    className="thesa-context-sheet__item"
                    onPointerEnter={() => {
                      if (!item.disabled && controlledActiveIndex === undefined) {
                        setInternalActive(idx);
                      }
                    }}
                    onClick={() => selectItem(item)}
                  >
                    <span className="thesa-context-sheet__label">{item.label}</span>
                    {item.shortcut ? (
                      <span className="thesa-context-sheet__shortcut">{item.shortcut}</span>
                    ) : null}
                  </button>
                </Fragment>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ContextSheet;
