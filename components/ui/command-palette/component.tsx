"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, stagger, type JSAnimation } from "animejs";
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
    (ref as { current: T | null }).current = value;
  }
}

export interface CommandPaletteItem {
  id: string;
  label: string;
  group?: string;
  shortcut?: string;
  meta?: string;
  onSelect?: () => void;
  disabled?: boolean;
}

export interface CommandPaletteProps
  extends Omit<HTMLAttributes<HTMLElement>, "children" | "onSelect"> {
  /** Controls whether the command palette is open. */
  open: boolean;
  /** Callback fired when the palette requests to open or close. */
  onOpenChange?: (open: boolean) => void;
  /** List of selectable commands. */
  items: ReadonlyArray<CommandPaletteItem>;
  /** Search input placeholder copy. */
  placeholder?: string;
  /** Message displayed when filtering yields zero matches. */
  emptyText?: string;
  /** Renders an inline framed preview instead of a top-layer modal `<dialog>`. */
  inlinePreview?: boolean;
  /** Optional controlled search query. */
  query?: string;
  /** Callback fired when the search query changes. */
  onQueryChange?: (query: string) => void;
  /** Optional controlled active row index (useful for non-interactive previews). */
  activeIndex?: number;
  /** Optional decorative effect layer rendered behind content. */
  effect?: ReactNode;
  /** Forwarded ref to the root `<dialog>` or inline preview container. */
  ref?: Ref<HTMLElement>;
}

interface IndexedItem {
  item: CommandPaletteItem;
  flatIndex: number;
}

interface ItemGroup {
  name: string;
  entries: IndexedItem[];
}

