"use client";

import {
  cloneElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type FocusEvent,
  type PointerEvent,
  type ReactElement,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type TooltipSide = "top" | "bottom" | "left" | "right";

export interface TooltipProps {
  /** Short supplementary text. Never put essential instructions or controls here. */
  content: ReactNode;
  /** One focusable element, such as a button. It receives aria-describedby. */
  children: ReactElement<{ "aria-describedby"?: string }>;
  /** Preferred side; flips when there is no room. Defaults to "top". */
  side?: TooltipSide;
  /** Hover delay in milliseconds before showing. Keyboard focus shows at once. Defaults to 400. */
  delay?: number;
  /** Controlled visibility. Leave out to let hover, focus and long press decide. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Decorative layer around the bubble; it never receives pointer events. */
  effect?: ReactNode;
  /** Merged onto the bubble. */
  className?: string;
}

const LONG_PRESS = 450;
const OPPOSITE: Record<TooltipSide, TooltipSide> = { top: "bottom", bottom: "top", left: "right", right: "left" };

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

/**
 * Places the bubble (a top-layer popover) beside the anchor, flipping and clamping to the viewport.
 * Rects are in viewport pixels; under CSS zoom the written values are divided back.
 */
function place(anchor: HTMLElement, bubble: HTMLElement, preferred: TooltipSide, gapCss: number): void {
  const zoom = (bubble as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom || 1;
  const a = anchor.getBoundingClientRect();
  const w = bubble.offsetWidth * zoom;
  const h = bubble.offsetHeight * zoom;
  const gap = gapCss * zoom;
  const edge = 8;
  const vw = document.documentElement.clientWidth;
  const vh = document.documentElement.clientHeight;
  const room: Record<TooltipSide, number> = {
    top: a.top - h - gap,
    bottom: vh - a.bottom - h - gap,
    left: a.left - w - gap,
    right: vw - a.right - w - gap,
  };
  const side = room[preferred] >= 0 || room[OPPOSITE[preferred]] < room[preferred] ? preferred : OPPOSITE[preferred];
  const vertical = side === "top" || side === "bottom";
  const clamp = (v: number, max: number): number => Math.max(edge, Math.min(v, max - edge));
  const x = vertical ? clamp(a.left + a.width / 2 - w / 2, vw - w) : side === "left" ? a.left - gap - w : a.right + gap;
  const y = !vertical ? clamp(a.top + a.height / 2 - h / 2, vh - h) : side === "top" ? a.top - gap - h : a.bottom + gap;
  // Where the anchor's centre falls along the bubble edge, so the pointer stays precise when clamped.
  const along = vertical ? a.left + a.width / 2 - x : a.top + a.height / 2 - y;
  const length = vertical ? w : h;
  const arrow = Math.max(10 * zoom, Math.min(along, length - 10 * zoom)) / zoom;
  bubble.style.left = `${x / zoom}px`;
  bubble.style.top = `${y / zoom}px`;
  bubble.style.setProperty("--tooltip-arrow", `${arrow}px`);
  bubble.style.setProperty("--tooltip-gap", `${gapCss}px`);
  bubble.style.transformOrigin =
    side === "top" ? `${arrow}px 100%` : side === "bottom" ? `${arrow}px 0` : side === "left" ? `100% ${arrow}px` : `0 ${arrow}px`;
  bubble.dataset.side = side;
}

/**
 * A native popover tooltip. Hover shows it after a short delay, keyboard focus shows it at once, a long
 * press shows it on touch, and Escape dismisses it without moving focus. Pass `effect` to draw around
 * the bubble, such as `<SignalLens />`.
 */
export function Tooltip({
  content,
  children,
  side = "top",
  delay = 400,
  open: controlled,
  onOpenChange,
  effect,
  className,
}: TooltipProps) {
  const id = useId();
  const anchorRef = useRef<HTMLSpanElement>(null);
  const bubbleRef = useRef<HTMLSpanElement>(null);
  const textRef = useRef<HTMLSpanElement>(null);
  const running = useRef<JSAnimation[]>([]);
  const timer = useRef(0);
  const [own, setOwn] = useState(false);
  const open = controlled ?? own;
  const openRef = useRef(open);
  openRef.current = open;
  const gap = effect ? 24 : 10;

  const clear = (): void => window.clearTimeout(timer.current);
  const change = useCallback(
    (next: boolean): void => {
      if (next === openRef.current) return;
      setOwn(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  const later = (next: boolean, wait: number): void => {
    clear();
    timer.current = window.setTimeout(() => change(next), wait);
  };

  // Nothing may keep animating after unmount.
  useEffect(
    () => () => {
      for (const animation of running.current) animation.cancel();
    },
    [],
  );

  useEffect(() => clear, []);

  // Show and hide. The popover stays in the top layer until the exit has finished.
  useEffect(() => {
    const bubble = bubbleRef.current;
    const anchor = anchorRef.current;
    const text = textRef.current;
    if (!bubble || !anchor || !text || typeof bubble.showPopover !== "function") return;
    const shown = bubble.matches(":popover-open");
    if (!open && !shown) return;
    for (const animation of running.current) animation.cancel();
    running.current = [];

    if (open) {
      if (!shown) bubble.showPopover();
      place(anchor, bubble, side, gap);
      if (!reducedMotion()) {
        const t = motionTokens(bubble);
        running.current = [
          animate(bubble, { scale: [0.86, 1], opacity: [0, 1], duration: t.panel, ease: t.easeOut }),
          animate(text, { opacity: [0, 1], duration: t.panel, delay: t.quick, ease: t.easeOut }),
        ];
      }
      return;
    }
    if (reducedMotion()) {
      bubble.hidePopover();
      return;
    }
    const t = motionTokens(bubble);
    running.current = [
      animate(text, { opacity: 0, duration: t.quick, ease: t.easeOut }),
      animate(bubble, {
        scale: 0.86,
        opacity: 0,
        duration: t.panel,
        ease: t.easeOut,
        onComplete: () => bubble.hidePopover(),
      }),
    ];
  }, [open, side, gap]);

  // Follow the anchor while open, and let Escape or an outside press dismiss it.
  useEffect(() => {
    const bubble = bubbleRef.current;
    const anchor = anchorRef.current;
    if (!open || !bubble || !anchor) return;
    const follow = (): void => place(anchor, bubble, side, gap);
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      // Only the tooltip closes, not a dialog around it.
      event.preventDefault();
      event.stopPropagation();
      clear();
      change(false);
    };
    const onOutside = (event: Event): void => {
      if (!anchor.contains(event.target as Node)) change(false);
    };
    const resize = new ResizeObserver(follow);
    resize.observe(bubble);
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
  }, [open, side, gap, content, change]);

  const describedBy = [children.props["aria-describedby"], id].filter(Boolean).join(" ");

  return (
    <span
      ref={anchorRef}
      className="thesa-tooltip-anchor"
      onPointerEnter={(event: PointerEvent) => {
        if (event.pointerType !== "touch") later(true, delay);
      }}
      onPointerLeave={(event) => {
        // The short grace lets the pointer travel onto the bubble (WCAG 1.4.13).
        if (event.pointerType === "touch") clear();
        else later(false, 120);
      }}
      onPointerDown={(event) => {
        // The bubble is a DOM child: pressing it is not a press on the trigger.
        if (bubbleRef.current?.contains(event.target as Node)) return;
        clear();
        if (event.pointerType === "touch") later(true, LONG_PRESS);
        else change(false);
      }}
      onPointerUp={(event) => {
        if (event.pointerType === "touch") clear();
      }}
      onPointerCancel={clear}
      onContextMenu={(event) => {
        if ((event.nativeEvent as globalThis.PointerEvent).pointerType === "touch") event.preventDefault();
      }}
      onFocus={(event: FocusEvent) => {
        if (!event.target.matches(":focus-visible")) return;
        clear();
        change(true);
      }}
      onBlur={() => {
        clear();
        change(false);
      }}
    >
      {cloneElement(children, { "aria-describedby": describedBy })}
      <span
        ref={bubbleRef}
        id={id}
        role="tooltip"
        popover="manual"
        className={cn("thesa-tooltip", className)}
        data-state={open ? "open" : "closed"}
        data-open={open ? "" : undefined}
        data-side={side}
        style={{ "--tooltip-gap": `${gap}px` } as CSSProperties}
      >
        {effect ? (
          <span className="thesa-tooltip__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <span className="thesa-tooltip__pointer" aria-hidden="true" />
        <span ref={textRef} className="thesa-tooltip__text">
          {content}
        </span>
      </span>
    </span>
  );
}

export default Tooltip;
