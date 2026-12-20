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

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

export interface MenuStripItem {
  id: string;
  label: string;
  shortcut?: string;
  destructive?: boolean;
  disabled?: boolean;
  onSelect?: () => void;
}

export interface MenuStripMenu {
  id: string;
  label: string;
  items: ReadonlyArray<MenuStripItem>;
}

export interface MenuStripProps extends HTMLAttributes<HTMLDivElement> {
  menus: ReadonlyArray<MenuStripMenu>;
  activeMenuId?: string | null;
  defaultActiveMenuId?: string | null;
  onActiveMenuChange?: (id: string | null) => void;
  autoFocusMenu?: boolean;
  ariaLabel?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function MenuStrip({
  menus,
  activeMenuId,
  defaultActiveMenuId = null,
  onActiveMenuChange,
  autoFocusMenu = true,
  ariaLabel = "Application menu",
  effect,
  className,
  ref,
  ...rest
}: MenuStripProps) {
  const baseId = useId();
  const isControlled = activeMenuId !== undefined;
  const [internalActiveId, setInternalActiveId] = useState<string | null>(defaultActiveMenuId);
  const currentMenuId = isControlled ? activeMenuId : internalActiveId;

  const [hoveredTriggerIdx, setHoveredTriggerIdx] = useState<number>(-1);
  const [activeRowIdx, setActiveRowIdx] = useState<number>(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerPillRef = useRef<HTMLSpanElement | null>(null);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const rowCapsuleRef = useRef<HTMLSpanElement | null>(null);
  const rowRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const triggerPillAnimRef = useRef<JSAnimation | null>(null);
  const panelAnimRef = useRef<JSAnimation | null>(null);
  const rowCapsuleAnimRef = useRef<JSAnimation | null>(null);
  const hasPlacedTriggerPillRef = useRef<boolean>(false);
  const hasPlacedRowCapsuleRef = useRef<boolean>(false);

  const activeMenuIdx = useMemo(
    () => menus.findIndex((m) => m.id === currentMenuId),
    [menus, currentMenuId],
  );
  const activeMenu = activeMenuIdx >= 0 ? menus[activeMenuIdx] ?? null : null;
  const isOpen = activeMenu !== null;

  const setActiveMenu = useCallback(
    (nextId: string | null) => {
      if (!isControlled) setInternalActiveId(nextId);
      onActiveMenuChange?.(nextId);
    },
    [isControlled, onActiveMenuChange],
  );

  // Reset highlighted row when switching menus
  useEffect(() => {
    if (!activeMenu) {
      hasPlacedRowCapsuleRef.current = false;
      return;
    }
    const firstEnabled = activeMenu.items.findIndex((item) => !item.disabled);
    setActiveRowIdx(firstEnabled >= 0 ? firstEnabled : -1);
    hasPlacedRowCapsuleRef.current = false;
  }, [activeMenu]);

  const pillTargetIdx = hoveredTriggerIdx >= 0 ? hoveredTriggerIdx : activeMenuIdx;

  const syncTriggerPill = useCallback((index: number, instant = false) => {
    const pill = triggerPillRef.current;
    if (!pill) return;

    const btn = index >= 0 ? triggerRefs.current[index] : null;
    if (!btn) {
      triggerPillAnimRef.current?.cancel();
      triggerPillAnimRef.current = null;
      pill.style.opacity = "0";
      hasPlacedTriggerPillRef.current = false;
      return;
    }

    const x = Math.round(btn.offsetLeft);
    const w = Math.round(btn.offsetWidth);

    triggerPillAnimRef.current?.cancel();
    triggerPillAnimRef.current = null;
    pill.style.width = `${w}px`;

    if (instant || prefersReducedMotion() || !hasPlacedTriggerPillRef.current) {
      pill.style.transform = `translate3d(${x}px, 0, 0)`;
      pill.style.opacity = "1";
      hasPlacedTriggerPillRef.current = true;
      return;
    }

    pill.style.opacity = "1";
    triggerPillAnimRef.current = animate(pill, {
      translateX: x,
      ease: spring({ stiffness: 490, damping: 31, mass: 0.76 }),
      onComplete: () => {
        pill.style.transform = `translate3d(${x}px, 0, 0)`;
      },
    });
  }, []);

  useIsomorphicLayoutEffect(() => {
    syncTriggerPill(pillTargetIdx, false);
  }, [pillTargetIdx, menus.length, syncTriggerPill]);

  // Position panel under active trigger and run origin-aware spring pop-out
  useIsomorphicLayoutEffect(() => {
    const panel = panelRef.current;
    const trigger = activeMenuIdx >= 0 ? triggerRefs.current[activeMenuIdx] : null;
    if (!isOpen || !panel || !trigger) return;

    const leftOffset = Math.round(trigger.offsetLeft);
    panel.style.left = `${leftOffset}px`;

    if (prefersReducedMotion()) {
      panel.style.opacity = "";
      panel.style.transform = "";
    } else {
      panelAnimRef.current?.cancel();
      panelAnimRef.current = animate(panel, {
        opacity: [0, 1],
        scale: [0.95, 1],
        translateY: [-6, 0],
        ease: spring({ stiffness: 520, damping: 28, mass: 0.72 }),
        onComplete: () => {
          panel.style.opacity = "";
          panel.style.transform = "";
        },
      });
    }

    if (autoFocusMenu) {
      panel.focus({ preventScroll: true });
    }

    return () => {
      panelAnimRef.current?.cancel();
      panelAnimRef.current = null;
      panel.style.opacity = "";
      panel.style.transform = "";
    };
  }, [activeMenuIdx, autoFocusMenu, isOpen]);

  // Gliding integer-positioned active row capsule
  const syncRowCapsule = useCallback(
    (index: number, instant = false) => {
      const capsule = rowCapsuleRef.current;
      if (!capsule || !isOpen) return;

      const row = index >= 0 ? rowRefs.current[index] : null;
      const item = activeMenu?.items[index];
      if (!row || !item || item.disabled) {
        capsule.style.opacity = "0";
        return;
      }

      const y = Math.round(row.offsetTop);
      const h = Math.round(row.offsetHeight);

      rowCapsuleAnimRef.current?.cancel();
      rowCapsuleAnimRef.current = null;
      capsule.style.height = `${h}px`;
      capsule.dataset.destructive = item.destructive ? "true" : "false";

      if (instant || prefersReducedMotion() || !hasPlacedRowCapsuleRef.current) {
        capsule.style.transform = `translate3d(0, ${y}px, 0)`;
        capsule.style.opacity = "1";
        hasPlacedRowCapsuleRef.current = true;
        return;
      }

      capsule.style.opacity = "1";
      rowCapsuleAnimRef.current = animate(capsule, {
        translateY: y,
        ease: spring({ stiffness: 500, damping: 32, mass: 0.72 }),
        onComplete: () => {
          capsule.style.transform = `translate3d(0, ${y}px, 0)`;
        },
      });
    },
    [activeMenu, isOpen],
  );

  useIsomorphicLayoutEffect(() => {
    syncRowCapsule(activeRowIdx, false);
  }, [activeRowIdx, activeMenu, syncRowCapsule]);

  // Outside click and Escape dismiss
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setActiveMenu(null);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
    };
  }, [isOpen, setActiveMenu]);

  useEffect(() => {
    return () => {
      triggerPillAnimRef.current?.cancel();
      panelAnimRef.current?.cancel();
      rowCapsuleAnimRef.current?.cancel();
    };
  }, []);

  const switchMenuByDelta = useCallback(
    (delta: number) => {
      if (menus.length === 0) return;
      const start = activeMenuIdx >= 0 ? activeMenuIdx : 0;
      const nextIdx = (start + delta + menus.length) % menus.length;
      const nextMenu = menus[nextIdx];
      if (nextMenu) {
        setActiveMenu(nextMenu.id);
        if (!autoFocusMenu) {
          triggerRefs.current[nextIdx]?.focus();
        }
      }
    },
    [activeMenuIdx, autoFocusMenu, menus, setActiveMenu],
  );

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const nextIdx = (index + 1) % menus.length;
      triggerRefs.current[nextIdx]?.focus();
      if (isOpen && menus[nextIdx]) setActiveMenu(menus[nextIdx].id);
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prevIdx = (index - 1 + menus.length) % menus.length;
      triggerRefs.current[prevIdx]?.focus();
      if (isOpen && menus[prevIdx]) setActiveMenu(menus[prevIdx].id);
    } else if (event.key === "ArrowDown" || event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const menu = menus[index];
      if (menu) setActiveMenu(menu.id);
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setActiveMenu(null);
    }
  };

  const handlePanelKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (!activeMenu) return;

    if (event.key === "Escape") {
      event.preventDefault();
      setActiveMenu(null);
      if (activeMenuIdx >= 0) {
        triggerRefs.current[activeMenuIdx]?.focus();
      }
      return;
    }

    if (event.key === "ArrowRight") {
      event.preventDefault();
      switchMenuByDelta(1);
      return;
    }

    if (event.key === "ArrowLeft") {
      event.preventDefault();
      switchMenuByDelta(-1);
      return;
    }

    const enabledIndices = activeMenu.items
      .map((item, idx) => (!item.disabled ? idx : -1))
      .filter((idx) => idx >= 0);
    if (enabledIndices.length === 0) return;

    if (event.key === "ArrowDown") {
      event.preventDefault();
      const pos = enabledIndices.indexOf(activeRowIdx);
      const next = enabledIndices[(pos + 1) % enabledIndices.length] ?? enabledIndices[0] ?? 0;
      setActiveRowIdx(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const pos = enabledIndices.indexOf(activeRowIdx);
      const prev =
        enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length] ??
        enabledIndices[enabledIndices.length - 1] ??
        0;
      setActiveRowIdx(prev);
    } else if (event.key === "Home") {
      event.preventDefault();
      setActiveRowIdx(enabledIndices[0] ?? 0);
    } else if (event.key === "End") {
      event.preventDefault();
      setActiveRowIdx(enabledIndices[enabledIndices.length - 1] ?? 0);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      const chosen = activeMenu.items[activeRowIdx];
      if (chosen && !chosen.disabled) {
        chosen.onSelect?.();
        setActiveMenu(null);
        if (activeMenuIdx >= 0 && autoFocusMenu) {
          triggerRefs.current[activeMenuIdx]?.focus();
        }
      }
    }
  };

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      data-state={isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      className={cn("thesa-menu-strip", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-menu-strip__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div
        role="menubar"
        aria-label={ariaLabel}
        className="thesa-menu-strip__bar"
        onPointerLeave={() => setHoveredTriggerIdx(-1)}
      >
        <span ref={triggerPillRef} className="thesa-menu-strip__trigger-pill" aria-hidden="true" />

        {menus.map((menu, index) => {
          const isMenuOpen = activeMenu?.id === menu.id;
          return (
            <button
              key={menu.id}
              ref={(node) => {
                triggerRefs.current[index] = node;
              }}
              type="button"
              role="menuitem"
              aria-haspopup="menu"
              aria-expanded={isMenuOpen}
              aria-controls={`${baseId}-menu-${menu.id}`}
              data-active={isMenuOpen ? "true" : "false"}
              className="thesa-menu-strip__trigger"
              onPointerEnter={() => {
                setHoveredTriggerIdx(index);
                if (isOpen && activeMenu?.id !== menu.id) {
                  setActiveMenu(menu.id);
                }
              }}
              onFocus={() => setHoveredTriggerIdx(index)}
              onClick={() => setActiveMenu(isMenuOpen ? null : menu.id)}
              onKeyDown={(e) => handleTriggerKeyDown(e, index)}
            >
              {menu.label}
            </button>
          );
        })}
      </div>

      {isOpen && activeMenu ? (
        <div
          id={`${baseId}-menu-${activeMenu.id}`}
          ref={panelRef}
          role="menu"
          aria-label={activeMenu.label}
          tabIndex={-1}
          className="thesa-menu-strip__panel"
          onKeyDown={handlePanelKeyDown}
        >
          <span
            ref={rowCapsuleRef}
            className="thesa-menu-strip__row-capsule"
            aria-hidden="true"
          />

          {activeMenu.items.map((item, idx) => {
            const isHighlighted = idx === activeRowIdx && !item.disabled;
            return (
              <button
                key={item.id}
                ref={(node) => {
                  rowRefs.current[idx] = node;
                }}
                type="button"
                role="menuitem"
                disabled={item.disabled}
                data-active={isHighlighted ? "true" : "false"}
                data-destructive={item.destructive ? "true" : "false"}
                className="thesa-menu-strip__row"
                onPointerEnter={() => {
                  if (!item.disabled) setActiveRowIdx(idx);
                }}
                onClick={() => {
                  if (item.disabled) return;
                  item.onSelect?.();
                  setActiveMenu(null);
                  if (activeMenuIdx >= 0 && autoFocusMenu) {
                    triggerRefs.current[activeMenuIdx]?.focus();
                  }
                }}
              >
                <span className="thesa-menu-strip__row-label">{item.label}</span>
                {item.shortcut ? (
                  <kbd className="thesa-menu-strip__shortcut">{item.shortcut}</kbd>
                ) : null}
              </button>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}

export default MenuStrip;
