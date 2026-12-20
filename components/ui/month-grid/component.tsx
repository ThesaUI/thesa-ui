"use client";

import {
  useCallback,
  useEffect,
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
    ref.current = value;
  }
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

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"] as const;

function pad2(n: number): string {
  return n < 10 ? `0${n}` : String(n);
}

function formatIso(year: number, month: number, day: number): string {
  return `${year}-${pad2(month + 1)}-${pad2(day)}`;
}

function parseIsoDate(iso: string | null | undefined): { year: number; month: number; day: number } | null {
  if (!iso) return null;
  const match = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(iso.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]) - 1;
  const day = match[3] ? Number(match[3]) : 1;
  if (month < 0 || month > 11 || day < 1 || day > 31) return null;
  return { year, month, day };
}

function getTodayIso(): string {
  const now = new Date();
  return formatIso(now.getFullYear(), now.getMonth(), now.getDate());
}

interface DayCell {
  iso: string;
  day: number;
  inCurrentMonth: boolean;
}

function buildMonthCells(year: number, month: number): DayCell[] {
  const firstDow = new Date(Date.UTC(year, month, 1)).getUTCDay();
  const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const prevDays = new Date(Date.UTC(year, month, 0)).getUTCDate();

  const cells: DayCell[] = [];

  for (let i = firstDow - 1; i >= 0; i -= 1) {
    const d = prevDays - i;
    const prev = new Date(Date.UTC(year, month - 1, d));
    cells.push({
      iso: formatIso(prev.getUTCFullYear(), prev.getUTCMonth(), prev.getUTCDate()),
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
    const next = new Date(Date.UTC(year, month + 1, d));
    cells.push({
      iso: formatIso(next.getUTCFullYear(), next.getUTCMonth(), next.getUTCDate()),
      day: d,
      inCurrentMonth: false,
    });
  }

  return cells;
}

export type MonthGridMode = "single" | "range";
export type DateRangeValue = [string | null, string | null];

export interface MonthGridProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  mode?: MonthGridMode;
  value?: string;
  defaultValue?: string;
  rangeValue?: DateRangeValue;
  defaultRange?: DateRangeValue;
  onValueChange?: (iso: string) => void;
  onRangeChange?: (range: DateRangeValue) => void;
  defaultMonth?: string;
  disabled?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function MonthGrid({
  mode = "single",
  value,
  defaultValue = "2026-10-14",
  rangeValue,
  defaultRange = ["2026-10-10", "2026-10-18"],
  onValueChange,
  onRangeChange,
  defaultMonth,
  disabled = false,
  className,
  effect,
  ref,
  ...rest
}: MonthGridProps) {
  const isControlledSingle = value !== undefined;
  const [internalSingle, setInternalSingle] = useState<string>(defaultValue);
  const currentSingle = isControlledSingle ? value : internalSingle;

  const isControlledRange = rangeValue !== undefined;
  const [internalRange, setInternalRange] = useState<DateRangeValue>(defaultRange);
  const currentRange = isControlledRange ? rangeValue : internalRange;

  const initialAnchor =
    parseIsoDate(defaultMonth) ??
    (mode === "range" ? parseIsoDate(currentRange[0]) : parseIsoDate(currentSingle)) ?? {
      year: 2026,
      month: 9,
      day: 1,
    };

  const [viewYear, setViewYear] = useState<number>(initialAnchor.year);
  const [viewMonth, setViewMonth] = useState<number>(initialAnchor.month);
  const [todayIso, setTodayIso] = useState<string>("");
  const [hoveredIso, setHoveredIso] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const activeTileRef = useRef<HTMLSpanElement | null>(null);
  const prevBtnRef = useRef<HTMLButtonElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const dayRefs = useRef<Map<string, HTMLButtonElement>>(new Map());

  const slideAnimRef = useRef<JSAnimation | null>(null);
  const tileAnimRef = useRef<JSAnimation | null>(null);
  const navAnimRef = useRef<JSAnimation | null>(null);
  const slideDirRef = useRef<-1 | 0 | 1>(0);
  const tileReadyRef = useRef<boolean>(false);

  const cells = useMemo(() => buildMonthCells(viewYear, viewMonth), [viewYear, viewMonth]);
  const viewKey = `${viewYear}-${viewMonth}`;

  const setRootNode = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Hydrate today on client without SSR mismatch
  useEffect(() => {
    setTodayIso(getTodayIso());
  }, []);

  // Directional month slide
  useEffect(() => {
    const gridEl = gridRef.current;
    const dir = slideDirRef.current;
    slideDirRef.current = 0;

    if (!gridEl || dir === 0 || prefersReducedMotion()) return;

    slideAnimRef.current?.cancel();
    slideAnimRef.current = animate(gridEl, {
      opacity: [0, 1],
      translateX: [dir * 16, 0],
      duration: 210,
      ease: "out(3)",
      onComplete: () => {
        gridEl.style.opacity = "";
        gridEl.style.transform = "";
      },
    });

    return () => {
      slideAnimRef.current?.cancel();
      gridEl.style.opacity = "";
      gridEl.style.transform = "";
    };
  }, [viewKey]);

  // Determine active tile target ISO (single date or range start/end anchor)
  const activeTileIso =
    mode === "single"
      ? currentSingle
      : currentRange[1] ?? currentRange[0] ?? "";

  // Pixel-perfect integer gliding active date tile (ZERO scaleX/scaleY warp)
  useIsomorphicLayoutEffect(() => {
    const tile = activeTileRef.current;
    if (!tile) return;

    const btn = activeTileIso ? dayRefs.current.get(activeTileIso) : undefined;
    if (!btn) {
      tile.style.opacity = "0";
      tileReadyRef.current = false;
      return;
    }

    const x = Math.round(btn.offsetLeft);
    const y = Math.round(btn.offsetTop);
    const w = Math.round(btn.offsetWidth);
    const h = Math.round(btn.offsetHeight);

    tile.style.width = `${w}px`;
    tile.style.height = `${h}px`;

    tileAnimRef.current?.cancel();

    if (!tileReadyRef.current || prefersReducedMotion()) {
      tileReadyRef.current = true;
      tile.style.opacity = "1";
      tile.style.transform = `translate3d(${x}px, ${y}px, 0px)`;
      return;
    }

    tileAnimRef.current = animate(tile, {
      opacity: 1,
      translateX: x,
      translateY: y,
      ease: spring({ stiffness: 480, damping: 30, mass: 0.8 }),
    });

    return () => {
      tileAnimRef.current?.cancel();
    };
  }, [activeTileIso, viewKey, mode]);

  const navigateMonth = (delta: -1 | 1) => {
    if (disabled) return;
    slideDirRef.current = delta;
    tileReadyRef.current = false;

    const navEl = delta < 0 ? prevBtnRef.current : nextBtnRef.current;
    if (navEl && !prefersReducedMotion()) {
      navAnimRef.current?.cancel();
      navAnimRef.current = animate(navEl, {
        translateX: [0, delta * 3, 0],
        duration: 220,
        ease: "out(3)",
        onComplete: () => {
          navEl.style.transform = "";
        },
      });
    }

    setViewMonth((prevMonth) => {
      const next = prevMonth + delta;
      if (next < 0) {
        setViewYear((y) => y - 1);
        return 11;
      }
      if (next > 11) {
        setViewYear((y) => y + 1);
        return 0;
      }
      return next;
    });
  };

  const handleSelectDay = (iso: string) => {
    if (disabled) return;
    const parsed = parseIsoDate(iso);
    if (parsed && (parsed.year !== viewYear || parsed.month !== viewMonth)) {
      slideDirRef.current =
        parsed.year > viewYear || (parsed.year === viewYear && parsed.month > viewMonth) ? 1 : -1;
      tileReadyRef.current = false;
      setViewYear(parsed.year);
      setViewMonth(parsed.month);
    }

    if (mode === "single") {
      if (!isControlledSingle) {
        setInternalSingle(iso);
      }
      onValueChange?.(iso);
      return;
    }

    const [start, end] = currentRange;
    let nextRange: DateRangeValue;
    if (!start || (start && end)) {
      nextRange = [iso, null];
    } else if (iso < start) {
      nextRange = [iso, start];
    } else {
      nextRange = [start, iso];
    }

    if (!isControlledRange) {
      setInternalRange(nextRange);
    }
    onRangeChange?.(nextRange);
  };

  const handleJumpToday = () => {
    if (disabled) return;
    const targetIso = todayIso || getTodayIso();
    const parsed = parseIsoDate(targetIso);
    if (parsed) {
      if (parsed.year !== viewYear || parsed.month !== viewMonth) {
        slideDirRef.current =
          parsed.year > viewYear || (parsed.year === viewYear && parsed.month > viewMonth) ? 1 : -1;
        tileReadyRef.current = false;
        setViewYear(parsed.year);
        setViewMonth(parsed.month);
      }
      handleSelectDay(targetIso);
    }
  };

  const handleDayKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (event.key === "ArrowRight") nextIndex = index + 1;
    else if (event.key === "ArrowLeft") nextIndex = index - 1;
    else if (event.key === "ArrowDown") nextIndex = index + 7;
    else if (event.key === "ArrowUp") nextIndex = index - 7;

    if (nextIndex >= 0 && nextIndex < cells.length) {
      event.preventDefault();
      const targetCell = cells[nextIndex];
      if (targetCell) {
        dayRefs.current.get(targetCell.iso)?.focus();
      }
    }
  };

  // Compute effective range bounds (including live hover preview)
  const rangeStart = currentRange[0];
  const rangeEnd =
    currentRange[1] ??
    (mode === "range" && rangeStart && hoveredIso ? hoveredIso : null);
  const [effStart, effEnd] =
    rangeStart && rangeEnd
      ? rangeStart <= rangeEnd
        ? [rangeStart, rangeEnd]
        : [rangeEnd, rangeStart]
      : [rangeStart, null];

  dayRefs.current.clear();

  return (
    <div
      ref={setRootNode}
      className={cn("thesa-month-grid", className)}
      data-mode={mode}
      data-state={disabled ? "disabled" : "idle"}
      data-disabled={disabled ? "true" : "false"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-month-grid__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-month-grid__header">
        <div className="thesa-month-grid__title-group">
          <span className="thesa-month-grid__month">{MONTH_NAMES[viewMonth]}</span>
          <span className="thesa-month-grid__year">{viewYear}</span>
        </div>

        <div className="thesa-month-grid__nav">
          <button
            type="button"
            className="thesa-month-grid__today-pill"
            onClick={handleJumpToday}
            disabled={disabled}
          >
            Today
          </button>

          <button
            ref={prevBtnRef}
            type="button"
            className="thesa-month-grid__nav-btn"
            aria-label="Previous month"
            onClick={() => navigateMonth(-1)}
            disabled={disabled}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
              <path
                d="M9.75 4.25L6 8l3.75 3.75"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>

          <button
            ref={nextBtnRef}
            type="button"
            className="thesa-month-grid__nav-btn"
            aria-label="Next month"
            onClick={() => navigateMonth(1)}
            disabled={disabled}
          >
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" aria-hidden="true">
              <path
                d="M6.25 4.25L10 8l-3.75 3.75"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>
      </div>

      <div className="thesa-month-grid__weekdays" aria-hidden="true">
        {WEEKDAYS.map((wd) => (
          <span key={wd} className="thesa-month-grid__weekday">
            {wd}
          </span>
        ))}
      </div>

      <div
        ref={gridRef}
        role="grid"
        aria-label={`${MONTH_NAMES[viewMonth]} ${viewYear}`}
        className="thesa-month-grid__days"
        onMouseLeave={() => setHoveredIso(null)}
      >
        <span ref={activeTileRef} className="thesa-month-grid__active-tile" aria-hidden="true" />

        {cells.map((cell, index) => {
          const isToday = cell.iso === todayIso;
          const isSingleSelected = mode === "single" && cell.iso === currentSingle;
          const isRangeStart = mode === "range" && cell.iso === effStart;
          const isRangeEnd = mode === "range" && cell.iso === effEnd;
          const isInRange =
            mode === "range" &&
            Boolean(effStart && effEnd && cell.iso > effStart && cell.iso < effEnd);
          const isEndpoint = isSingleSelected || isRangeStart || isRangeEnd;
          const isActiveGlider = cell.iso === activeTileIso;

          return (
            <button
              key={cell.iso}
              ref={(node) => {
                if (node) dayRefs.current.set(cell.iso, node);
              }}
              type="button"
              role="gridcell"
              aria-selected={isEndpoint}
              aria-current={isToday ? "date" : undefined}
              disabled={disabled}
              className="thesa-month-grid__day"
              data-outside={!cell.inCurrentMonth ? "true" : "false"}
              data-today={isToday ? "true" : "false"}
              data-selected={isEndpoint ? "true" : "false"}
              data-glider={isActiveGlider ? "true" : "false"}
              data-in-range={isInRange ? "true" : "false"}
              data-range-start={isRangeStart ? "true" : "false"}
              data-range-end={isRangeEnd ? "true" : "false"}
              onClick={() => handleSelectDay(cell.iso)}
              onMouseEnter={() => {
                if (mode === "range") setHoveredIso(cell.iso);
              }}
              onKeyDown={(e) => handleDayKeyDown(e, index)}
            >
              <span className="thesa-month-grid__day-num">{cell.day}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default MonthGrid;
