"use client";

import {
  useCallback,
  useEffect,
  useId,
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

export type ExpandPanelType = "single" | "multiple";
export type ExpandPanelVariant = "cards" | "recessed";
export type ExpandPanelIconStyle = "plus" | "chevron";

export interface ExpandPanelItem {
  id: string;
  title: string;
  meta?: string;
  content: ReactNode;
  disabled?: boolean;
}

export interface ExpandPanelProps extends HTMLAttributes<HTMLDivElement> {
  items: ExpandPanelItem[];
  type?: ExpandPanelType;
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (ids: string[]) => void;
  variant?: ExpandPanelVariant;
  iconStyle?: ExpandPanelIconStyle;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

interface ExpandPanelRowProps {
  item: ExpandPanelItem;
  index: number;
  isOpen: boolean;
  variant: ExpandPanelVariant;
  iconStyle: ExpandPanelIconStyle;
  baseId: string;
  onToggle: (id: string) => void;
  onTriggerKeyDown: (event: KeyboardEvent<HTMLButtonElement>, index: number) => void;
  registerTrigger: (index: number, node: HTMLButtonElement | null) => void;
}

function ExpandPanelRow({
  item,
  index,
  isOpen,
  variant,
  iconStyle,
  baseId,
  onToggle,
  onTriggerKeyDown,
  registerTrigger,
}: ExpandPanelRowProps) {
  const triggerId = `${baseId}-trigger-${item.id}`;
  const panelId = `${baseId}-panel-${item.id}`;
  const itemRef = useRef<HTMLDivElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);
  const iconRef = useRef<SVGSVGElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const borderRimRef = useRef<HTMLSpanElement | null>(null);
  const topGlintRef = useRef<HTMLSpanElement | null>(null);
  const prevOpenRef = useRef<boolean>(isOpen);
  const animsRef = useRef<JSAnimation[]>([]);
  const hoverAnimRef = useRef<JSAnimation | null>(null);

  const openAngle = iconStyle === "chevron" ? 180 : 45;

  useEffect(() => {
    const rowEl = itemRef.current;
    const badge = badgeRef.current;
    const icon = iconRef.current;
    const body = bodyRef.current;
    const rim = borderRimRef.current;
    const glint = topGlintRef.current;

    for (const anim of animsRef.current) {
      anim.cancel();
    }
    animsRef.current = [];

    const reduced = prefersReducedMotion();
    const didChange = prevOpenRef.current !== isOpen;
    prevOpenRef.current = isOpen;

    if (reduced || !didChange) {
      if (icon) {
        icon.style.transform = isOpen ? `rotate(${openAngle}deg)` : "rotate(0deg)";
      }
      if (badge) {
        badge.style.transform = "scale(1)";
      }
      if (rowEl) {
        rowEl.style.transform =
          isOpen && variant === "cards" && !reduced ? "translateY(-2px)" : "";
      }
      if (rim) {
        rim.style.opacity = isOpen ? "1" : "0";
      }
      if (glint) {
        glint.style.opacity = "0";
        glint.style.transform = "translate3d(-110%, 0, 0)";
      }
      if (body) {
        body.style.opacity = isOpen ? "1" : "0";
        body.style.transform = isOpen ? "" : "translateY(10px)";
      }
      return;
    }

    if (icon) {
      animsRef.current.push(
        animate(icon, {
          rotate: isOpen ? [0, openAngle] : [openAngle, 0],
          ease: spring({ stiffness: 440, damping: 22, mass: 0.78 }),
        })
      );
    }

    if (badge) {
      animsRef.current.push(
        animate(badge, {
          scale: isOpen ? [0.9, 1.08, 1] : [0.94, 1],
          duration: 240,
          ease: "out(3)",
        })
      );
    }

    if (rowEl && variant === "cards") {
      animsRef.current.push(
        animate(rowEl, {
          translateY: isOpen ? -2 : 0,
          ease: spring({ stiffness: 400, damping: 26, mass: 0.82 }),
          onComplete: () => {
            if (!isOpen) {
              rowEl.style.transform = "";
            }
          },
        })
      );
    }

    if (rim) {
      animsRef.current.push(
        animate(rim, {
          opacity: isOpen ? [0, 1] : [1, 0],
          duration: isOpen ? 280 : 180,
          ease: "out(3)",
        })
      );
    }

    if (glint && isOpen) {
      animsRef.current.push(
        animate(glint, {
          translateX: ["-110%", "150%"],
          opacity: [0, 0.95, 0],
          duration: 540,
          ease: "out(2)",
        })
      );
    } else if (glint) {
      glint.style.opacity = "0";
      glint.style.transform = "translate3d(-110%, 0, 0)";
    }

    if (body) {
      animsRef.current.push(
        animate(body, {
          opacity: isOpen ? [0, 1] : [1, 0],
          translateY: isOpen ? [10, 0] : [0, 6],
          duration: isOpen ? 280 : 150,
          delay: isOpen ? 30 : 0,
          ease: isOpen ? "out(3)" : "out(2)",
          onComplete: () => {
            if (isOpen) {
              body.style.transform = "";
            }
          },
        })
      );
    }

    return () => {
      for (const anim of animsRef.current) {
        anim.cancel();
      }
      animsRef.current = [];
    };
  }, [isOpen, openAngle, variant]);

  useEffect(() => {
    return () => {
      hoverAnimRef.current?.cancel();
    };
  }, []);

  const handleBadgeHover = (hovering: boolean) => {
    if (item.disabled || prefersReducedMotion()) return;
    const badge = badgeRef.current;
    if (!badge) return;
    hoverAnimRef.current?.cancel();
    hoverAnimRef.current = animate(badge, {
      scale: hovering ? 1.08 : 1,
      ease: spring({ stiffness: 460, damping: 24, mass: 0.7 }),
    });
  };

  return (
    <div
      ref={itemRef}
      className="thesa-expand-panel__item"
      data-state={isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      data-disabled={item.disabled ? "true" : undefined}
    >
      <span ref={borderRimRef} className="thesa-expand-panel__border-sheen" aria-hidden="true" />
      <span className="thesa-expand-panel__glint-track" aria-hidden="true">
        <span ref={topGlintRef} className="thesa-expand-panel__top-glint" />
      </span>

      <div className="thesa-expand-panel__header">
        <button
          ref={(node) => registerTrigger(index, node)}
          type="button"
          id={triggerId}
          className="thesa-expand-panel__trigger"
          aria-expanded={isOpen}
          aria-controls={panelId}
          disabled={item.disabled}
          onPointerEnter={() => handleBadgeHover(true)}
          onPointerLeave={() => handleBadgeHover(false)}
          onClick={() => onToggle(item.id)}
          onKeyDown={(event) => onTriggerKeyDown(event, index)}
        >
          <span className="thesa-expand-panel__title-group">
            <span className="thesa-expand-panel__title">{item.title}</span>
            {item.meta ? (
              <span className="thesa-expand-panel__meta">{item.meta}</span>
            ) : null}
          </span>
          <span ref={badgeRef} className="thesa-expand-panel__icon-box" aria-hidden="true">
            {iconStyle === "chevron" ? (
              <svg
                ref={iconRef}
                className="thesa-expand-panel__icon"
                viewBox="0 0 14 14"
                width="14"
                height="14"
                fill="none"
              >
                <path
                  d="M3.25 5.25L7 9L10.75 5.25"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            ) : (
              <svg
                ref={iconRef}
                className="thesa-expand-panel__icon"
                viewBox="0 0 14 14"
                width="14"
                height="14"
                fill="none"
              >
                <path
                  d="M7 3V11M3 7H11"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
          </span>
        </button>
      </div>
      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        className="thesa-expand-panel__collapse"
        data-state={isOpen ? "open" : "closed"}
        inert={!isOpen ? true : undefined}
      >
        <div className="thesa-expand-panel__collapse-inner">
          <div ref={bodyRef} className="thesa-expand-panel__content">
            {item.content}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ExpandPanel({
  items,
  type = "single",
  value: controlledValue,
  defaultValue = [],
  onValueChange,
  variant = "cards",
  iconStyle = "plus",
  effect,
  className,
  ref,
  ...rest
}: ExpandPanelProps) {
  const isControlled = controlledValue !== undefined;
  const [uncontrolledValue, setUncontrolledValue] = useState<string[]>(() =>
    type === "single" ? defaultValue.slice(0, 1) : defaultValue
  );
  const openIds = isControlled ? controlledValue : uncontrolledValue;
  const baseId = useId();
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const registerTrigger = useCallback((index: number, node: HTMLButtonElement | null) => {
    triggerRefs.current[index] = node;
  }, []);

  const handleToggle = useCallback(
    (id: string) => {
      const targetItem = items.find((entry) => entry.id === id);
      if (!targetItem || targetItem.disabled) return;

      const currentlyOpen = openIds.includes(id);
      let next: string[];

      if (type === "single") {
        next = currentlyOpen ? [] : [id];
      } else {
        next = currentlyOpen
          ? openIds.filter((entry) => entry !== id)
          : [...openIds, id];
      }

      if (!isControlled) {
        setUncontrolledValue(next);
      }
      onValueChange?.(next);
    },
    [isControlled, items, onValueChange, openIds, type]
  );

  const handleTriggerKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>, currentIndex: number) => {
      const enabledIndices = items
        .map((entry, idx) => (entry.disabled ? -1 : idx))
        .filter((idx) => idx !== -1);

      if (enabledIndices.length === 0) return;

      const pos = enabledIndices.indexOf(currentIndex);
      let targetIdx: number | undefined;

      if (event.key === "ArrowDown") {
        event.preventDefault();
        targetIdx = enabledIndices[(pos + 1) % enabledIndices.length];
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        targetIdx = enabledIndices[(pos - 1 + enabledIndices.length) % enabledIndices.length];
      } else if (event.key === "Home") {
        event.preventDefault();
        targetIdx = enabledIndices[0];
      } else if (event.key === "End") {
        event.preventDefault();
        targetIdx = enabledIndices[enabledIndices.length - 1];
      }

      if (targetIdx !== undefined) {
        triggerRefs.current[targetIdx]?.focus();
      }
    },
    [items]
  );

  return (
    <div
      ref={ref}
      className={cn("thesa-expand-panel", className)}
      data-variant={variant}
      data-type={type}
      data-icon-style={iconStyle}
      data-state={openIds.length > 0 ? "open" : "closed"}
      data-open-count={openIds.length}
      {...rest}
    >
      {effect ? (
        <span className="thesa-expand-panel__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <div className="thesa-expand-panel__list">
        {items.map((item, index) => (
          <ExpandPanelRow
            key={item.id}
            item={item}
            index={index}
            isOpen={openIds.includes(item.id)}
            variant={variant}
            iconStyle={iconStyle}
            baseId={baseId}
            onToggle={handleToggle}
            onTriggerKeyDown={handleTriggerKeyDown}
            registerTrigger={registerTrigger}
          />
        ))}
      </div>
    </div>
  );
}

export default ExpandPanel;
