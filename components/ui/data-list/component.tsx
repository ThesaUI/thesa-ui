"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface DataListColumn {
  key: string;
  label: string;
  align?: "left" | "right";
  sortable?: boolean;
}

export interface DataListRow {
  id: string;
  cells: Record<string, string | number>;
}

export interface DataListProps extends HTMLAttributes<HTMLDivElement> {
  columns: ReadonlyArray<DataListColumn>;
  rows: ReadonlyArray<DataListRow>;
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  emptyText?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

type SortDirection = "asc" | "desc";

interface SortState {
  key: string;
  direction: SortDirection;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function compareCellValues(a: string | number | undefined, b: string | number | undefined): number {
  if (a === undefined && b === undefined) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  if (typeof a === "number" && typeof b === "number") {
    return a - b;
  }
  const numA = Number(String(a).replace(/[^0-9.-]+/g, ""));
  const numB = Number(String(b).replace(/[^0-9.-]+/g, ""));
  const strA = String(a).trim();
  const strB = String(b).trim();
  const numericPattern = /^[+-]?[$€£¥]?\d[\d,.]*%?$/;
  if (
    numericPattern.test(strA) &&
    numericPattern.test(strB) &&
    Number.isFinite(numA) &&
    Number.isFinite(numB)
  ) {
    return numA - numB;
  }
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: "base" });
}

