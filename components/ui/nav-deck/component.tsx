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

export interface NavDeckLink {
  title: string;
  description: string;
  href?: string;
  badge?: string;
}

export interface NavDeckItem {
  id: string;
  label: string;
  href?: string;
  links?: ReadonlyArray<NavDeckLink>;
}

export interface NavDeckProps extends HTMLAttributes<HTMLElement> {
  items: ReadonlyArray<NavDeckItem>;
  activeMenuId?: string | null;
  defaultActiveMenuId?: string | null;
  onActiveMenuChange?: (id: string | null) => void;
  ariaLabel?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function NavDeck({
  items,
  activeMenuId,
  defaultActiveMenuId = null,
  onActiveMenuChange,
  ariaLabel = "Main navigation",
  effect,
  className,
  ref,
  ...rest
}: NavDeckProps) {
  const baseId = useId();
  const isControlled = activeMenuId !== undefined;
  const [internalActiveId, setInternalActiveId] = useState<string | null>(defaultActiveMenuId);
  const currentMenuId = isControlled ? activeMenuId : internalActiveId;

  const [hoveredIdx, setHoveredIdx] = useState<number>(-1);
  const [viewportSize, setViewportSize] = useState<{ width: number; height: number } | null>(null);

  const rootRef = useRef<HTMLElement | null>(null);
  const railRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLSpanElement | null>(null);
  const triggerRefs = useRef<Array<HTMLElement | null>>([]);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const highlightAnimRef = useRef<JSAnimation | null>(null);
  const viewportXAnimRef = useRef<JSAnimation | null>(null);
  const viewportOpenAnimRef = useRef<JSAnimation | null>(null);
  const contentSlideAnimRef = useRef<JSAnimation | null>(null);
  const hasPlacedHighlightRef = useRef<boolean>(false);
  const hasPlacedViewportRef = useRef<boolean>(false);
  const prevMenuIdxRef = useRef<number>(-1);

  const activeIndex = useMemo(
    () => items.findIndex((item) => item.id === currentMenuId && (item.links?.length ?? 0) > 0),
    [items, currentMenuId],
  );
  const activeItem = activeIndex >= 0 ? items[activeIndex] ?? null : null;
  const isOpen = activeItem !== null;

  const setActiveMenu = useCallback(
    (nextId: string | null) => {
      if (!isControlled) setInternalActiveId(nextId);
      onActiveMenuChange?.(nextId);
    },
    [isControlled, onActiveMenuChange],
  );

  const highlightTargetIdx = hoveredIdx >= 0 ? hoveredIdx : activeIndex;

  const syncHighlight = useCallback(
    (index: number, instant = false) => {
      const pill = highlightRef.current;
      if (!pill) return;

      const trigger = index >= 0 ? triggerRefs.current[index] : null;
      if (!trigger) {
        highlightAnimRef.current?.cancel();
        highlightAnimRef.current = null;
        pill.style.opacity = "0";
        hasPlacedHighlightRef.current = false;
        return;
      }

      const x = Math.round(trigger.offsetLeft);
      const w = Math.round(trigger.offsetWidth);

      highlightAnimRef.current?.cancel();
      highlightAnimRef.current = null;
      pill.style.width = `${w}px`;

      if (instant || prefersReducedMotion() || !hasPlacedHighlightRef.current) {
        pill.style.transform = `translate3d(${x}px, 0, 0)`;
        pill.style.opacity = "1";
        hasPlacedHighlightRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      highlightAnimRef.current = animate(pill, {
        translateX: x,
        ease: spring({ stiffness: 470, damping: 30, mass: 0.78 }),
        onComplete: () => {
          pill.style.transform = `translate3d(${x}px, 0, 0)`;
        },
      });
    },
    [],
  );

  useIsomorphicLayoutEffect(() => {
    syncHighlight(highlightTargetIdx, false);
  }, [highlightTargetIdx, items.length, syncHighlight]);

  const measureAndPositionViewport = useCallback(
    (instant = false) => {
      const viewport = viewportRef.current;
      const content = contentRef.current;
      const rail = railRef.current;
      const trigger = activeIndex >= 0 ? triggerRefs.current[activeIndex] : null;

      if (!viewport || !content || !rail || !trigger || !isOpen) return;

      const contentW = Math.round(content.offsetWidth);
      const contentH = Math.round(content.offsetHeight);
      setViewportSize((prev) =>
        prev && prev.width === contentW && prev.height === contentH
          ? prev
          : { width: contentW, height: contentH },
      );

      const railW = rail.offsetWidth;
      const triggerCenter = trigger.offsetLeft + trigger.offsetWidth / 2;
      const rawX = Math.round(triggerCenter - contentW / 2);
      const maxOffset = Math.max(0, railW - contentW);
      const clampedX = Math.max(0, Math.min(rawX, maxOffset));

      viewportXAnimRef.current?.cancel();
      viewportXAnimRef.current = null;

      if (instant || prefersReducedMotion() || !hasPlacedViewportRef.current) {
        viewport.style.transform = `translate3d(${clampedX}px, 0, 0)`;
        hasPlacedViewportRef.current = true;
        return;
      }

      viewportXAnimRef.current = animate(viewport, {
        translateX: clampedX,
        ease: spring({ stiffness: 420, damping: 30, mass: 0.86 }),
        onComplete: () => {
          viewport.style.transform = `translate3d(${clampedX}px, 0, 0)`;
        },
      });
    },
    [activeIndex, isOpen],
  );

  useIsomorphicLayoutEffect(() => {
    if (!isOpen) {
      hasPlacedViewportRef.current = false;
      prevMenuIdxRef.current = -1;
      return;
    }

    const viewport = viewportRef.current;
    const content = contentRef.current;
    const prevIdx = prevMenuIdxRef.current;
    const direction = prevIdx >= 0 && prevIdx !== activeIndex ? (activeIndex > prevIdx ? 1 : -1) : 0;
    prevMenuIdxRef.current = activeIndex;

    const wasClosed = prevIdx === -1;
    measureAndPositionViewport(wasClosed);

    if (prefersReducedMotion()) {
      if (viewport) viewport.style.opacity = "";
      if (content) {
        content.style.opacity = "";
        content.style.transform = "";
      }
      return;
    }

    if (wasClosed && viewport) {
      viewportOpenAnimRef.current?.cancel();
      viewportOpenAnimRef.current = animate(viewport, {
        opacity: [0, 1],
        duration: 180,
        ease: "out(3)",
        onComplete: () => {
          viewport.style.opacity = "";
        },
      });
    }

    if (content) {
      contentSlideAnimRef.current?.cancel();
      const startX = direction === 0 ? 0 : direction * 18;
      const startY = direction === 0 ? -6 : 0;
      contentSlideAnimRef.current = animate(content, {
        opacity: [0, 1],
        translateX: [startX, 0],
        translateY: [startY, 0],
        duration: 210,
        ease: "out(3)",
        onComplete: () => {
          content.style.opacity = "";
          content.style.transform = "";
        },
      });
    }

    return () => {
      viewportOpenAnimRef.current?.cancel();
      contentSlideAnimRef.current?.cancel();
      if (viewport) viewport.style.opacity = "";
      if (content) {
        content.style.opacity = "";
        content.style.transform = "";
      }
    };
  }, [activeIndex, isOpen, measureAndPositionViewport]);

  // Outside click and Escape dismiss
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setActiveMenu(null);
      }
    };