export function CommandPalette({
  open,
  onOpenChange,
  items,
  placeholder = "Type a command or search...",
  emptyText = "No matching commands.",
  inlinePreview = false,
  query: controlledQuery,
  onQueryChange,
  activeIndex: controlledActiveIndex,
  effect,
  className,
  ref,
  ...rest
}: CommandPaletteProps) {
  const baseId = useId();
  const listboxId = `${baseId}-listbox`;

  const [internalQuery, setInternalQuery] = useState("");
  const query = controlledQuery !== undefined ? controlledQuery : internalQuery;

  const setQuery = useCallback(
    (next: string) => {
      if (controlledQuery === undefined) {
        setInternalQuery(next);
      }
      onQueryChange?.(next);
    },
    [controlledQuery, onQueryChange],
  );

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!term) return items;
    return items.filter((item) => {
      const hay = [item.label, item.group, item.meta, item.shortcut]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(term);
    });
  }, [items, query]);

  const resultsSignature = useMemo(
    () => filtered.map((item) => item.id).join("\u001f"),
    [filtered],
  );

  const groups = useMemo<ItemGroup[]>(() => {
    const map = new Map<string, IndexedItem[]>();
    filtered.forEach((item, flatIndex) => {
      const groupName = item.group ?? "";
      const bucket = map.get(groupName);
      if (bucket) {
        bucket.push({ item, flatIndex });
      } else {
        map.set(groupName, [{ item, flatIndex }]);
      }
    });
    return Array.from(map.entries()).map(([name, entries]) => ({ name, entries }));
  }, [filtered]);

  const firstEnabledIndex = useMemo(
    () => filtered.findIndex((item) => !item.disabled),
    [filtered],
  );

  const [internalActive, setInternalActive] = useState<number>(firstEnabledIndex);

  useEffect(() => {
    if (controlledActiveIndex !== undefined) return;
    setInternalActive(firstEnabledIndex);
  }, [firstEnabledIndex, controlledActiveIndex, open]);

  const activeIndex = useMemo(() => {
    if (filtered.length === 0) return -1;
    const candidate =
      controlledActiveIndex !== undefined ? controlledActiveIndex : internalActive;
    if (candidate >= 0 && candidate < filtered.length) {
      const target = filtered[candidate];
      if (target && !target.disabled) return candidate;
    }
    return firstEnabledIndex;
  }, [controlledActiveIndex, internalActive, filtered, firstEnabledIndex]);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const rowRefs = useRef<Map<number, HTMLButtonElement>>(new Map());
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const backdropAnimRef = useRef<JSAnimation | null>(null);
  const panelAnimRef = useRef<JSAnimation | null>(null);
  const listAnimRef = useRef<JSAnimation | null>(null);
  const pillAnimRef = useRef<JSAnimation | null>(null);
  const pillMeasuredRef = useRef(false);

  const restoreFocus = useCallback(() => {
    const prev = prevFocusRef.current;
    prevFocusRef.current = null;
    if (prev && prev.isConnected) {
      prev.focus();
    }
  }, []);

  // Native <dialog> open/close lifecycle with smooth backdrop dim+blur fade and panel scale(0.96 -> 1)
  useEffect(() => {
    if (inlinePreview) return;
    const dialog = dialogRef.current;
    const backdrop = backdropRef.current;
    const panel = panelRef.current;
    if (!dialog) return;

    backdropAnimRef.current?.cancel();
    backdropAnimRef.current = null;
    panelAnimRef.current?.cancel();
    panelAnimRef.current = null;

    if (open) {
      if (!dialog.open) {
        prevFocusRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        dialog.showModal();
      }
      pillMeasuredRef.current = false;

      if (prefersReducedMotion()) {
        if (backdrop) backdrop.style.opacity = "1";
        if (panel) {
          panel.style.opacity = "1";
          panel.style.transform = "";
        }
      } else {
        if (backdrop) {
          backdropAnimRef.current = animate(backdrop, {
            opacity: [0, 1],
            duration: 220,
            ease: "out(3)",
          });
        }
        if (panel) {
          panelAnimRef.current = animate(panel, {
            opacity: [0, 1],
            scale: [0.96, 1],
            translateY: [8, 0],
            ease: spring({ stiffness: 420, damping: 28, mass: 0.86 }),
            onComplete: () => {
              panel.style.transform = "";
            },
          });
        }
      }

      const frameId = window.requestAnimationFrame(() => {
        inputRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    if (dialog.open) {
      const finishClose = () => {
        if (dialog.open) dialog.close();
        if (controlledQuery === undefined) setInternalQuery("");
        restoreFocus();
      };

      if (!panel || prefersReducedMotion()) {
        if (backdrop) backdrop.style.opacity = "0";
        finishClose();
      } else {
        if (backdrop) {
          backdropAnimRef.current = animate(backdrop, {
            opacity: 0,
            duration: 135,
            ease: "out(2)",
          });
        }
        panelAnimRef.current = animate(panel, {
          opacity: 0,
          scale: 0.96,
          translateY: 6,
          duration: 130,
          ease: "out(3)",
          onComplete: finishClose,
        });
      }
    }
  }, [open, inlinePreview, controlledQuery, restoreFocus]);

  // Staggered list entrance (fade-rise) whenever search results update/filter or palette opens
  useEffect(() => {
    if (!open) return;
    const list = listRef.current;
    if (!list) return;

    const rows = list.querySelectorAll<HTMLButtonElement>(".thesa-command-palette__item");
    if (rows.length === 0) return;

    listAnimRef.current?.cancel();
    listAnimRef.current = null;

    if (prefersReducedMotion()) {
      rows.forEach((row) => {
        row.style.opacity = "1";
        row.style.transform = "";
      });
      return;
    }

    listAnimRef.current = animate(rows, {
      opacity: [0, 1],
      translateY: [6, 0],
      delay: stagger(28, { start: 18 }),
      duration: 220,
      ease: "out(3)",
      onComplete: () => {
        rows.forEach((row) => {
          row.style.transform = "";
        });
      },
    });

    return () => {
      listAnimRef.current?.cancel();
      listAnimRef.current = null;
    };
  }, [resultsSignature, open]);

  // Cancel all animations on unmount
  useEffect(() => {
    return () => {
      backdropAnimRef.current?.cancel();
      panelAnimRef.current?.cancel();
      listAnimRef.current?.cancel();
      pillAnimRef.current?.cancel();
    };
  }, []);

  // Floating rounded pill highlight gliding behind active/hovered row
  const syncPill = useCallback(
    (instant: boolean) => {
      const pill = pillRef.current;
      if (!pill) return;

      pillAnimRef.current?.cancel();
      pillAnimRef.current = null;

      if (activeIndex < 0) {
        pill.style.opacity = "0";
        return;
      }

      const row = rowRefs.current.get(activeIndex);
      if (!row) {
        pill.style.opacity = "0";
        return;
      }

      const targetY = Math.round(row.offsetTop);
      const targetHeight = Math.round(row.offsetHeight);
      pill.style.height = `${targetHeight}px`;

      if (instant || prefersReducedMotion()) {
        pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
        pill.style.opacity = "1";
      } else {
        pillAnimRef.current = animate(pill, {
          translateY: targetY,
          opacity: 1,
          ease: spring({ stiffness: 460, damping: 29, mass: 0.8 }),
          onComplete: () => {
            pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
          },
        });
      }
    },
    [activeIndex],
  );

  useLayoutEffect(() => {
    if (!open && !inlinePreview) return;
    const instant = !pillMeasuredRef.current;
    syncPill(instant);
    if (activeIndex >= 0) {
      pillMeasuredRef.current = true;
    }
  }, [open, inlinePreview, activeIndex, filtered, syncPill]);

  // Keep active row visible using container-only list.scrollTop (never scrolls page window)
  useEffect(() => {
    if (inlinePreview || !open || activeIndex < 0) return;
    const list = listRef.current;
    const row = rowRefs.current.get(activeIndex);
    if (!list || !row) return;

    const rowTop = row.offsetTop;
    const rowBottom = rowTop + row.offsetHeight;
    const viewTop = list.scrollTop;
    const viewBottom = viewTop + list.clientHeight;

    if (rowTop < viewTop) {
      list.scrollTop = Math.max(0, rowTop - 6);
    } else if (rowBottom > viewBottom) {
      list.scrollTop = rowBottom - list.clientHeight + 6;
    }
  }, [activeIndex, open, inlinePreview]);

  const moveSelection = useCallback(
    (direction: 1 | -1) => {
      if (filtered.length === 0) return;
      const start = activeIndex < 0 ? (direction === 1 ? -1 : 0) : activeIndex;
      for (let step = 1; step <= filtered.length; step += 1) {
        const next = (start + direction * step + filtered.length) % filtered.length;
        const candidate = filtered[next];
        if (candidate && !candidate.disabled) {
          setInternalActive(next);
          return;
        }
      }
    },
    [filtered, activeIndex],
  );

  const jumpBoundary = useCallback(
    (edge: "start" | "end") => {
      if (filtered.length === 0) return;
      if (edge === "start") {
        const idx = filtered.findIndex((item) => !item.disabled);
        if (idx >= 0) setInternalActive(idx);
      } else {
        for (let idx = filtered.length - 1; idx >= 0; idx -= 1) {
          const item = filtered[idx];
          if (item && !item.disabled) {
            setInternalActive(idx);
            return;
          }
        }
      }
    },
    [filtered],
  );

  const executeItem = useCallback(
    (item: CommandPaletteItem | undefined) => {
      if (!item || item.disabled) return;
      item.onSelect?.();
      if (!inlinePreview) {
        onOpenChange?.(false);
      }
    },
    [inlinePreview, onOpenChange],
  );

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      moveSelection(1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      moveSelection(-1);
    } else if (event.key === "Home") {
      event.preventDefault();
      jumpBoundary("start");
    } else if (event.key === "End") {
      event.preventDefault();
      jumpBoundary("end");
    } else if (event.key === "Enter") {
      event.preventDefault();
      executeItem(filtered[activeIndex]);
    } else if (event.key === "Escape") {
      event.preventDefault();
      onOpenChange?.(false);
    }
  };

  const activeOptionId =
    activeIndex >= 0 && filtered[activeIndex]
      ? `${baseId}-opt-${filtered[activeIndex].id}`
      : undefined;

  const panelContent = (
    <div ref={panelRef} className="thesa-command-palette__panel">
      {effect ? (
        <span className="thesa-command-palette__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-command-palette__header">
        <div className="thesa-command-palette__search-well">
          <svg
            className="thesa-command-palette__search-icon"
            viewBox="0 0 16 16"
            width="15"
            height="15"
            fill="none"
            aria-hidden="true"
          >
            <circle
              cx="7.25"
              cy="7.25"
              r="4.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M10.75 10.75L13.75 13.75"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={open}
            aria-controls={listboxId}
            aria-autocomplete="list"
            aria-activedescendant={activeOptionId}
            aria-label={placeholder}
            placeholder={placeholder}
            value={query}
            readOnly={inlinePreview && controlledQuery !== undefined}
            tabIndex={inlinePreview ? -1 : 0}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={handleKeyDown}
            className="thesa-command-palette__input"
          />
          <kbd className="thesa-command-palette__esc" aria-hidden="true">
            Esc
          </kbd>
        </div>
      </div>

      <div
        ref={listRef}
        id={listboxId}
        role="listbox"
        aria-label="Available commands"
        className="thesa-command-palette__list"
      >
        <span
          ref={pillRef}
          className="thesa-command-palette__pill"
          aria-hidden="true"
        />

        {filtered.length === 0 ? (
          <div className="thesa-command-palette__empty" role="status">
            {emptyText}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.name || "__default"} className="thesa-command-palette__group">
              {group.name ? (
                <div className="thesa-command-palette__group-label" aria-hidden="true">
                  {group.name}
                </div>
              ) : null}
              {group.entries.map(({ item, flatIndex }) => {
                const isActive = flatIndex === activeIndex;
                return (
                  <button
                    key={item.id}
                    id={`${baseId}-opt-${item.id}`}
                    ref={(node) => {
                      if (node) {
                        rowRefs.current.set(flatIndex, node);
                      } else {
                        rowRefs.current.delete(flatIndex);
                      }
                    }}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    aria-disabled={item.disabled || undefined}
                    disabled={item.disabled}
                    tabIndex={-1}
                    data-active={isActive ? "true" : "false"}
                    className="thesa-command-palette__item"
                    onMouseEnter={() => {
                      if (!item.disabled && controlledActiveIndex === undefined) {
                        setInternalActive(flatIndex);
                      }
                    }}
                    onClick={() => executeItem(item)}
                  >
                    <span className="thesa-command-palette__item-main">
                      <span className="thesa-command-palette__item-label">
                        {item.label}
                      </span>
                      {item.meta ? (
                        <span className="thesa-command-palette__item-meta">
                          {item.meta}
                        </span>
                      ) : null}
                    </span>
                    {item.shortcut ? (
                      <kbd className="thesa-command-palette__shortcut">
                        {item.shortcut}
                      </kbd>
                    ) : null}
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>

      <div className="thesa-command-palette__footer" aria-hidden="true">
        <span className="thesa-command-palette__footer-hint">
          <kbd>&uarr;</kbd> <kbd>&darr;</kbd> Move
        </span>
        <span className="thesa-command-palette__footer-hint">
          <kbd>&crarr;</kbd> Run
        </span>
        <span className="thesa-command-palette__count">
          {filtered.length} {filtered.length === 1 ? "result" : "results"}
        </span>
      </div>
    </div>
  );

  if (inlinePreview) {
    return (
      <div
        ref={(node) => assignRef(ref, node)}
        role="region"
        aria-label="Command palette preview"
        data-open={open ? "true" : "false"}
        data-state={open ? "open" : "closed"}
        data-preview="inline"
        className={cn("thesa-command-palette", "thesa-command-palette--inline", className)}
        {...rest}
      >
        {panelContent}
      </div>
    );
  }

  return (
    <dialog
      ref={(node) => {
        dialogRef.current = node;
        assignRef(ref, node);
      }}
      aria-label="Command palette"
      data-open={open ? "true" : "false"}
      data-state={open ? "open" : "closed"}
      className={cn("thesa-command-palette", className)}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange?.(false);
      }}
      {...rest}
    >
      <div
        ref={backdropRef}
        className="thesa-command-palette__backdrop"
        aria-hidden="true"
        onClick={() => onOpenChange?.(false)}
      />
      {panelContent}
    </dialog>
  );
}

export default CommandPalette;
