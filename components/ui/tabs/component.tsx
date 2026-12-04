"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface TabItem {
  /** Stable key; also used to build the tab and panel ids. No spaces. */
  id: string;
  label: ReactNode;
  /** Panel body. Its top-level elements enter one after another. */
  content: ReactNode;
  disabled?: boolean;
}

export interface TabsProps {
  items: readonly TabItem[];
  /** Accessible name of the tab list. */
  label: string;
  /** Selected id (controlled). */
  value?: string;
  /** Initially selected id (uncontrolled). Defaults to the first enabled item. */
  defaultValue?: string;
  onValueChange?: (id: string) => void;
  /** "automatic" selects on arrow keys; "manual" only moves focus until Enter or Space. */
  activation?: "automatic" | "manual";
  /** Decorative layer behind the tab list; it never receives pointer events. */
  effect?: ReactNode;
  /** Id prefix for tabs and panels. Defaults to a generated, SSR-stable id. */
  id?: string;
  className?: string;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/** The indicator is this wide before scaling. */
const BASE = 100;

/**
 * Tabs with tablist, tab and tabpanel semantics, arrow, Home and End keys, and automatic or manual
 * activation. The indicator compresses while it travels and expands to fit the new tab; panel content
 * leaves and enters in the direction of travel. Pass `effect` to put a visual layer, such as
 * `<ShiftingRail />`, behind the tab list.
 */
export function Tabs({
  items,
  label,
  value,
  defaultValue,
  onValueChange,
  activation = "automatic",
  effect,
  id,
  className,
}: TabsProps) {
  const generated = useId();
  const base = id ?? generated;
  const firstEnabled = items.find((item) => !item.disabled)?.id ?? "";
  const [inner, setInner] = useState(defaultValue ?? firstEnabled);
  const selected = value ?? inner;
  const index = items.findIndex((item) => item.id === selected);

  const [shown, setShown] = useState(selected);
  const [direction, setDirection] = useState<"forward" | "backward">("forward");
  const [previousIndex, setPreviousIndex] = useState(index);
  if (previousIndex !== index) {
    setDirection(index > previousIndex ? "forward" : "backward");
    setPreviousIndex(index);
  }

  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const travel = useRef<JSAnimation | null>(null);
  const placed = useRef(false);
  const entered = useRef(selected);

  const tabs = (): HTMLButtonElement[] =>
    Array.from(listRef.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? []);

  const place = (move: boolean): void => {
    const indicator = indicatorRef.current;
    const list = listRef.current;
    const tab = tabs()[index];
    if (!indicator || !list || !tab) return;
    const x = tab.offsetLeft;
    const w = tab.offsetWidth;
    // Where the indicator is right now, even halfway through an earlier move.
    const now = indicator.getBoundingClientRect();
    const frame = list.getBoundingClientRect();
    const zoom = frame.width / list.offsetWidth || 1;
    const fromX = (now.left - frame.left) / zoom + list.scrollLeft;
    const fromW = now.width / zoom;
    travel.current?.cancel();
    travel.current = null;
    if (!move || !placed.current || reducedMotion()) {
      indicator.style.transform = `translateX(${x}px) scaleX(${w / BASE})`;
      placed.current = true;
      return;
    }
    const t = motionTokens(indicator);
    const small = Math.min(fromW, w) * 0.4;
    const middle = (fromX + fromW / 2 + x + w / 2) / 2 - small / 2;
    travel.current = animate(indicator, {
      translateX: [
        { from: fromX, to: middle, duration: t.panel, ease: "linear" },
        { to: x, duration: t.reveal * 0.7, ease: t.easeOut },
      ],
      scaleX: [
        { from: fromW / BASE, to: small / BASE, duration: t.panel, ease: "linear" },
        { to: w / BASE, duration: t.reveal * 0.7, ease: t.easeOut },
      ],
      scaleY: [
        { from: 1, to: 1.8, duration: t.panel, ease: "linear" },
        { to: 1, duration: t.reveal * 0.7, ease: t.easeOut },
      ],
    });
  };

  useIsoLayoutEffect(() => {
    place(true);
    // place reads refs and the current index only.
  }, [index]);

  useEffect(() => {
    const list = listRef.current;
    if (!list || typeof ResizeObserver === "undefined") return;
    // The first callback reports the sizes already placed; it must not cut a travel short.
    let first = true;
    const observer = new ResizeObserver(() => {
      if (first) first = false;
      else place(false);
    });
    observer.observe(list);
    for (const tab of tabs()) observer.observe(tab);
    return () => observer.disconnect();
  }, [index, items.length]);

  useEffect(() => () => void travel.current?.cancel(), []);

  // Panel exit: the old content leaves, then the new panel is shown.
  useEffect(() => {
    if (selected === shown) return;
    const panel = rootRef.current?.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])');
    if (!panel || reducedMotion()) {
      setShown(selected);
      return;
    }
    const t = motionTokens(panel);
    const sign = direction === "forward" ? -1 : 1;
    const out = animate(Array.from(panel.children), {
      translateX: sign * 16,
      opacity: 0,
      duration: t.press,
      delay: stagger(t.press / 4),
      ease: "linear",
      onComplete: () => setShown(selected),
    });
    return () => void out.revert();
  }, [selected, shown, direction]);

  // Panel entrance, from the side the indicator is heading to.
  useIsoLayoutEffect(() => {
    if (entered.current === shown) return;
    entered.current = shown;
    const panel = rootRef.current?.querySelector<HTMLElement>('[role="tabpanel"]:not([hidden])');
    if (!panel || reducedMotion()) return;
    const t = motionTokens(panel);
    const sign = direction === "forward" ? 1 : -1;
    const enter = animate(Array.from(panel.children), {
      translateX: [sign * 24, 0],
      opacity: [0, 1],
      duration: t.panel * 1.6,
      delay: stagger(t.press * 0.8),
      ease: t.easeOut,
    });
    return () => void enter.revert();
  }, [shown]);

  const select = (next: string): void => {
    if (next === selected) return;
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    const all = tabs();
    const enabled = all.filter((tab) => !tab.disabled);
    const at = enabled.indexOf(event.target as HTMLButtonElement);
    if (at < 0) return;
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const step = (event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0) * (rtl ? -1 : 1);
    const next = step
      ? enabled[(at + step + enabled.length) % enabled.length]
      : event.key === "Home"
        ? enabled[0]
        : event.key === "End"
          ? enabled[enabled.length - 1]
          : undefined;
    if (!next) return;
    event.preventDefault();
    next.focus();
    const item = items[all.indexOf(next)];
    if (activation === "automatic" && item) select(item.id);
  };

  return (
    <div ref={rootRef} className={cn("thesa-tabs", className)}>
      <div className="thesa-tabs__rail" data-tabs-rail="" data-active={selected} data-direction={direction}>
        {effect ? (
          <span className="thesa-tabs__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <div ref={listRef} className="thesa-tabs__list" role="tablist" aria-label={label} onKeyDown={onKeyDown}>
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              id={`${base}-tab-${item.id}`}
              className="thesa-tabs__tab"
              aria-selected={item.id === selected}
              aria-controls={`${base}-panel-${item.id}`}
              tabIndex={item.id === selected ? 0 : -1}
              disabled={item.disabled}
              onClick={() => select(item.id)}
            >
              {item.label}
            </button>
          ))}
          <span ref={indicatorRef} className="thesa-tabs__indicator" aria-hidden="true" />
        </div>
      </div>
      {items.map((item) => (
        <div
          key={item.id}
          role="tabpanel"
          id={`${base}-panel-${item.id}`}
          className="thesa-tabs__panel"
          aria-labelledby={`${base}-tab-${item.id}`}
          tabIndex={0}
          hidden={item.id !== shown}
        >
          {item.content}
        </div>
      ))}
    </div>
  );
}

export default Tabs;
