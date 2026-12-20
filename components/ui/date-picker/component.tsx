"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent,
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
    ref.current = value;
  }
}

interface ParsedDate {
  year: number;
  month: number; // 0..11
  day: number; // 1..31
}

const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatIso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function parseIso(iso: string | undefined): ParsedDate | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = Number(match[3]);
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  const check = new Date(Date.UTC(year, month, day));
  if (
    check.getUTCFullYear() !== year ||
    check.getUTCMonth() !== month ||
    check.getUTCDate() !== day
  ) {
    return null;
  }
  return { year, month, day };
}

function formatReadable(iso: string): string {
  const parsed = parseIso(iso);
  if (!parsed) return "";
  const m = MONTH_SHORT[parsed.month] ?? "Jan";
  return `${m} ${parsed.day}, ${parsed.year}`;
}

function getTodayIso(): string {
  const now = new Date();
  return formatIso(now.getFullYear(), now.getMonth(), now.getDate());
}

function isIsoOutOfRange(iso: string, minDate?: string, maxDate?: string): boolean {
  if (minDate && iso < minDate) return true;
  if (maxDate && iso > maxDate) return true;
  return false;
}

interface CalendarCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

function buildMonthGrid(year: number, month: number): CalendarCell[] {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const prevMonthDays = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: CalendarCell[] = [];

  for (let i = firstDow - 1; i >= 0; i -= 1) {
    const d = prevMonthDays - i;
    const prevDate = new Date(Date.UTC(year, month - 1, d));
    cells.push({
      iso: formatIso(prevDate.getUTCFullYear(), prevDate.getUTCMonth(), prevDate.getUTCDate()),
      day: d,
      inCurrentMonth: false,
    });
  }

  for (let d = 1; d <= daysInMonth; d += 1) {
    cells.push({
      iso: formatIso(year, month, d),
      day: d,
      inCurrentMonth: true,
    });
  }

  const remaining = 42 - cells.length;
  for (let d = 1; d <= remaining; d += 1) {
    const nextDate = new Date(Date.UTC(year, month + 1, d));
    cells.push({
      iso: formatIso(nextDate.getUTCFullYear(), nextDate.getUTCMonth(), nextDate.getUTCDate()),
      day: d,
      inCurrentMonth: false,
    });
  }

  return cells;
}

export interface DatePickerProps {
  id?: string;
  /** Selected ISO date string (YYYY-MM-DD). */
  value?: string;
  defaultValue?: string;
  onValueChange?: (iso: string) => void;
  label?: ReactNode;
  placeholder?: string;
  minDate?: string;
  maxDate?: string;
  /** Renders the calendar as a framed inline card instead of a floating popover (ideal for previews). */
  inlinePreview?: boolean;
  name?: string;
  disabled?: boolean;
  className?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLButtonElement>;
}

