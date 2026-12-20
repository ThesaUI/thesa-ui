"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type SelectOption = { value: string; label: string; disabled?: boolean };
export type SelectGroup = { label: string; options: SelectOption[] };
export type SelectEntry = SelectOption | SelectGroup;

export interface SelectProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value" | "defaultValue" | "onChange" | "children" | "name" | "disabled"> {
  /** The surrounding form cannot submit until a value is chosen. */
  required?: boolean;
  /** Visible label; it names the control. */
  label: ReactNode;
  options: SelectEntry[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  /** Submits the value with the surrounding form. */
  name?: string;
  disabled?: boolean;
  /** "auto" uses the platform select on touch-first devices. */
  native?: boolean | "auto";
  /** Controlled visibility of the custom listbox. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controlled highlighted option value. */
  activeValue?: string | null;
  onActiveChange?: (value: string | null) => void;
  /** Decorative layer around the listbox panel; it never receives pointer events. */
  effect?: ReactNode;
  className?: string;
}

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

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
  panel.style.minWidth = `${anchor.offsetWidth}px`;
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

const isGroup = (entry: SelectEntry): entry is SelectGroup => "options" in entry;

/**
 * A single-choice select following the ARIA select-only combobox pattern: focus stays on the trigger while
 * a native popover lists the options. Arrows, Home, End, Page keys, type-ahead, Enter, Space, Tab and
 * Escape work as on a platform select. Touch-first devices get a real `<select>` unless `native={false}`.
 * Pass `effect` to draw around the open panel, such as `<SpatialIndex />`.
 */
