"use client";

import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type PopoverSide = "top" | "bottom" | "left" | "right";

type TriggerProps = {
  onClick?: (event: MouseEvent<HTMLElement>) => void;
  "aria-expanded"?: boolean;
  "aria-controls"?: string;
  "aria-haspopup"?: "dialog";
};

export interface PopoverProps {
  /** One button that toggles the popover. */
  trigger: ReactElement<TriggerProps>;
  /** Panel content. An element with data-popover-close closes the panel when pressed. */
  children: ReactNode;
  /** Accessible name of the panel. */
  label: string;
  /**
   * True (default) for content with controls: the panel is a non-modal dialog and takes focus.
   * False for read-only content: focus stays on the trigger.
   */
  interactive?: boolean;
  /** Preferred side; flips when there is no room. Defaults to "bottom". */
  side?: PopoverSide;
  /** Controlled visibility. */
  open?: boolean;
  /** Initial visibility when uncontrolled. */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Decorative layer around the panel; it never receives pointer events. */
  effect?: ReactNode;
  /** Merged onto the panel. */
  className?: string;
}

const OPPOSITE: Record<PopoverSide, PopoverSide> = { top: "bottom", bottom: "top", left: "right", right: "left" };
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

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
    quick: ms("--motion-tooltip", 100),
    panel: ms("--motion-panel", 180),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/** Content blocks to stagger: the body's elements, looking through single wrappers. */
function blocks(body: HTMLElement): HTMLElement[] {
  let list = Array.from(body.children) as HTMLElement[];
  while (list.length === 1 && list[0]!.children.length > 0) list = Array.from(list[0]!.children) as HTMLElement[];
  return list.length > 1 ? list : [];
}

/**
 * Places the panel (a top-layer popover) beside the anchor, flipping and clamping to the viewport.
 * Rects are in viewport pixels; under CSS zoom the written values are divided back.
 */
