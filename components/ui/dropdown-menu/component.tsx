"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type DropdownMenuItem = {
  type?: "item";
  id: string;
  label: string;
  /** Short hint at the end of the row. Visual only; wire the key yourself. */
  shortcut?: string;
  disabled?: boolean;
  destructive?: boolean;
  /** Turns the item into a link, for navigation choices. */
  href?: string;
  onSelect?: () => void;
};

export type DropdownMenuEntry = DropdownMenuItem | { type: "separator"; id: string };

export interface DropdownMenuProps {
  /** Content of the trigger button, which also names the menu. */
  label: ReactNode;
  items: DropdownMenuEntry[];
  /** Controlled visibility. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controlled highlighted item id. */
  activeId?: string | null;
  onActiveChange?: (id: string | null) => void;
  /** Called with the id of the chosen item. */
  onSelect?: (id: string) => void;
  disabled?: boolean;
  /** Decorative layer around the menu panel; it never receives pointer events. */
  effect?: ReactNode;
  /** Merged onto the menu panel. */
  className?: string;
}

const reducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reducedMotion === "true");

/** Durations and easing come from the THESA motion tokens on the element. */
function motionTokens(el: Element) {
  const style = getComputedStyle(el);
  const ms = (name: string, fallback: number): number => {
    const raw = style.getPropertyValue(name).trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) return fallback;
    return raw.endsWith("ms") ? value : value * 1000;
  };
  const points = /cubic-bezier\(([^)]+)\)/.exec(style.getPropertyValue("--ease-out"))?.[1]?.split(",").map(Number);
  return {
    press: ms("--motion-press", 75),
    menu: ms("--motion-menu", 140),
    panel: ms("--motion-panel", 180),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/** Places the panel (a top-layer popover) under the trigger, flipping above and clamping to the viewport. */
function place(anchor: HTMLElement, panel: HTMLElement): void {
  const zoom = (panel as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
  const a = anchor.getBoundingClientRect();
  const w = panel.offsetWidth * zoom;
  const h = panel.offsetHeight * zoom;
  const gap = 8 * zoom;
  const edge = 8;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const below = vh - a.bottom - h - gap;
  const above = a.top - h - gap;
  const side = below >= 0 || above < below ? "bottom" : "top";
  const x = Math.max(edge, Math.min(a.left, vw - w - edge));
  const y = side === "bottom" ? a.bottom + gap : a.top - gap - h;
  panel.style.left = `${x / zoom}px`;
  panel.style.top = `${y / zoom}px`;
  panel.style.transformOrigin = side === "bottom" ? "50% 0" : "50% 100%";
  panel.dataset.side = side;
}

const itemsOf = (panel: HTMLElement): HTMLElement[] =>
  Array.from(panel.querySelectorAll<HTMLElement>('[role="menuitem"]'));

/**
 * An action menu on the native popover. The panel unfolds in perspective, the focus marker glides between
 * rows, and choosing an item compresses the panel closed. Arrow keys, Home, End, type-ahead, Escape and
 * Tab follow the menu button pattern. Pass `effect` to draw around the panel, such as `<FoldedSpace />`.
 * It is not a form select.
 */
export function DropdownMenu({
  label,
  items,
  open: controlled,
  onOpenChange,
  activeId: controlledActive,
  onActiveChange,
  onSelect,
  disabled,
  effect,
  className,
}: DropdownMenuProps) {
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const running = useRef<JSAnimation[]>([]);
  const glide = useRef<JSAnimation | null>(null);
  const markerShown = useRef(false);
  /** Where focus goes after a user opens the menu. Stays null for controlled opening. */
  const intent = useRef<"first" | "last" | "panel" | null>(null);
  const selecting = useRef(false);
  const typed = useRef({ text: "", at: 0 });
  const [own, setOwn] = useState(false);
  const [ownActive, setOwnActive] = useState<string | null>(null);
  const open = controlled ?? own;
  const active = open ? (controlledActive !== undefined ? controlledActive : ownActive) : null;

  const change = useCallback(
    (next: boolean): void => {
      setOwn(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  const highlight = (next: string | null): void => {
    setOwnActive(next);
    onActiveChange?.(next);
  };

  /** Closes and, when focus was inside the menu, hands it back to the trigger. */
  const close = (): void => {
    if (panelRef.current?.contains(document.activeElement)) triggerRef.current?.focus({ preventScroll: true });
    change(false);
  };

  const openWith = (where: "first" | "last" | "panel"): void => {
    intent.current = where;
    change(true);
  };

  // Show and hide. The popover stays in the top layer until the exit has finished.
  // Nothing may keep animating after unmount.
  useEffect(
    () => () => {
      for (const animation of running.current) animation.cancel();
      glide.current?.cancel();
    },
    [],
  );

  useEffect(() => {
    const panel = panelRef.current;
    const anchor = anchorRef.current;
    if (!panel || !anchor || typeof panel.showPopover !== "function") return;
    const shown = panel.matches(":popover-open");
    if (!open && !shown) return;
    for (const animation of running.current) animation.cancel();
    running.current = [];
    const rows = Array.from(panel.querySelectorAll<HTMLElement>(".thesa-menu__item, .thesa-menu__separator"));
    const reset = (): void => {
      for (const el of [panel, ...rows]) {
        el.style.removeProperty("transform");
        el.style.removeProperty("opacity");
      }
    };
    const finish = (): void => {
      panel.hidePopover();
      delete panel.dataset.selecting;
      selecting.current = false;
      reset();
    };

    if (open) {
      selecting.current = false;
      delete panel.dataset.selecting;
      reset();
      if (!shown) panel.showPopover();
      place(anchor, panel);
      const where = intent.current;
      intent.current = null;
      if (where) {
        const list = itemsOf(panel);
        const target = where === "panel" ? panel : list[where === "first" ? 0 : list.length - 1];
        target?.focus({ preventScroll: true });
      }
      if (!reducedMotion()) {
        const t = motionTokens(panel);
        const from = panel.dataset.side === "top" ? 18 : -18;
        const shift = panel.dataset.side === "top" ? 6 : -6;
        running.current = [
          animate(panel, {
            perspective: [680, 680],
            rotateX: [from, 0],
            scale: [0.96, 1],
            translateY: [shift, 0],
            opacity: [0, 1],
            duration: t.panel * 1.4,
            ease: t.easeOut,
          }),
          animate(rows, {
            opacity: [0, 1],
            translateY: [-6, 0],
            duration: t.panel,
            delay: (_target: unknown, index?: number) => t.press * 0.6 + (index ?? 0) * (t.press / 3),
            ease: t.easeOut,
          }),
        ];
      }
      return;
    }

    setOwnActive(null);
    if (reducedMotion()) {
      finish();
      return;
    }
    const t = motionTokens(panel);
    const chosen = selecting.current;
    running.current = [
      animate(panel, {
        scaleX: chosen ? 0.96 : 0.98,
        scaleY: chosen ? 0.82 : 0.94,
        opacity: 0,
        duration: chosen ? t.panel + t.press : t.menu,
        ease: t.easeOut,
        onComplete: finish,
      }),
    ];
  }, [open]);

  // The marker glides to the highlighted row. The row position is also published for effects.
  useLayoutEffect(() => {
    const panel = panelRef.current;
    const marker = markerRef.current;
    if (!panel || !marker) return;
    const row = active === null ? undefined : itemsOf(panel).find((el) => el.dataset.id === active);
    glide.current?.cancel();
    // A hidden popover has no layout; the next highlight places the marker.
    if (!row || !row.offsetHeight) {
      marker.style.opacity = "0";
      markerShown.current = false;
      delete panel.dataset.active;
      if (!row) return;
    }
    const apply = (): void => {
      if (!row.offsetHeight) return;
      const y = row.offsetTop;
      marker.style.height = `${row.offsetHeight}px`;
      marker.toggleAttribute("data-destructive", row.hasAttribute("data-destructive"));
      panel.style.setProperty("--menu-active-y", `${y}px`);
      panel.style.setProperty("--menu-active-h", `${row.offsetHeight}px`);
      panel.dataset.active = active ?? "";
      marker.style.opacity = "1";
      if (!markerShown.current || reducedMotion()) {
        marker.style.transform = `translateY(${y}px)`;
      } else {
        const t = motionTokens(panel);
        glide.current = animate(marker, { translateY: y, duration: t.panel, ease: t.easeOut });
      }
      markerShown.current = true;
    };
    if (row.offsetHeight) apply();
    else {
      const frame = requestAnimationFrame(apply);
      return () => cancelAnimationFrame(frame);
    }
  }, [active, items]);

  // Follow the trigger while open; Escape or an outside press dismisses.
  useEffect(() => {
    const panel = panelRef.current;
    const anchor = anchorRef.current;
    if (!open || !panel || !anchor) return;
    const follow = (): void => place(anchor, panel);
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      // Only the menu closes, not a dialog around it.
      event.preventDefault();
      event.stopPropagation();
      close();
    };
    const onOutside = (event: Event): void => {
      if (!anchor.contains(event.target as Node)) change(false);
    };
    const resize = new ResizeObserver(follow);
    resize.observe(panel);
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onOutside, true);
    return () => {
      resize.disconnect();
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onOutside, true);
    };
  }, [open, change]);

  const choose = (entry: DropdownMenuItem): void => {
    if (selecting.current) return;
    selecting.current = true;
    if (panelRef.current) panelRef.current.dataset.selecting = "";
    // Focus returns first, so an action that opens a dialog keeps the focus it moves.
    close();
    entry.onSelect?.();
    onSelect?.(entry.id);
  };

  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>): void => {
    const list = itemsOf(event.currentTarget);
    const index = list.indexOf(document.activeElement as HTMLElement);
    const go = (next: number): void => {
      event.preventDefault();
      list[(next + list.length) % list.length]?.focus();
    };
    if (event.key === "ArrowDown") go(index + 1);
    else if (event.key === "ArrowUp") go(index < 0 ? -1 : index - 1);
    else if (event.key === "Home") go(0);
    else if (event.key === "End") go(-1);
    else if (event.key === "Tab") {
      // From the trigger, the browser's own Tab moves on in page order.
      close();
    } else if (event.key === " " && index >= 0) {
      // Links do not activate with Space on their own.
      event.preventDefault();
      list[index]?.click();
    } else if (event.key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      const now = event.timeStamp;
      const text = (now - typed.current.at > 500 ? "" : typed.current.text) + event.key.toLowerCase();
      typed.current = { text, at: now };
      const from = text.length === 1 ? index + 1 : Math.max(0, index);
      list
        .map((_, i) => list[(from + i) % list.length])
        .find((el) => el?.querySelector(".thesa-menu__label")?.textContent?.toLowerCase().startsWith(text))
        ?.focus();
    }
  };

  return (
    <span
      ref={anchorRef}
      className="thesa-menu-anchor"
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (open && next && !event.currentTarget.contains(next)) change(false);
      }}
    >
      <button
        ref={triggerRef}
        id={`${id}-trigger`}
        type="button"
        className="thesa-menu-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={`${id}-menu`}
        data-state={open ? "open" : "closed"}
        disabled={disabled}
        onClick={(event) => {
          // detail is 0 for a keyboard click: only then does the first row take focus.
          if (open) close();
          else openWith(event.detail === 0 ? "first" : "panel");
        }}
        onKeyDown={(event) => {
          if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
          event.preventDefault();
          const where = event.key === "ArrowDown" ? "first" : "last";
          if (!open) openWith(where);
          else if (panelRef.current) {
            const list = itemsOf(panelRef.current);
            list[where === "first" ? 0 : list.length - 1]?.focus();
          }
        }}
      >
        {label}
        <svg className="thesa-menu-trigger__chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
          <path d="m4 6 4 4 4-4" />
        </svg>
      </button>
      <div
        ref={panelRef}
        id={`${id}-menu`}
        role="menu"
        aria-labelledby={`${id}-trigger`}
        tabIndex={-1}
        popover="manual"
        className={cn("thesa-menu", className)}
        data-state={open ? "open" : "closed"}
        data-open={open ? "" : undefined}
        onKeyDown={onMenuKey}
        onPointerLeave={(event) => {
          if (event.pointerType === "touch" || !event.currentTarget.contains(document.activeElement)) return;
          event.currentTarget.focus({ preventScroll: true });
          highlight(null);
        }}
      >
        {effect ? (
          <span className="thesa-menu__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <span ref={markerRef} className="thesa-menu__marker" aria-hidden="true" />
        {items.map((entry) => {
          if (entry.type === "separator") {
            return <div key={entry.id} role="separator" className="thesa-menu__separator" />;
          }
          const Tag = (entry.href && !entry.disabled ? "a" : "button") as "button";
          return (
            <Tag
              key={entry.id}
              {...(entry.href && !entry.disabled ? { href: entry.href } : { type: "button" as const })}
              role="menuitem"
              tabIndex={-1}
              className="thesa-menu__item"
              data-id={entry.id}
              data-active={active === entry.id ? "" : undefined}
              data-destructive={entry.destructive ? "" : undefined}
              aria-disabled={entry.disabled || undefined}
              onFocus={() => highlight(entry.id)}
              onPointerMove={(event) => {
                if (event.pointerType !== "touch" && document.activeElement !== event.currentTarget) {
                  event.currentTarget.focus({ preventScroll: true });
                }
              }}
              onClick={(event) => {
                if (entry.disabled) event.preventDefault();
                else choose(entry);
              }}
            >
              <span className="thesa-menu__label">{entry.label}</span>
              {entry.shortcut ? (
                <span className="thesa-menu__shortcut" aria-hidden="true">
                  {entry.shortcut}
                </span>
              ) : null}
            </Tag>
          );
        })}
      </div>
    </span>
  );
}

export default DropdownMenu;