export const Select = forwardRef<HTMLElement, SelectProps>(function Select({
  label,
  options,
  value: controlledValue,
  defaultValue,
  onValueChange,
  placeholder = "Select an option",
  name,
  disabled,
  native = "auto",
  open: controlledOpen,
  onOpenChange,
  activeValue: controlledActive,
  onActiveChange,
  effect,
  className,
  required,
  id: controlId,
  onClick,
  onKeyDown,
  onKeyUp,
  onBlur,
  ...rest
}, ref) {
  const id = useId();
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  // The ref points at whichever control is rendered: the combobox button or the platform select.
  const setControl = useCallback(
    (node: HTMLElement | null) => {
      triggerRef.current = node as HTMLButtonElement | null;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const markerRef = useRef<HTMLSpanElement>(null);
  const running = useRef<JSAnimation[]>([]);
  const glide = useRef<JSAnimation | null>(null);
  const markerShown = useRef(false);
  const selecting = useRef<HTMLElement | null>(null);
  const typed = useRef({ text: "", at: 0 });
  const [coarse, setCoarse] = useState(false);
  const [ownValue, setOwnValue] = useState(defaultValue ?? "");
  const [ownOpen, setOwnOpen] = useState(false);
  const [ownActive, setOwnActive] = useState<string | null>(null);

  const flat = options.flatMap((entry) => (isGroup(entry) ? entry.options : [entry]));
  const enabled = flat.filter((option) => !option.disabled);
  const value = controlledValue ?? ownValue;
  const selected = flat.find((option) => option.value === value);
  const useNative = native === "auto" ? coarse : native;
  const open = !useNative && !disabled && (controlledOpen ?? ownOpen);
  const active = open ? (controlledActive !== undefined ? controlledActive : ownActive) : null;
  const control = controlId ?? `${id}-control`;
  const optionId = (v: string): string => `${id}-option-${flat.findIndex((option) => option.value === v)}`;

  useEffect(() => {
    if (native !== "auto") return;
    const query = window.matchMedia("(pointer: coarse)");
    const sync = (): void => setCoarse(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [native]);

  const change = useCallback(
    (next: boolean): void => {
      setOwnOpen(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );
  const highlight = (next: string | null): void => {
    setOwnActive(next);
    onActiveChange?.(next);
  };
  const commit = (next: string): void => {
    if (next === value) return;
    setOwnValue(next);
    onValueChange?.(next);
  };
  const openAt = (next?: string): void => {
    highlight(next ?? (selected && !selected.disabled ? selected.value : (enabled[0]?.value ?? null)));
    change(true);
  };
  const choose = (option: SelectOption): void => {
    if (option.disabled) return;
    selecting.current = document.getElementById(optionId(option.value));
    if (panelRef.current) panelRef.current.dataset.selecting = "";
    commit(option.value);
    change(false);
  };

  /** Publishes the highlighted row, relative to the panel, for effects. */
  const publish = (): HTMLElement | null => {
    const panel = panelRef.current;
    const list = listRef.current;
    if (!panel || !list || active === null) return null;
    const row = document.getElementById(optionId(active));
    if (!row || !row.offsetHeight) return null;
    panel.style.setProperty("--select-active-y", `${list.offsetTop + row.offsetTop - list.scrollTop}px`);
    panel.style.setProperty("--select-active-h", `${row.offsetHeight}px`);
    panel.dataset.active = active;
    return row;
  };

  // Nothing may keep animating after unmount.
  useEffect(
    () => () => {
      for (const animation of running.current) animation.cancel();
      glide.current?.cancel();
    },
    [],
  );

  // Show and hide. The popover stays in the top layer until the exit has finished.
  useEffect(() => {
    const panel = panelRef.current;
    const anchor = triggerRef.current;
    if (!panel || !anchor || typeof panel.showPopover !== "function") return;
    const shown = panel.matches(":popover-open");
    if (!open && !shown) return;
    for (const animation of running.current) animation.cancel();
    running.current = [];
    const rows = Array.from(panel.querySelectorAll<HTMLElement>(".thesa-select__option, .thesa-select__group-label"));
    const reset = (): void => {
      for (const el of [panel, ...rows]) {
        el.style.removeProperty("transform");
        el.style.removeProperty("opacity");
      }
    };
    const finish = (): void => {
      panel.hidePopover();
      delete panel.dataset.selecting;
      selecting.current = null;
      reset();
    };

    if (open) {
      selecting.current = null;
      delete panel.dataset.selecting;
      reset();
      if (!shown) panel.showPopover();
      place(anchor, panel);
      if (!reducedMotion()) {
        const t = motionTokens(panel);
        const fromY = panel.dataset.side === "top" ? 6 : -6;
        running.current = [
          animate(panel, {
            translateY: [fromY, 0],
            scale: [0.97, 1],
            opacity: [0, 1],
            duration: t.panel * 1.4,
            ease: t.easeOut,
          }),
          animate(rows, {
            opacity: [0, 1],
            translateY: [-4, 0],
            duration: t.panel,
            delay: (_target: unknown, index?: number) => t.press * 0.5 + (index ?? 0) * 18,
            ease: t.easeOut,
          }),
        ];
      }
      return;
    }

    if (reducedMotion()) {
      finish();
      return;
    }
    const t = motionTokens(panel);
    const row = selecting.current;
    if (row) {
      running.current.push(
        animate(row, { scale: [1, 0.97, 1], duration: t.panel, ease: t.easeOut }),
      );
    }
    running.current.push(
      animate(panel, {
        translateY: panel.dataset.side === "top" ? 4 : -4,
        scale: 0.97,
        opacity: 0,
        delay: row ? t.panel * 0.9 : 0,
        duration: t.menu,
        ease: t.easeOut,
        onComplete: finish,
      }),
    );
  }, [open]);

  // The marker glides to the highlighted row, which is also scrolled into view.
  // Declared after the show effect, so the popover already has layout here.
  useEffect(() => {
    const marker = markerRef.current;
    const panel = panelRef.current;
    const list = listRef.current;
    if (!marker || !panel || !list) return;
    if (!open) {
      // The marker stays put while the panel closes.
      markerShown.current = false;
      return;
    }
    glide.current?.cancel();
    const target = active === null ? null : document.getElementById(optionId(active));
    if (target?.offsetHeight) {
      if (target.offsetTop < list.scrollTop) list.scrollTop = target.offsetTop;
      const bottom = target.offsetTop + target.offsetHeight;
      if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
    }
    const row = publish();
    if (!row) {
      marker.style.opacity = "0";
      markerShown.current = false;
      delete panel.dataset.active;
      return;
    }
    marker.style.height = `${row.offsetHeight}px`;
    marker.style.opacity = "1";
    if (!markerShown.current || reducedMotion()) {
      marker.style.transform = `translateY(${row.offsetTop}px)`;
    } else {
      const t = motionTokens(panel);
      glide.current = animate(marker, { translateY: row.offsetTop, duration: t.panel, ease: t.easeOut });
    }
    markerShown.current = true;
  }, [active, open, options]);

  // Follow the trigger while open; Escape or an outside press dismisses.
  useEffect(() => {
    const panel = panelRef.current;
    const anchor = triggerRef.current;
    if (!open || !panel || !anchor) return;
    const follow = (event?: Event): void => {
      // A window resize targets the window, which is not a Node.
      if (!(event?.target instanceof Node) || !panel.contains(event.target)) place(anchor, panel);
    };
    const onKey = (event: globalThis.KeyboardEvent): void => {
      if (event.key !== "Escape") return;
      // Only the listbox closes, not a dialog around it.
      event.preventDefault();
      event.stopPropagation();
      change(false);
    };
    const onOutside = (event: Event): void => {
      const target = event.target as Node;
      if (!panel.contains(target) && !anchor.contains(target)) change(false);
    };
    window.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    document.addEventListener("keydown", onKey, true);
    document.addEventListener("pointerdown", onOutside, true);
    return () => {
      window.removeEventListener("scroll", follow, true);
      window.removeEventListener("resize", follow);
      document.removeEventListener("keydown", onKey, true);
      document.removeEventListener("pointerdown", onOutside, true);
    };
  }, [open, change]);

  const onKey = (event: KeyboardEvent<HTMLButtonElement>): void => {
    const { key } = event;
    const index = enabled.findIndex((option) => option.value === active);
    const current = enabled[index];
    const go = (next: number): void => {
      event.preventDefault();
      const option = enabled[Math.max(0, Math.min(enabled.length - 1, next))];
      if (option) highlight(option.value);
    };
    const now = event.timeStamp;
    const typing = now - typed.current.at < 500 && typed.current.text !== "";
    if (key.length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey && (key !== " " || typing)) {
      event.preventDefault();
      const text = (typing ? typed.current.text : "") + key.toLowerCase();
      typed.current = { text, at: now };
      // Repeating one letter cycles through the options that start with it.
      const query = [...text].every((c) => c === text[0]) ? text.charAt(0) : text;
      const at = enabled.findIndex((option) => option.value === (active ?? value));
      const from = query.length === 1 ? at + 1 : Math.max(0, at);
      const match = enabled
        .map((_, i) => enabled[(from + i) % enabled.length])
        .find((option) => option?.label.toLowerCase().startsWith(query));
      if (!match) return;
      if (open) highlight(match.value);
      else openAt(match.value);
      return;
    }
    if (!open) {
      if (key === "ArrowDown" || key === "ArrowUp" || key === "Enter" || key === " ") {
        event.preventDefault();
        openAt();
      } else if (key === "Home" || key === "End") {
        event.preventDefault();
        openAt(enabled[key === "Home" ? 0 : enabled.length - 1]?.value);
      }
      return;
    }
    if (key === "ArrowUp" && event.altKey) {
      event.preventDefault();
      if (current) choose(current);
    } else if (key === "ArrowDown") go(index + 1);
    else if (key === "ArrowUp") go(index - 1);
    else if (key === "Home") go(0);
    else if (key === "End") go(enabled.length - 1);
    else if (key === "PageDown") go(index + 10);
    else if (key === "PageUp") go(index - 10);
    else if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (current) choose(current);
    } else if (key === "Tab") {
      if (current) choose(current);
      else change(false);
    }
  };

  const renderOption = (option: SelectOption): ReactNode => (
    <div
      key={option.value}
      id={optionId(option.value)}
      role="option"
      className="thesa-select__option"
      aria-selected={option.value === value}
      aria-disabled={option.disabled || undefined}
      data-active={active === option.value ? "" : undefined}
      onPointerMove={(event) => {
        if (event.pointerType !== "touch" && !option.disabled && active !== option.value) highlight(option.value);
      }}
      onClick={() => choose(option)}
    >
      <span>{option.label}</span>
      <svg className="thesa-select__check" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d="m3.5 8.5 3 3 6-7" />
      </svg>
    </div>
  );

  const chevron = (
    <svg className="thesa-select__chevron" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
      <path d="m4 6 4 4 4-4" />
    </svg>
  );

  return (
    <div className={cn("thesa-select", className)}>
      <label className="thesa-select__label" id={`${id}-label`} htmlFor={control}>
        {label}
      </label>
      {useNative ? (
        <span className="thesa-select__native">
          <select
            {...(rest as object)}
            ref={setControl}
            id={control}
            required={required}
            className="thesa-select__trigger"
            name={name}
            disabled={disabled}
            value={value}
            onChange={(event) => commit(event.target.value)}
          >
            <option value="" disabled>
              {placeholder}
            </option>
            {options.map((entry) =>
              isGroup(entry) ? (
                <optgroup key={entry.label} label={entry.label}>
                  {entry.options.map((option) => (
                    <option key={option.value} value={option.value} disabled={option.disabled}>
                      {option.label}
                    </option>
                  ))}
                </optgroup>
              ) : (
                <option key={entry.value} value={entry.value} disabled={entry.disabled}>
                  {entry.label}
                </option>
              ),
            )}
          </select>
          {chevron}
        </span>
      ) : (
        <>
          <button
            {...rest}
            ref={setControl}
            id={control}
            aria-required={required || undefined}
            type="button"
            role="combobox"
            className="thesa-select__trigger"
            aria-haspopup="listbox"
            aria-expanded={open}
            aria-controls={`${id}-list`}
            aria-labelledby={`${id}-label`}
            aria-activedescendant={active === null ? undefined : optionId(active)}
            data-state={open ? "open" : "closed"}
            disabled={disabled}
            onClick={(event) => {
              onClick?.(event);
              // Safari does not focus a button on click.
              triggerRef.current?.focus({ preventScroll: true });
              if (open) change(false);
              else openAt();
            }}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              if (!event.defaultPrevented) onKey(event);
            }}
            // Space also fires a click on keyup in some browsers.
            onKeyUp={(event) => {
              onKeyUp?.(event);
              if (event.key === " ") event.preventDefault();
            }}
            onBlur={(event) => {
              onBlur?.(event);
              const next = event.relatedTarget as Node | null;
              if (open && next && !panelRef.current?.contains(next)) change(false);
            }}
          >
            <span className="thesa-select__value" data-placeholder={selected ? undefined : ""}>
              {selected?.label ?? placeholder}
            </span>
            {chevron}
          </button>
          {name || required ? (
            // Not type="hidden", so the browser still validates `required`.
            <input
              className="thesa-select__form"
              tabIndex={-1}
              aria-hidden="true"
              name={name}
              value={value}
              required={required}
              disabled={disabled}
              onChange={() => {}}
              onFocus={() => triggerRef.current?.focus()}
            />
          ) : null}
          <div
            ref={panelRef}
            popover="manual"
            className="thesa-select__panel"
            data-state={open ? "open" : "closed"}
            data-open={open ? "" : undefined}
            // Focus stays on the trigger.
            onMouseDown={(event) => event.preventDefault()}
          >
            {effect ? (
              <span className="thesa-select__effect" aria-hidden="true">
                {effect}
              </span>
            ) : null}
            <div
              ref={listRef}
              id={`${id}-list`}
              role="listbox"
              tabIndex={-1}
              aria-labelledby={`${id}-label`}
              className="thesa-select__list"
              onScroll={() => publish()}
            >
              <span ref={markerRef} className="thesa-select__marker" aria-hidden="true" />
              {options.map((entry, index) =>
                isGroup(entry) ? (
                  <div key={entry.label} role="group" aria-labelledby={`${id}-group-${index}`}>
                    <div id={`${id}-group-${index}`} role="presentation" className="thesa-select__group-label">
                      {entry.label}
                    </div>
                    {entry.options.map(renderOption)}
                  </div>
                ) : (
                  renderOption(entry)
                ),
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
});

export default Select;