function place(anchor: HTMLElement, panel: HTMLElement, preferred: PopoverSide, gapCss: number): void {
  const zoom = (panel as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
  const a = anchor.getBoundingClientRect();
  const w = panel.offsetWidth * zoom;
  const h = panel.offsetHeight * zoom;
  const gap = gapCss * zoom;
  const edge = 8;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const room: Record<PopoverSide, number> = {
    top: a.top - h - gap,
    bottom: vh - a.bottom - h - gap,
    left: a.left - w - gap,
    right: vw - a.right - w - gap,
  };
  let side = room[preferred] >= 0 || room[OPPOSITE[preferred]] < room[preferred] ? preferred : OPPOSITE[preferred];
  // A side placement with no room either way (narrow screens) falls back to above or below.
  if ((side === "left" || side === "right") && room[side] < 0) side = room.bottom >= room.top ? "bottom" : "top";
  const vertical = side === "top" || side === "bottom";
  const clamp = (v: number, max: number): number => Math.max(edge, Math.min(v, max - edge));
  const x = vertical ? clamp(a.left + a.width / 2 - w / 2, vw - w) : side === "left" ? a.left - gap - w : a.right + gap;
  const y = !vertical ? clamp(a.top + a.height / 2 - h / 2, vh - h) : side === "top" ? a.top - gap - h : a.bottom + gap;
  // Where the anchor's centre falls along the panel edge, so the pointer stays precise when clamped.
  const along = vertical ? a.left + a.width / 2 - x : a.top + a.height / 2 - y;
  const length = vertical ? w : h;
  const arrow = Math.max(16 * zoom, Math.min(along, length - 16 * zoom)) / zoom;
  panel.style.left = `${x / zoom}px`;
  panel.style.top = `${y / zoom}px`;
  panel.style.setProperty("--popover-arrow", `${arrow}px`);
  panel.style.setProperty("--popover-gap", `${gapCss}px`);
  panel.style.transformOrigin =
    side === "top" ? `${arrow}px 100%` : side === "bottom" ? `${arrow}px 0` : side === "left" ? `100% ${arrow}px` : `0 ${arrow}px`;
  panel.dataset.side = side;
}

/** The folded pose: tipped subtly toward the anchor on the facing edge. */
function folded(side: string): { rotateX: number; rotateY: number } {
  return {
    rotateX: side === "bottom" ? -10 : side === "top" ? 10 : 0,
    rotateY: side === "right" ? 10 : side === "left" ? -10 : 0,
  };
}

/**
 * A click-activated popover on the native popover API. It unfolds from its trigger, flips and clamps at
 * viewport edges, and closes on Escape, an outside press or when focus leaves. Pass `effect` to draw
 * around the panel, such as `<OrbitingSurface />`.
 */
export function Popover({
  trigger,
  children,
  label,
  interactive = true,
  side = "bottom",
  open: controlled,
  defaultOpen = false,
  onOpenChange,
  effect,
  className,
}: PopoverProps) {
  const id = useId();
  const anchorRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const running = useRef<JSAnimation[]>([]);
  // Focus moves into the panel only when the user opened it, never for controlled or default opening.
  const byUser = useRef(false);
  const [own, setOwn] = useState(defaultOpen);
  const open = controlled ?? own;
  const gap = effect ? 32 : 10;

  const change = useCallback(
    (next: boolean): void => {
      setOwn(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  const focusTrigger = (): void => (anchorRef.current?.firstElementChild as HTMLElement | null)?.focus();

  // Show and hide. The popover stays in the top layer until the exit has finished.
  // Nothing may keep animating after unmount.
  useEffect(
    () => () => {
      for (const animation of running.current) animation.cancel();
    },
    [],
  );

  useEffect(() => {
    const panel = panelRef.current;
    const anchor = anchorRef.current;
    const body = bodyRef.current;
    if (!panel || !anchor || !body || typeof panel.showPopover !== "function") return;
    const shown = panel.matches(":popover-open");
    if (!open && !shown) return;
    for (const animation of running.current) animation.cancel();
    running.current = [];

    if (open) {
      if (!shown) panel.showPopover();
      place(anchor, panel, side, gap);
      if (byUser.current && interactive) {
        (body.querySelector<HTMLElement>(FOCUSABLE) ?? panel).focus({ preventScroll: true });
      }
      byUser.current = false;
      if (reducedMotion()) return;
      const t = motionTokens(panel);
      const from = folded(panel.dataset.side ?? side);
      running.current = [
        animate(panel, {
          perspective: [700, 700],
          rotateX: [from.rotateX, 0],
          rotateY: [from.rotateY, 0],
          scale: [0.92, 1],
          opacity: [0, 1],
          duration: t.panel * 1.35,
          ease: t.easeOut,
        }),
        ...blocks(body).map((part, index) =>
          animate(part, {
            opacity: [0, 1],
            translateY: [6, 0],
            duration: t.panel,
            delay: t.quick * 0.6 + index * (t.quick / 2),
            ease: t.easeOut,
          }),
        ),
      ];
      return;
    }
    if (reducedMotion()) {
      panel.hidePopover();
      return;
    }
    const t = motionTokens(panel);
    const to = folded(panel.dataset.side ?? side);
    running.current = [
      animate(panel, {
        perspective: [700, 700],
        rotateX: to.rotateX,
        rotateY: to.rotateY,
        scale: 0.94,
        opacity: 0,
        duration: t.panel * 0.85,
        ease: t.easeOut,
        onComplete: () => panel.hidePopover(),
      }),
    ];
  }, [open, side, gap, interactive]);

  // Follow the anchor while open; Escape and an outside press dismiss.
  useEffect(() => {
    const panel = panelRef.current;
    const anchor = anchorRef.current;
    if (!open || !panel || !anchor) return;
    const follow = (): void => place(anchor, panel, side, gap);
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      // Only the popover closes, not a dialog around it.
      event.preventDefault();
      event.stopPropagation();
      if (anchor.contains(document.activeElement)) (anchor.firstElementChild as HTMLElement | null)?.focus();
      change(false);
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
  }, [open, side, gap, change]);

  return (
    <div
      ref={anchorRef}
      className="thesa-popover-anchor"
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (open && next && !event.currentTarget.contains(next)) change(false);
      }}
    >
      {cloneElement(trigger, {
        "aria-expanded": open,
        "aria-controls": id,
        "aria-haspopup": interactive ? "dialog" : undefined,
        onClick: (event: MouseEvent<HTMLElement>) => {
          trigger.props.onClick?.(event);
          if (event.defaultPrevented) return;
          byUser.current = !open;
          change(!open);
        },
      })}
      <div
        ref={panelRef}
        id={id}
        role={interactive ? "dialog" : "note"}
        aria-label={label}
        tabIndex={-1}
        popover="manual"
        className={cn("thesa-popover", className)}
        data-state={open ? "open" : "closed"}
        data-open={open ? "" : undefined}
        data-side={side}
        style={{ "--popover-gap": `${gap}px` } as CSSProperties}
        onClick={(event) => {
          if (!(event.target as Element).closest("[data-popover-close]")) return;
          focusTrigger();
          change(false);
        }}
      >
        {effect ? (
          <div className="thesa-popover__effect" aria-hidden="true">
            {effect}
          </div>
        ) : null}
        <div className="thesa-popover__pointer" aria-hidden="true" />
        <div ref={bodyRef} className="thesa-popover__body">
          {children}
        </div>
      </div>
    </div>
  );
}

export default Popover;