export function DatePicker({
  id: idProp,
  value,
  defaultValue = "",
  onValueChange,
  label,
  placeholder = "Select a date",
  minDate,
  maxDate,
  inlinePreview = false,
  name,
  disabled = false,
  className,
  effect,
  ref,
}: DatePickerProps) {
  const autoId = useId();
  const triggerId = idProp ?? `thesa-dp-${autoId}`;
  const labelId = `${triggerId}-label`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const currentValue = isControlled ? value : internalValue;

  const initialParsed = parseIso(currentValue) ?? { year: 2026, month: 9, day: 18 };
  const [viewYear, setViewYear] = useState<number>(initialParsed.year);
  const [viewMonth, setViewMonth] = useState<number>(initialParsed.month);
  const [isOpen, setIsOpen] = useState<boolean>(inlinePreview);
  const [isRendered, setIsRendered] = useState<boolean>(inlinePreview);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [todayIso, setTodayIso] = useState<string>("");
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerElRef = useRef<HTMLButtonElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const activeTileRef = useRef<HTMLSpanElement | null>(null);
  const dayButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const ringAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const panelAnimRef = useRef<JSAnimation | null>(null);
  const slideAnimRef = useRef<JSAnimation | null>(null);
  const tileAnimRef = useRef<JSAnimation | null>(null);
  const closeTimerRef = useRef<number | null>(null);

  const hasMountedFocusRef = useRef(false);
  const hasMountedChevronRef = useRef(false);
  const slideDirectionRef = useRef<-1 | 0 | 1>(0);
  const prevViewKeyRef = useRef<string>(`${initialParsed.year}-${initialParsed.month}`);
  const tileCoordsRef = useRef<{ x: number; y: number; w: number; h: number } | null>(null);

  const isDisabled = disabled || fieldsetDisabled;
  const effectiveOpen = inlinePreview ? true : isOpen && !isDisabled;
  const isActiveFocus = (isFocused || effectiveOpen) && !isDisabled;

  const cells = useMemo(() => buildMonthGrid(viewYear, viewMonth), [viewYear, viewMonth]);
  const viewKey = `${viewYear}-${viewMonth}`;

  const setTriggerRef = useCallback(
    (node: HTMLButtonElement | null) => {
      triggerElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Hydrate client "today" date without SSR mismatch
  useEffect(() => {
    setTodayIso(getTodayIso());
  }, []);

  // Follow controlled value month changes smoothly
  useEffect(() => {
    const parsed = parseIso(currentValue);
    if (!parsed) return;
    const prevTotal = viewYear * 12 + viewMonth;
    const nextTotal = parsed.year * 12 + parsed.month;
    if (nextTotal !== prevTotal) {
      slideDirectionRef.current = nextTotal > prevTotal ? 1 : -1;
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
  }, [currentValue, viewMonth, viewYear]);

  // Sync <fieldset disabled> and <form> reset
  useEffect(() => {
    const trigger = triggerElRef.current;
    const form = hiddenInputRef.current?.form ?? trigger?.form ?? null;

    const syncDisabled = () => {
      if (trigger) {
        setFieldsetDisabled(trigger.matches(":disabled") && !disabled);
      }
    };
    syncDisabled();

    const fieldset = trigger?.closest("fieldset") ?? null;
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const handleReset = () => {
      if (!isControlled) {
        setInternalValue(defaultValue);
      }
      onValueChange?.(defaultValue);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, disabled, isControlled, onValueChange]);

  // Outside click closes popover
  useEffect(() => {
    if (inlinePreview || !isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setIsOpen(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [inlinePreview, isOpen]);

  // Luminous focus ring
  useEffect(() => {
    const ringEl = ringRef.current;
    if (!ringEl) return;

    ringAnimRef.current?.cancel();

    const targetOpacity = isActiveFocus ? 1 : 0;
    const targetScale = isActiveFocus ? 1 : 0.985;

    if (!hasMountedFocusRef.current || prefersReducedMotion()) {
      hasMountedFocusRef.current = true;
      ringEl.style.opacity = String(targetOpacity);
      ringEl.style.transform = `scale(${targetScale})`;
      return;
    }

    ringAnimRef.current = isActiveFocus
      ? animate(ringEl, {
          opacity: targetOpacity,
          scale: targetScale,
          ease: spring({ stiffness: 420, damping: 26, mass: 0.85 }),
        })
      : animate(ringEl, {
          opacity: targetOpacity,
          scale: targetScale,
          duration: 150,
          ease: "out(3)",
        });

    return () => {
      ringAnimRef.current?.cancel();
    };
  }, [isActiveFocus]);

  // Spring-rotating chevron
  useEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;

    chevronAnimRef.current?.cancel();
    const targetAngle = effectiveOpen ? 180 : 0;

    if (!hasMountedChevronRef.current || prefersReducedMotion()) {
      hasMountedChevronRef.current = true;
      chevron.style.transform = targetAngle === 0 ? "" : `rotate(${targetAngle}deg)`;
      return;
    }

    chevronAnimRef.current = animate(chevron, {
      rotate: targetAngle,
      ease: spring({ stiffness: 460, damping: 22, mass: 0.85 }),
      onComplete: () => {
        if (targetAngle === 0) {
          chevron.style.transform = "";
        }
      },
    });

    return () => {
      chevronAnimRef.current?.cancel();
    };
  }, [effectiveOpen]);

  // Popover mount / reveal / dismiss
  useEffect(() => {
    if (inlinePreview) {
      setIsRendered(true);
      return;
    }

    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (effectiveOpen) {
      setIsRendered(true);
    } else if (isRendered) {
      const panelEl = panelRef.current;
      if (!panelEl || prefersReducedMotion()) {
        setIsRendered(false);
      } else {
        panelAnimRef.current?.cancel();
        panelAnimRef.current = animate(panelEl, {
          opacity: [1, 0],
          translateY: [0, -5],
          scale: [1, 0.97],
          duration: 130,
          ease: "in(2)",
          onComplete: () => {
            setIsRendered(false);
          },
        });
      }
    }
  }, [effectiveOpen, inlinePreview, isRendered]);

  useLayoutEffect(() => {
    if (inlinePreview || !isRendered || !effectiveOpen) return;
    const panelEl = panelRef.current;
    if (!panelEl) return;

    panelAnimRef.current?.cancel();
    if (prefersReducedMotion()) {
      panelEl.style.opacity = "1";
      panelEl.style.transform = "";
      return;
    }

    panelAnimRef.current = animate(panelEl, {
      opacity: [0, 1],
      translateY: [-6, 0],
      scale: [0.97, 1],
      ease: spring({ stiffness: 480, damping: 28, mass: 0.82 }),
      onComplete: () => {
        panelEl.style.transform = "";
      },
    });
  }, [effectiveOpen, inlinePreview, isRendered]);

  // Directional month slide
  useLayoutEffect(() => {
    const prevKey = prevViewKeyRef.current;
    prevViewKeyRef.current = viewKey;
    const dir = slideDirectionRef.current;
    slideDirectionRef.current = 0;

    const gridEl = gridRef.current;
    if (!gridEl || prevKey === viewKey || dir === 0 || prefersReducedMotion()) return;

    slideAnimRef.current?.cancel();
    slideAnimRef.current = animate(gridEl, {
      translateX: [dir * 18, 0],
      opacity: [0.35, 1],
      duration: 220,
      ease: "out(3)",
      onComplete: () => {
        gridEl.style.transform = "";
      },
    });
  }, [viewKey]);

  // Pixel-perfect integer-positioned gliding active date tile (ZERO scaleX/scaleY warping)
  useLayoutEffect(() => {
    const tileEl = activeTileRef.current;
    if (!tileEl || !isRendered) return;

    tileAnimRef.current?.cancel();

    const activeBtn = currentValue ? dayButtonRefs.current.get(currentValue) : undefined;
    if (!activeBtn) {
      tileEl.style.opacity = "0";
      tileCoordsRef.current = null;
      return;
    }

    const x = Math.round(activeBtn.offsetLeft);
    const y = Math.round(activeBtn.offsetTop);
    const w = Math.round(activeBtn.offsetWidth);
    const h = Math.round(activeBtn.offsetHeight);

    tileEl.style.width = `${w}px`;
    tileEl.style.height = `${h}px`;

    const prevCoords = tileCoordsRef.current;
    tileCoordsRef.current = { x, y, w, h };

    if (!prevCoords || prefersReducedMotion()) {
      tileEl.style.transform = `translate3d(${x}px, ${y}px, 0px)`;
      tileEl.style.opacity = "1";
      return;
    }

    tileEl.style.opacity = "1";
    tileAnimRef.current = animate(tileEl, {
      translateX: [prevCoords.x, x],
      translateY: [prevCoords.y, y],
      ease: spring({ stiffness: 480, damping: 30, mass: 0.85 }),
      onComplete: () => {
        tileEl.style.transform = `translate3d(${x}px, ${y}px, 0px)`;
      },
    });
  }, [currentValue, isRendered, viewKey]);

  useEffect(() => {
    return () => {
      ringAnimRef.current?.cancel();
      chevronAnimRef.current?.cancel();
      panelAnimRef.current?.cancel();
      slideAnimRef.current?.cancel();
      tileAnimRef.current?.cancel();
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const stepMonth = (delta: -1 | 1) => {
    slideDirectionRef.current = delta;
    const nextDate = new Date(Date.UTC(viewYear, viewMonth + delta, 1));
    setViewYear(nextDate.getUTCFullYear());
    setViewMonth(nextDate.getUTCMonth());
  };

  const selectDate = (iso: string) => {
    if (isDisabled || isIsoOutOfRange(iso, minDate, maxDate)) return;
    if (!isControlled) {
      setInternalValue(iso);
    }
    onValueChange?.(iso);
    if (!inlinePreview) {
      setIsOpen(false);
    }
  };

  const handleJumpToday = () => {
    const today = todayIso || getTodayIso();
    const parsed = parseIso(today);
    if (!parsed) return;
    const prevTotal = viewYear * 12 + viewMonth;
    const nextTotal = parsed.year * 12 + parsed.month;
    if (nextTotal !== prevTotal) {
      slideDirectionRef.current = nextTotal > prevTotal ? 1 : -1;
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }
    if (!isIsoOutOfRange(today, minDate, maxDate)) {
      if (!isControlled) {
        setInternalValue(today);
      }
      onValueChange?.(today);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === "Escape" && !inlinePreview && isOpen) {
      event.preventDefault();
      setIsOpen(false);
      triggerElRef.current?.focus();
    }
  };

  const formattedValue = formatReadable(currentValue);
  const monthLabel = `${MONTH_NAMES[viewMonth] ?? "January"} ${viewYear}`;

  const calendarCard = (
    <div
      ref={panelRef}
      role="dialog"
      aria-label="Choose date"
      className={cn(
        "thesa-date-picker__panel",
        inlinePreview && "thesa-date-picker__panel--inline"
      )}
    >
      <div className="thesa-date-picker__cal-header">
        <button
          type="button"
          className="thesa-date-picker__nav-btn"
          aria-label="Previous month"
          disabled={isDisabled}
          onClick={() => stepMonth(-1)}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path
              d="M8.75 3.25L5 7L8.75 10.75"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        <span className="thesa-date-picker__month-title" aria-live="polite">
          {monthLabel}
        </span>

        <div className="thesa-date-picker__header-actions">
          <button
            type="button"
            className="thesa-date-picker__today-pill"
            disabled={isDisabled}
            onClick={handleJumpToday}
          >
            Today
          </button>
          <button
            type="button"
            className="thesa-date-picker__nav-btn"
            aria-label="Next month"
            disabled={isDisabled}
            onClick={() => stepMonth(1)}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
              <path
                d="M5.25 3.25L9 7L5.25 10.75"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="thesa-date-picker__weekdays" aria-hidden="true">
        {WEEKDAYS.map((day) => (
          <span key={day} className="thesa-date-picker__weekday">
            {day}
          </span>
        ))}
      </div>

      <div ref={gridRef} className="thesa-date-picker__days" role="grid">
        <span
          ref={activeTileRef}
          className="thesa-date-picker__active-tile"
          aria-hidden="true"
        />
        {cells.map((cell) => {
          const isSelected = cell.iso === currentValue;
          const isToday = Boolean(todayIso) && cell.iso === todayIso;
          const outOfRange = isIsoOutOfRange(cell.iso, minDate, maxDate);

          return (
            <button
              key={cell.iso}
              ref={(el) => {
                if (el) {
                  dayButtonRefs.current.set(cell.iso, el);
                } else {
                  dayButtonRefs.current.delete(cell.iso);
                }
              }}
              type="button"
              className="thesa-date-picker__day"
              disabled={isDisabled || outOfRange}
              data-selected={isSelected ? "true" : "false"}
              data-today={isToday ? "true" : "false"}
              data-outside={cell.inCurrentMonth ? "false" : "true"}
              aria-pressed={isSelected}
              aria-label={formatReadable(cell.iso)}
              onClick={() => selectDate(cell.iso)}
            >
              <span className="thesa-date-picker__day-num">{cell.day}</span>
              {isToday ? <span className="thesa-date-picker__today-dot" aria-hidden="true" /> : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      className={cn("thesa-date-picker", className)}
      data-open={effectiveOpen ? "true" : "false"}
      data-inline={inlinePreview ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-filled={formattedValue ? "true" : "false"}
      onKeyDown={handleKeyDown}
    >
      {label ? (
        <label id={labelId} htmlFor={triggerId} className="thesa-date-picker__label">
          {label}
        </label>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={currentValue}
        disabled={isDisabled}
      />

      <div className="thesa-date-picker__trigger-wrap">
        <span ref={ringRef} className="thesa-date-picker__ring" aria-hidden="true" />
        {effect ? (
          <div className="thesa-date-picker__effect" aria-hidden="true">
            {effect}
          </div>
        ) : null}
        <button
          ref={setTriggerRef}
          id={triggerId}
          type="button"
          className="thesa-date-picker__trigger"
          disabled={disabled}
          aria-labelledby={label ? `${labelId} ${triggerId}` : undefined}
          aria-expanded={effectiveOpen}
          aria-haspopup="dialog"
          onClick={() => {
            if (isDisabled || inlinePreview) return;
            setIsOpen((prev) => !prev);
          }}
          onFocus={() => setIsFocused(true)}
          onBlur={() => setIsFocused(false)}
        >
          <span className="thesa-date-picker__lead-icon" aria-hidden="true">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none">
              <rect
                x="2.25"
                y="3.25"
                width="11.5"
                height="10.5"
                rx="2.25"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5.25 1.75V4M10.75 1.75V4M2.5 6.5H13.5"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span
            className={cn(
              "thesa-date-picker__value",
              !formattedValue && "thesa-date-picker__value--placeholder"
            )}
          >
            {formattedValue || placeholder}
          </span>
          <svg
            ref={chevronRef}
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            className="thesa-date-picker__chevron"
            aria-hidden="true"
          >
            <path
              d="M3.5 5.25L7 8.75L10.5 5.25"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>

        {!inlinePreview && isRendered ? (
          <div className="thesa-date-picker__popover">{calendarCard}</div>
        ) : null}
      </div>

      {inlinePreview ? calendarCard : null}
    </div>
  );
}

export default DatePicker;