    const handleKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setActiveMenu(null);
        const trigger = activeIndex >= 0 ? triggerRefs.current[activeIndex] : null;
        if (trigger && rootRef.current?.contains(document.activeElement)) {
          trigger.focus();
        }
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, isOpen, setActiveMenu]);

  useEffect(() => {
    return () => {
      highlightAnimRef.current?.cancel();
      viewportXAnimRef.current?.cancel();
      viewportOpenAnimRef.current?.cancel();
      contentSlideAnimRef.current?.cancel();
    };
  }, []);

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLElement>, index: number) => {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      const next = (index + 1) % items.length;
      triggerRefs.current[next]?.focus();
      const nextItem = items[next];
      if (isOpen) {
        setActiveMenu(nextItem?.links?.length ? nextItem.id : null);
      }
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      const prev = (index - 1 + items.length) % items.length;
      triggerRefs.current[prev]?.focus();
      const prevItem = items[prev];
      if (isOpen) {
        setActiveMenu(prevItem?.links?.length ? prevItem.id : null);
      }
    } else if (event.key === "ArrowDown" && items[index]?.links?.length) {
      event.preventDefault();
      setActiveMenu(items[index].id);
    }
  };

  return (
    <nav
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      aria-label={ariaLabel}
      data-state={isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      className={cn("thesa-nav-deck", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-nav-deck__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div
        ref={railRef}
        className="thesa-nav-deck__rail"
        onPointerLeave={() => setHoveredIdx(-1)}
      >
        <span ref={highlightRef} className="thesa-nav-deck__highlight" aria-hidden="true" />

        {items.map((item, index) => {
          const hasMenu = Boolean(item.links && item.links.length > 0);
          const isMenuOpen = hasMenu && activeItem?.id === item.id;

          if (!hasMenu && item.href) {
            return (
              <a
                key={item.id}
                ref={(node) => {
                  triggerRefs.current[index] = node;
                }}
                href={item.href}
                className="thesa-nav-deck__trigger"
                data-active="false"
                onPointerEnter={() => {
                  setHoveredIdx(index);
                  if (isOpen) setActiveMenu(null);
                }}
                onFocus={() => setHoveredIdx(index)}
                onKeyDown={(e) => handleTriggerKeyDown(e, index)}
              >
                <span className="thesa-nav-deck__trigger-label">{item.label}</span>
              </a>
            );
          }

          return (
            <button
              key={item.id}
              ref={(node) => {
                triggerRefs.current[index] = node;
              }}
              type="button"
              aria-expanded={hasMenu ? isMenuOpen : undefined}
              aria-controls={hasMenu ? `${baseId}-viewport` : undefined}
              data-active={isMenuOpen ? "true" : "false"}
              className="thesa-nav-deck__trigger"
              onPointerEnter={() => {
                setHoveredIdx(index);
                if (isOpen && hasMenu) setActiveMenu(item.id);
              }}
              onFocus={() => setHoveredIdx(index)}
              onClick={() => {
                if (!hasMenu) {
                  setActiveMenu(null);
                  return;
                }
                setActiveMenu(isMenuOpen ? null : item.id);
              }}
              onKeyDown={(e) => handleTriggerKeyDown(e, index)}
            >
              <span className="thesa-nav-deck__trigger-label">{item.label}</span>
              {hasMenu ? (
                <svg
                  className="thesa-nav-deck__chevron"
                  data-open={isMenuOpen ? "true" : "false"}
                  width="12"
                  height="12"
                  viewBox="0 0 12 12"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M3 4.5L6 7.5L9 4.5" />
                </svg>
              ) : null}
            </button>
          );
        })}
      </div>

      {isOpen && activeItem?.links ? (
        <div
          id={`${baseId}-viewport`}
          ref={viewportRef}
          className="thesa-nav-deck__viewport"
          style={
            viewportSize
              ? { width: `${viewportSize.width}px`, height: `${viewportSize.height}px` }
              : undefined
          }
        >
          <div key={activeItem.id} ref={contentRef} className="thesa-nav-deck__panel">
            <ul
              className="thesa-nav-deck__grid"
              data-columns={activeItem.links.length >= 4 ? "2" : "1"}
            >
              {activeItem.links.map((link) => (
                <li key={link.title} className="thesa-nav-deck__cell">
                  <a
                    href={link.href ?? "#"}
                    className="thesa-nav-deck__link"
                    onClick={(e) => {
                      if (!link.href || link.href === "#") e.preventDefault();
                      setActiveMenu(null);
                    }}
                  >
                    <span className="thesa-nav-deck__link-head">
                      <span className="thesa-nav-deck__link-title">{link.title}</span>
                      {link.badge ? (
                        <span className="thesa-nav-deck__badge">{link.badge}</span>
                      ) : null}
                    </span>
                    <span className="thesa-nav-deck__link-desc">{link.description}</span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </div>
      ) : null}
    </nav>
  );
}

export default NavDeck;
