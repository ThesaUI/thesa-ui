"use client";

import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface AccordionItem {
  id: string;
  title: ReactNode;
  content: ReactNode;
  disabled?: boolean;
}

export interface AccordionProps extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  items: AccordionItem[];
  /** "single" keeps at most one panel open. Defaults to "single". */
  type?: "single" | "multiple";
  /** Open item ids (controlled). */
  value?: string[];
  /** Open item ids on first render (uncontrolled). */
  defaultValue?: string[];
  onValueChange?: (value: string[]) => void;
  /** Level of the heading wrapping each trigger. Defaults to 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Decorative layer rendered inside every item, behind its content. */
  effect?: ReactNode;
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
    panel: ms("--motion-panel", 180),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

const itemsOf = (root: HTMLElement): HTMLElement[] =>
  Array.from(root.children).filter((el): el is HTMLElement => el.classList.contains("thesa-accordion__item"));

/**
 * A disclosure list built like a layered aperture. Opening a section slides the following sections
 * away like a shutter (transform only) while its content arrives in a short stagger; closing settles
 * the content first and then closes the gap. Each header carries a small rotating iris. Content is
 * never clipped by a height animation. Pass `effect`, such as `<LayeredAperture />`, for depth around
 * the open section.
 */
export function Accordion({
  items,
  type = "single",
  value,
  defaultValue = [],
  onValueChange,
  headingLevel = 3,
  effect,
  className,
  ...props
}: AccordionProps) {
  const baseId = useId();
  const rootRef = useRef<HTMLDivElement>(null);
  const [inner, setInner] = useState<string[]>(defaultValue);
  const requested = value ?? inner;
  const open = type === "single" ? requested.slice(0, 1) : requested;
  const openKey = JSON.stringify(open);

  // `shown` is what is laid out; it trails `open` while a closing panel's content settles out.
  const [shown, setShown] = useState<string[]>(open);
  const [active, setActive] = useState<string | undefined>(open[open.length - 1]);
  const shownRef = useRef(shown);
  const lastOpen = useRef(open);
  const lastShown = useRef(shown);
  const before = useRef<Map<HTMLElement, number> | null>(null);
  const slides = useRef<JSAnimation[]>([]);
  const fades = useRef(new Map<string, JSAnimation>());

  const itemOf = (id: string): HTMLElement | undefined =>
    rootRef.current ? itemsOf(rootRef.current).find((el) => el.dataset.id === id) : undefined;

  const stopFade = (id: string): void => {
    fades.current.get(id)?.revert();
    fades.current.delete(id);
  };

  /** Records where every item is right now, then lays out the new set of panels. */
  const layout = (next: string[]): void => {
    const root = rootRef.current;
    if (!root) return;
    if (!before.current) {
      const top = root.getBoundingClientRect().top;
      before.current = new Map(itemsOf(root).map((el) => [el, el.getBoundingClientRect().top - top]));
    }
    shownRef.current = next;
    setShown(next);
  };

  const reveal = (id: string): void => {
    const item = itemOf(id);
    const body = item?.querySelector(".thesa-accordion__body");
    if (!item || !body) return;
    const t = motionTokens(item);
    stopFade(id);
    fades.current.set(
      id,
      animate(body.children, {
        opacity: [0, 1],
        translateY: ["-10px", "0px"],
        delay: stagger(t.panel / 3, { start: t.panel / 2 }),
        duration: t.panel * 1.6,
        ease: t.easeOut,
      }),
    );
  };

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const previous = lastOpen.current;
    lastOpen.current = open;
    const added = open.filter((id) => !previous.includes(id));
    const removed = previous.filter((id) => !open.includes(id));
    if (!added.length && !removed.length) return;
    setActive((current) => added[added.length - 1] ?? (current && open.includes(current) ? current : open[open.length - 1]));

    // Focus must not stay inside a panel that is going away.
    for (const id of removed) {
      const item = itemOf(id);
      if (item?.querySelector(".thesa-accordion__panel")?.contains(document.activeElement)) {
        item.querySelector<HTMLElement>("button")?.focus();
      }
    }
    if (reducedMotion()) {
      shownRef.current = open;
      setShown(open);
      return;
    }
    const t = motionTokens(root);

    // Reopened while it was still closing: it is already laid out, only the content returns.
    for (const id of added) if (shownRef.current.includes(id)) reveal(id);
    const fresh = added.filter((id) => !shownRef.current.includes(id));
    if (fresh.length) layout([...shownRef.current, ...fresh]);

    for (const id of removed) {
      const body = itemOf(id)?.querySelector(".thesa-accordion__body");
      if (!body || !shownRef.current.includes(id)) continue;
      stopFade(id);
      fades.current.set(
        id,
        animate(body.children, {
          opacity: 0,
          translateY: "-6px",
          duration: t.panel,
          ease: t.easeOut,
          onComplete: () => {
            if (!lastOpen.current.includes(id)) layout(shownRef.current.filter((other) => other !== id));
          },
        }),
      );
    }
    // openKey stands for `open`.
  }, [openKey]);

  // The shutter: items slide from where they were to where they now are.
  useLayoutEffect(() => {
    const root = rootRef.current;
    const previous = lastShown.current;
    lastShown.current = shown;
    const positions = before.current;
    before.current = null;
    if (!root || previous === shown) return;
    for (const id of previous) if (!shown.includes(id)) stopFade(id);
    if (reducedMotion()) return;
    for (const animation of slides.current) animation.revert();
    slides.current = [];
    delete root.dataset.moving;
    if (positions) {
      const t = motionTokens(root);
      const top = root.getBoundingClientRect().top;
      for (const el of itemsOf(root)) {
        const from = positions.get(el);
        if (from === undefined) continue;
        const delta = from - (el.getBoundingClientRect().top - top);
        if (Math.abs(delta) < 1) continue;
        root.dataset.moving = "";
        slides.current.push(
          animate(el, {
            translateY: [`${delta}px`, "0px"],
            duration: t.panel * 1.5,
            ease: t.easeOut,
            onComplete: () => {
              el.style.removeProperty("transform");
              delete root.dataset.moving;
            },
          }),
        );
      }
    }
    for (const id of shown) if (!previous.includes(id)) reveal(id);
  }, [shown]);

  useEffect(
    () => () => {
      for (const animation of slides.current) animation.revert();
      for (const animation of fades.current.values()) animation.revert();
    },
    [],
  );

  const toggle = (id: string): void => {
    const next = open.includes(id)
      ? open.filter((other) => other !== id)
      : type === "single"
        ? [id]
        : [...open, id];
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };

  /** Arrow keys, Home and End move between headers; Tab still walks everything. */
  const onKeyDown = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const root = rootRef.current;
    if (!root) return;
    const triggers = itemsOf(root)
      .map((el) => el.querySelector<HTMLButtonElement>(".thesa-accordion__trigger"))
      .filter((el): el is HTMLButtonElement => !!el && !el.disabled);
    const index = triggers.indexOf(event.currentTarget);
    const target =
      event.key === "ArrowDown"
        ? triggers[(index + 1) % triggers.length]
        : event.key === "ArrowUp"
          ? triggers[(index - 1 + triggers.length) % triggers.length]
          : event.key === "Home"
            ? triggers[0]
            : event.key === "End"
              ? triggers[triggers.length - 1]
              : undefined;
    if (!target) return;
    event.preventDefault();
    target.focus();
  };

  const Heading = `h${headingLevel}` as const;

  return (
    <div {...props} ref={rootRef} className={cn("thesa-accordion", className)}>
      {items.map((item) => {
        const expanded = open.includes(item.id);
        const visible = shown.includes(item.id);
        const triggerId = `${baseId}-${item.id}-trigger`;
        const panelId = `${baseId}-${item.id}-panel`;
        return (
          <div
            key={item.id}
            className="thesa-accordion__item"
            data-id={item.id}
            data-state={expanded ? "open" : visible ? "closing" : "closed"}
            data-open={expanded ? "" : undefined}
            data-active={expanded && active === item.id ? "" : undefined}
            data-disabled={item.disabled ? "" : undefined}
          >
            {effect ? (
              <span className="thesa-accordion__effect" aria-hidden="true">
                {effect}
              </span>
            ) : null}
            <Heading className="thesa-accordion__heading">
              <button
                type="button"
                id={triggerId}
                className="thesa-accordion__trigger"
                aria-expanded={expanded}
                aria-controls={panelId}
                disabled={item.disabled}
                onClick={() => toggle(item.id)}
                onKeyDown={onKeyDown}
              >
                <span>{item.title}</span>
                <svg className="thesa-accordion__iris" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                  <circle cx="12" cy="12" r="10" />
                  <g>
                    {[0, 60, 120, 180, 240, 300].map((angle) => (
                      <path key={angle} d="M12 2 17 10.5" transform={`rotate(${angle} 12 12)`} />
                    ))}
                  </g>
                </svg>
              </button>
            </Heading>
            <div
              id={panelId}
              role="region"
              aria-labelledby={triggerId}
              className="thesa-accordion__panel"
              hidden={!visible}
              inert={!expanded}
            >
              <div className="thesa-accordion__body">{item.content}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default Accordion;