export function DataList({
  columns,
  rows,
  selectable = false,
  selectedIds,
  onSelectionChange,
  emptyText = "No records available.",
  effect,
  className,
  ref,
  ...rest
}: DataListProps) {
  const isControlled = selectedIds !== undefined;
  const [internalSelected, setInternalSelected] = useState<string[]>([]);
  const activeSelected = isControlled ? selectedIds : internalSelected;
  const selectedSet = useMemo(() => new Set(activeSelected), [activeSelected]);

  const [sortState, setSortState] = useState<SortState | null>(null);
  const [hoveredRowId, setHoveredRowId] = useState<string | null>(null);
  const [focusedRowId, setFocusedRowId] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLSpanElement | null>(null);
  const rowRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const chevronRefs = useRef<Map<string, SVGSVGElement>>(new Map());
  const checkboxBoxRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const checkboxPathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const selectAllInputRef = useRef<HTMLInputElement | null>(null);

  const highlightAnimRef = useRef<JSAnimation | null>(null);
  const reflowAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const checkAnimsRef = useRef<JSAnimation[]>([]);
  const prevHighlightVisibleRef = useRef(false);
  const prevSelectedSetRef = useRef<Set<string>>(new Set(activeSelected));
  const hasMountedRef = useRef(false);

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref]
  );

  const sortedRows = useMemo(() => {
    if (!sortState) return rows;
    const { key, direction } = sortState;
    const mult = direction === "asc" ? 1 : -1;
    return [...rows].sort((rowA, rowB) => {
      const cmp = compareCellValues(rowA.cells[key], rowB.cells[key]);
      if (cmp !== 0) return cmp * mult;
      return rowA.id.localeCompare(rowB.id);
    });
  }, [rows, sortState]);

  const allSelected = rows.length > 0 && rows.every((r) => selectedSet.has(r.id));
  const someSelected = rows.some((r) => selectedSet.has(r.id)) && !allSelected;

  useEffect(() => {
    if (selectAllInputRef.current) {
      selectAllInputRef.current.indeterminate = someSelected;
    }
  }, [someSelected]);

  const updateSelection = useCallback(
    (nextIds: string[]) => {
      if (!isControlled) {
        setInternalSelected(nextIds);
      }
      onSelectionChange?.(nextIds);
    },
    [isControlled, onSelectionChange]
  );

  const toggleRowSelection = useCallback(
    (rowId: string) => {
      const next = new Set(activeSelected);
      if (next.has(rowId)) {
        next.delete(rowId);
      } else {
        next.add(rowId);
      }
      updateSelection(Array.from(next));
    },
    [activeSelected, updateSelection]
  );

  const toggleAllSelection = useCallback(() => {
    if (allSelected) {
      updateSelection([]);
    } else {
      updateSelection(rows.map((r) => r.id));
    }
  }, [allSelected, rows, updateSelection]);

  const handleSortToggle = useCallback((colKey: string) => {
    setSortState((prev) => {
      if (!prev || prev.key !== colKey) {
        return { key: colKey, direction: "asc" };
      }
      return {
        key: colKey,
        direction: prev.direction === "asc" ? "desc" : "asc",
      };
    });
  }, []);

  // Spring-rotate 1:1 sort chevrons & stagger-reflow rows on sort change
  useEffect(() => {
    if (!sortState) return;

    for (const col of columns) {
      if (!col.sortable) continue;
      const svg = chevronRefs.current.get(col.key);
      if (!svg) continue;
      const targetDeg =
        sortState.key === col.key && sortState.direction === "desc" ? 180 : 0;

      chevronAnimsRef.current.get(col.key)?.cancel();

      if (prefersReducedMotion()) {
        svg.style.transform = targetDeg === 0 ? "" : `rotate(${targetDeg}deg)`;
        continue;
      }

      const anim = animate(svg, {
        rotate: targetDeg,
        ease: spring({ stiffness: 460, damping: 24, mass: 0.74 }),
      });
      chevronAnimsRef.current.set(col.key, anim);
    }

    const rowEls: HTMLDivElement[] = [];
    for (const row of sortedRows) {
      const el = rowRefs.current.get(row.id);
      if (el) rowEls.push(el);
    }

    reflowAnimRef.current?.cancel();
    if (rowEls.length > 0 && !prefersReducedMotion()) {
      reflowAnimRef.current = animate(rowEls, {
        translateY: [6, 0],
        opacity: [0.68, 1],
        duration: 280,
        delay: stagger(24),
        ease: "out(3)",
        onComplete: () => {
          for (const el of rowEls) {
            el.style.transform = "";
            el.style.opacity = "";
          }
        },
      });
    }

    return () => {
      reflowAnimRef.current?.cancel();
    };
  }, [sortState, columns, sortedRows]);

  // Glide smooth tonal row highlight pill using Math.round integer translateY & exact height
  const highlightedRowId = hoveredRowId ?? focusedRowId;

  useEffect(() => {
    const pill = highlightRef.current;
    if (!pill) return;

    highlightAnimRef.current?.cancel();
    highlightAnimRef.current = null;

    const targetRow = highlightedRowId ? rowRefs.current.get(highlightedRowId) : null;

    if (!targetRow) {
      prevHighlightVisibleRef.current = false;
      if (prefersReducedMotion()) {
        pill.style.opacity = "0";
        return;
      }
      highlightAnimRef.current = animate(pill, {
        opacity: 0,
        duration: 160,
        ease: "out(2)",
      });
      return;
    }

    const topPx = Math.round(targetRow.offsetTop);
    const heightPx = Math.round(targetRow.offsetHeight);
    pill.style.height = `${heightPx}px`;

    if (prefersReducedMotion()) {
      pill.style.transform = `translate3d(0, ${topPx}px, 0)`;
      pill.style.opacity = "1";
      prevHighlightVisibleRef.current = true;
      return;
    }

    if (!prevHighlightVisibleRef.current) {
      pill.style.transform = `translate3d(0, ${topPx}px, 0)`;
      prevHighlightVisibleRef.current = true;
      highlightAnimRef.current = animate(pill, {
        opacity: [0, 1],
        duration: 150,
        ease: "out(3)",
      });
    } else {
      highlightAnimRef.current = animate(pill, {
        translateY: topPx,
        opacity: 1,
        ease: spring({ stiffness: 480, damping: 32, mass: 0.72 }),
      });
    }

    return () => {
      highlightAnimRef.current?.cancel();
    };
  }, [highlightedRowId, sortedRows]);

  // Spring checkbox pop + crisp createDrawable checkmark stroke draw on selection change
  useEffect(() => {
    if (!selectable) return;

    const prevSet = prevSelectedSetRef.current;
    const nextSet = new Set(activeSelected);
    prevSelectedSetRef.current = nextSet;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      for (const row of rows) {
        const pathEl = checkboxPathRefs.current.get(row.id);
        if (!pathEl) continue;
        const drawables = createDrawable(pathEl, 0, 0);
        const val = nextSet.has(row.id) ? "0 1" : "0 0";
        for (const d of drawables) d.setAttribute("draw", val);
      }
      return;
    }

    for (const a of checkAnimsRef.current) a.cancel();
    checkAnimsRef.current = [];

    for (const row of rows) {
      const wasSelected = prevSet.has(row.id);
      const isNowSelected = nextSet.has(row.id);
      if (wasSelected === isNowSelected) continue;

      const boxEl = checkboxBoxRefs.current.get(row.id);
      const pathEl = checkboxPathRefs.current.get(row.id);

      if (pathEl) {
        const drawables = createDrawable(pathEl, 0, 0);
        if (prefersReducedMotion()) {
          for (const d of drawables) d.setAttribute("draw", isNowSelected ? "0 1" : "0 0");
        } else {
          checkAnimsRef.current.push(
            animate(drawables, {
              draw: isNowSelected ? ["0 0", "0 1"] : ["0 1", "0 0"],
              duration: isNowSelected ? 220 : 140,
              ease: "out(3)",
            })
          );
        }
      }

      if (boxEl && !prefersReducedMotion()) {
        checkAnimsRef.current.push(
          animate(boxEl, {
            scale: isNowSelected ? [0.84, 1.08, 1] : [0.92, 1],
            ease: spring({ stiffness: 520, damping: 20, mass: 0.7 }),
            onComplete: () => {
              boxEl.style.transform = "";
            },
          })
        );
      }
    }
  }, [activeSelected, rows, selectable]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      highlightAnimRef.current?.cancel();
      reflowAnimRef.current?.cancel();
      for (const a of chevronAnimsRef.current.values()) a.cancel();
      for (const a of checkAnimsRef.current) a.cancel();
    };
  }, []);

  const gridTemplateColumns = useMemo(() => {
    const colTracks = columns.map((col, idx) => {
      if (idx === 0) return "minmax(120px, 1.4fr)";
      return col.align === "right" ? "minmax(76px, 0.8fr)" : "minmax(88px, 1fr)";
    });
    if (selectable) {
      return `36px ${colTracks.join(" ")}`;
    }
    return colTracks.join(" ");
  }, [columns, selectable]);

  const gridStyle = useMemo(
    () => ({ "--data-list-cols": gridTemplateColumns }) as CSSProperties,
    [gridTemplateColumns]
  );

  return (
    <div
      ref={assignRef}
      className={cn("thesa-data-list", className)}
      style={gridStyle}
      data-selectable={selectable ? "true" : "false"}
      data-sorted-key={sortState?.key ?? ""}
      data-sorted-dir={sortState?.direction ?? ""}
      data-selected-count={activeSelected.length}
      {...rest}
    >
      {effect ? (
        <span className="thesa-data-list__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-data-list__table" role="table">
        <div className="thesa-data-list__head" role="rowgroup">
          <div className="thesa-data-list__header-row" role="row">
            {selectable ? (
              <div
                className="thesa-data-list__header-cell thesa-data-list__header-cell--check"
                role="columnheader"
              >
                <label className="thesa-data-list__check-wrap">
                  <input
                    ref={selectAllInputRef}
                    type="checkbox"
                    className="thesa-data-list__check-input"
                    checked={allSelected}
                    onChange={toggleAllSelection}
                    aria-label="Select all rows"
                  />
                  <span
                    className="thesa-data-list__check-box"
                    data-checked={allSelected ? "true" : "false"}
                    data-indeterminate={someSelected ? "true" : "false"}
                    aria-hidden="true"
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                      {someSelected ? (
                        <path
                          d="M3 6H9"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                        />
                      ) : (
                        <path
                          d="M2.5 6.2L4.9 8.5L9.5 3.6"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          style={{ opacity: allSelected ? 1 : 0 }}
                        />
                      )}
                    </svg>
                  </span>
                </label>
              </div>
            ) : null}

            {columns.map((col) => {
              const isSorted = sortState?.key === col.key;
              const ariaSort = !col.sortable
                ? undefined
                : isSorted
                  ? sortState.direction === "asc"
                    ? "ascending"
                    : "descending"
                  : "none";

              return (
                <div
                  key={col.key}
                  className="thesa-data-list__header-cell"
                  data-align={col.align ?? "left"}
                  role="columnheader"
                  aria-sort={ariaSort}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      className="thesa-data-list__sort-btn"
                      data-active={isSorted ? "true" : "false"}
                      onClick={() => handleSortToggle(col.key)}
                    >
                      <span className="thesa-data-list__sort-label">{col.label}</span>
                      <svg
                        ref={(node) => {
                          if (node) chevronRefs.current.set(col.key, node);
                          else chevronRefs.current.delete(col.key);
                        }}
                        className="thesa-data-list__chevron"
                        width="12"
                        height="12"
                        viewBox="0 0 12 12"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M3 7.5L6 4.5L9 7.5"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </button>
                  ) : (
                    <span className="thesa-data-list__header-label">{col.label}</span>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div
          ref={bodyRef}
          className="thesa-data-list__body"
          role="rowgroup"
          onPointerLeave={() => setHoveredRowId(null)}
        >
          <span
            ref={highlightRef}
            className="thesa-data-list__highlight"
            aria-hidden="true"
          />

          {sortedRows.length === 0 ? (
            <div className="thesa-data-list__empty" role="row">
              <div className="thesa-data-list__empty-cell" role="cell">
                {emptyText}
              </div>
            </div>
          ) : (
            sortedRows.map((row) => {
              const isSelected = selectedSet.has(row.id);
              const isHighlighted = highlightedRowId === row.id;

              return (
                <div
                  key={row.id}
                  ref={(node) => {
                    if (node) rowRefs.current.set(row.id, node);
                    else rowRefs.current.delete(row.id);
                  }}
                  className="thesa-data-list__row"
                  role="row"
                  aria-selected={selectable ? isSelected : undefined}
                  data-selected={isSelected ? "true" : "false"}
                  data-highlighted={isHighlighted ? "true" : "false"}
                  onPointerEnter={() => setHoveredRowId(row.id)}
                  onFocus={() => setFocusedRowId(row.id)}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
                      setFocusedRowId((prev) => (prev === row.id ? null : prev));
                    }
                  }}
                  onClick={selectable ? () => toggleRowSelection(row.id) : undefined}
                >
                  {selectable ? (
                    <div
                      className="thesa-data-list__cell thesa-data-list__cell--check"
                      role="cell"
                      onClick={(event) => event.stopPropagation()}
                    >
                      <label className="thesa-data-list__check-wrap">
                        <input
                          type="checkbox"
                          className="thesa-data-list__check-input"
                          checked={isSelected}
                          onChange={() => toggleRowSelection(row.id)}
                          aria-label={`Select row ${row.id}`}
                        />
                        <span
                          ref={(node) => {
                            if (node) checkboxBoxRefs.current.set(row.id, node);
                            else checkboxBoxRefs.current.delete(row.id);
                          }}
                          className="thesa-data-list__check-box"
                          data-checked={isSelected ? "true" : "false"}
                          aria-hidden="true"
                        >
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                            <path
                              ref={(node) => {
                                if (node) checkboxPathRefs.current.set(row.id, node);
                                else checkboxPathRefs.current.delete(row.id);
                              }}
                              d="M2.5 6.2L4.9 8.5L9.5 3.6"
                              stroke="currentColor"
                              strokeWidth="1.75"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                      </label>
                    </div>
                  ) : null}

                  {columns.map((col, colIdx) => {
                    const cellVal = row.cells[col.key];
                    const isNumeric = typeof cellVal === "number" || col.align === "right";
                    return (
                      <div
                        key={col.key}
                        className={cn(
                          "thesa-data-list__cell",
                          colIdx === 0 && "thesa-data-list__cell--primary",
                          isNumeric && "thesa-data-list__cell--numeric"
                        )}
                        data-align={col.align ?? "left"}
                        role="cell"
                      >
                        <span className="thesa-data-list__cell-text">
                          {cellVal !== undefined ? String(cellVal) : ""}
                        </span>
                      </div>
                    );
                  })}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}

export default DataList;
