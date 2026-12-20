"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, stagger, type JSAnimation } from "animejs";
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

export interface SearchSelectOption {
  value: string;
  label: string;
  meta?: string;
  group?: string;
  disabled?: boolean;
}

export interface SearchSelectProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  options: ReadonlyArray<SearchSelectOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  label?: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Controlled search query for previewing live filtering without focusing. */
  searchQuery?: string;
  /** Renders the popover inline as a framed preview and never steals browser focus. */
  inlinePreview?: boolean;
  name?: string;
  disabled?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function SearchSelect({
  id: idProp,
  options,
  value,
  defaultValue = "",
  onValueChange,
  placeholder = "Select an option",
  searchPlaceholder = "Filter options...",
  emptyText = "No matching options",
  label,
  open,
  onOpenChange,
  searchQuery,
  inlinePreview = false,
  name,
  disabled = false,
  className,
  effect,
  ref,
  ...rest
}: SearchSelectProps) {
  const autoId = useId();
  const baseId = idProp ?? `thesa-ss-${autoId}`;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;

  const isControlledValue = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const currentValue = isControlledValue ? value : internalValue;

  const isControlledOpen = open !== undefined;
  const [internalOpen, setInternalOpen] = useState<boolean>(inlinePreview);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isOpen = isDisabled
    ? false
    : inlinePreview
      ? true
      : isControlledOpen
        ? open
        : internalOpen;

  const [isRendered, setIsRendered] = useState<boolean>(isOpen);
  const [internalQuery, setInternalQuery] = useState<string>("");
  const query = searchQuery !== undefined ? searchQuery : internalQuery;
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const checkPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const panelAnimRef = useRef<JSAnimation | null>(null);
  const listAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const highlightAnimRef = useRef<JSAnimation | null>(null);
  const checkAnimRef = useRef<JSAnimation | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const highlightReadyRef = useRef<boolean>(false);

  const selectedOption = useMemo(
    () => options.find((opt) => opt.value === currentValue),
    [currentValue, options]
  );

  const filteredOptions = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return options;
    return options.filter(
      (opt) =>
        opt.label.toLowerCase().includes(q) ||
        (opt.meta?.toLowerCase().includes(q) ?? false) ||
        (opt.group?.toLowerCase().includes(q) ?? false)
    );
  }, [options, query]);

  const groupedSections = useMemo(() => {
    const sections: Array<{ group: string | null; items: Array<{ opt: SearchSelectOption; flatIndex: number }> }> = [];
    const map = new Map<string, number>();

    filteredOptions.forEach((opt, flatIndex) => {
      const key = opt.group ?? "__ungrouped__";
      const existing = map.get(key);
      if (existing !== undefined) {
        sections[existing]?.items.push({ opt, flatIndex });
      } else {
        map.set(key, sections.length);
        sections.push({
          group: opt.group ?? null,
          items: [{ opt, flatIndex }],
        });
      }
    });

    return sections;
  }, [filteredOptions]);

  const findEnabledIndex = useCallback(
    (start: number, step: 1 | -1): number => {
      const len = filteredOptions.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const idx = (start + i * step + len) % len;
        if (!filteredOptions[idx]?.disabled) return idx;
      }
      return -1;
    },
    [filteredOptions]
  );

  const setOpenState = useCallback(
    (nextOpen: boolean, returnFocus = false) => {
      if (inlinePreview) return;
      if (isDisabled && nextOpen) return;
      if (!isControlledOpen) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
      if (!nextOpen) {
        setInternalQuery("");
        if (returnFocus) {
          triggerRef.current?.focus();
        }
      }
    },
    [inlinePreview, isControlledOpen, isDisabled, onOpenChange]
  );

  const selectValue = useCallback(
    (nextVal: string, closeAfter = true, returnFocus = true) => {
      if (isDisabled) return;
      if (!isControlledValue) {
        setInternalValue(nextVal);
      }
      onValueChange?.(nextVal);
      if (closeAfter && !inlinePreview) {
        setOpenState(false, returnFocus);
      }
    },
    [inlinePreview, isControlledValue, isDisabled, onValueChange, setOpenState]
  );

  const setRootNode = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync <fieldset disabled> and <form> reset
  useEffect(() => {
    const trigger = triggerRef.current;
    const form = hiddenInputRef.current?.form;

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
      if (!isControlledValue) {
        setInternalValue(defaultValue);
      }
      onValueChange?.(defaultValue);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, disabled, isControlledValue, onValueChange]);

  // Outside click closes popover
  useEffect(() => {
    if (!isOpen || inlinePreview) return;
    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setOpenState(false, false);
      }
    };
    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [inlinePreview, isOpen, setOpenState]);

  // Rotating 180° chevron
  useEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;

    chevronAnimRef.current?.cancel();
    const angle = isOpen ? 180 : 0;

    if (prefersReducedMotion()) {
      chevron.style.transform = angle === 0 ? "" : `rotate(${angle}deg)`;
      return () => {
        chevron.style.transform = "";
      };
    }

    chevronAnimRef.current = animate(chevron, {
      rotate: angle,
      ease: spring({ stiffness: 420, damping: 26, mass: 0.8 }),
      onComplete: () => {
        if (angle === 0) chevron.style.transform = "";
      },
    });

    return () => {
      chevronAnimRef.current?.cancel();
      chevron.style.transform = "";
    };
  }, [isOpen]);

  // Mount/unmount popover & animate reveal
  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      setIsRendered(true);
      const selIdx = filteredOptions.findIndex((o) => o.value === currentValue && !o.disabled);
      setHighlightedIndex(selIdx >= 0 ? selIdx : findEnabledIndex(0, 1));
    } else {
      highlightReadyRef.current = false;
      const panel = panelRef.current;
      if (!panel || prefersReducedMotion()) {
        setIsRendered(false);
        return;
      }
      panelAnimRef.current?.cancel();
      panelAnimRef.current = animate(panel, {
        opacity: [1, 0],
        scaleY: [1, 0.94],
        translateY: [0, -4],
        duration: 130,
        ease: "out(3)",
      });
      closeTimerRef.current = window.setTimeout(() => {
        setIsRendered(false);
        closeTimerRef.current = null;
      }, 135);
    }

    return () => {
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
    };
  }, [isOpen]);

  // Panel open entrance & search focus (NEVER focus when inlinePreview is true)
  useIsomorphicLayoutEffect(() => {
    if (!isRendered || !isOpen) return;
    const panel = panelRef.current;
    if (!panel) return;

    if (!inlinePreview) {
      searchInputRef.current?.focus();
    }

    if (prefersReducedMotion()) {
      panel.style.opacity = "";
      panel.style.transform = "";
      return;
    }

    panelAnimRef.current?.cancel();
    panelAnimRef.current = animate(panel, {
      opacity: [0, 1],
      scaleY: [0.95, 1],
      translateY: [-6, 0],
      duration: 180,
      ease: "out(3)",
      onComplete: () => {
        panel.style.opacity = "";
        panel.style.transform = "";
      },
    });

    return () => {
      panelAnimRef.current?.cancel();
      panel.style.opacity = "";
      panel.style.transform = "";
    };
  }, [isRendered, isOpen, inlinePreview]);

  // Staggered filtered list entrance on query change or open
  useEffect(() => {
    if (!isRendered || !isOpen) return;
    const nodes = optionRefs.current.filter((n): n is HTMLDivElement => n !== null);
    if (nodes.length === 0) return;

    // Keep highlighted index valid after filter change
    const selIdx = filteredOptions.findIndex((o) => o.value === currentValue && !o.disabled);
    setHighlightedIndex(selIdx >= 0 ? selIdx : findEnabledIndex(0, 1));

    if (prefersReducedMotion()) {
      for (const node of nodes) {
        node.style.opacity = "";
        node.style.transform = "";
      }
      return;
    }

    listAnimRef.current?.cancel();
    listAnimRef.current = animate(nodes, {
      opacity: [0, 1],
      translateY: [4, 0],
      delay: stagger(18),
      duration: 160,
      ease: "out(3)",
      onComplete: () => {
        for (const node of nodes) {
          node.style.opacity = "";
          node.style.transform = "";
        }
      },
    });

    return () => {
      listAnimRef.current?.cancel();
      for (const node of nodes) {
        node.style.opacity = "";
        node.style.transform = "";
      }
    };
  }, [isRendered, isOpen, query, filteredOptions.length]);

  // Integer-positioned gliding highlight pill (ZERO scaleY warp, ZERO scrollIntoView)
  useIsomorphicLayoutEffect(() => {
    const pill = highlightRef.current;
    const list = listRef.current;
    if (!pill || !isRendered || !isOpen) return;

    const targetEl = highlightedIndex >= 0 ? optionRefs.current[highlightedIndex] : null;
    if (!targetEl) {
      pill.style.opacity = "0";
      return;
    }

    const top = Math.round(targetEl.offsetTop);
    const height = Math.round(targetEl.offsetHeight);

    // Container-only scroll clamping (never scrollIntoView)
    if (list && !inlinePreview) {
      const viewTop = list.scrollTop;
      const viewBottom = viewTop + list.clientHeight;
      if (top < viewTop) {
        list.scrollTop = Math.max(0, top - 4);
      } else if (top + height > viewBottom) {
        list.scrollTop = top + height - list.clientHeight + 4;
      }
    }

    pill.style.height = `${height}px`;
    highlightAnimRef.current?.cancel();

    if (!highlightReadyRef.current || prefersReducedMotion()) {
      highlightReadyRef.current = true;
      pill.style.opacity = "1";
      pill.style.transform = `translate3d(0px, ${top}px, 0px)`;
      return;
    }

    highlightAnimRef.current = animate(pill, {
      opacity: 1,
      translateY: top,
      ease: spring({ stiffness: 520, damping: 32, mass: 0.78 }),
    });

    return () => {
      highlightAnimRef.current?.cancel();
    };
  }, [highlightedIndex, isRendered, isOpen, query, filteredOptions.length, inlinePreview]);

  // Draw checkmark with createDrawable when selected option is visible
  useEffect(() => {
    if (!isRendered || !isOpen) return;
    const selIdx = filteredOptions.findIndex((o) => o.value === currentValue);
    if (selIdx < 0) return;

    const pathEl = checkPathRefs.current[selIdx];
    if (!pathEl) return;

    checkAnimRef.current?.cancel();
    if (prefersReducedMotion()) {
      return;
    }

    const drawable = createDrawable(pathEl);
    checkAnimRef.current = animate(drawable, {
      draw: ["0 0", "0 1"],
      duration: 240,
      ease: "out(3)",
    });

    return () => {
      checkAnimRef.current?.cancel();
    };
  }, [currentValue, filteredOptions, isRendered, isOpen]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (isDisabled) return;

    if (!isOpen) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp" || event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        setOpenState(true, false);
      }
      return;
    }

    if (event.key === "Escape") {
      event.preventDefault();
      setOpenState(false, true);
    } else if (event.key === "ArrowDown") {
      event.preventDefault();
      const next = findEnabledIndex(highlightedIndex + 1, 1);
      if (next >= 0) setHighlightedIndex(next);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      const next = findEnabledIndex(highlightedIndex - 1, -1);
      if (next >= 0) setHighlightedIndex(next);
    } else if (event.key === "Enter") {
      const opt = filteredOptions[highlightedIndex];
      if (opt && !opt.disabled) {
        event.preventDefault();
        selectValue(opt.value, true, true);
      }
    }
  };

  const handleQueryChange = (event: ChangeEvent<HTMLInputElement>) => {
    setInternalQuery(event.target.value);
  };

  optionRefs.current = [];
  checkPathRefs.current = [];

  return (
    <div
      ref={setRootNode}
      className={cn("thesa-search-select", className)}
      data-state={isDisabled ? "disabled" : isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-inline-preview={inlinePreview ? "true" : "false"}
      {...rest}
    >
      {name ? (
        <input
          ref={hiddenInputRef}
          type="hidden"
          name={name}
          value={currentValue}
          disabled={isDisabled}
        />
      ) : null}

      {label ? (
        <span id={labelId} className="thesa-search-select__label">
          {label}
        </span>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-labelledby={label ? labelId : undefined}
        disabled={disabled}
        className="thesa-search-select__trigger"
        onClick={() => setOpenState(!isOpen, false)}
        onKeyDown={handleKeyDown}
        tabIndex={inlinePreview ? -1 : undefined}
      >
        {effect ? (
          <span className="thesa-search-select__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <span
          className={cn(
            "thesa-search-select__value",
            !selectedOption && "thesa-search-select__value--placeholder"
          )}
        >
          {selectedOption ? selectedOption.label : placeholder}
        </span>

        {selectedOption?.meta ? (
          <span className="thesa-search-select__trigger-meta">{selectedOption.meta}</span>
        ) : null}

        <svg
          ref={chevronRef}
          className="thesa-search-select__chevron"
          viewBox="0 0 16 16"
          width="15"
          height="15"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4.25 6.25L8 10l3.75-3.75"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isRendered ? (
        <div
          ref={panelRef}
          className={cn(
            "thesa-search-select__panel",
            inlinePreview && "thesa-search-select__panel--inline"
          )}
        >
          <div className="thesa-search-select__search-well">
            <svg
              className="thesa-search-select__search-icon"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="7.25" cy="7.25" r="4.75" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M11 11l2.75 2.75"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <input
              ref={searchInputRef}
              type="text"
              className="thesa-search-select__search-input"
              value={query}
              onChange={handleQueryChange}
              onKeyDown={handleKeyDown}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              readOnly={inlinePreview && searchQuery !== undefined}
              tabIndex={inlinePreview ? -1 : undefined}
            />
          </div>

          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            className="thesa-search-select__list"
          >
            <div ref={highlightRef} className="thesa-search-select__highlight" aria-hidden="true" />

            {filteredOptions.length === 0 ? (
              <div className="thesa-search-select__empty">{emptyText}</div>
            ) : (
              groupedSections.map((section) => (
                <div key={section.group ?? "__root__"} className="thesa-search-select__group">
                  {section.group ? (
                    <div className="thesa-search-select__group-label">{section.group}</div>
                  ) : null}

                  {section.items.map(({ opt, flatIndex }) => {
                    const isSelected = opt.value === currentValue;
                    const isHighlighted = flatIndex === highlightedIndex;
                    return (
                      <div
                        key={opt.value}
                        ref={(node) => {
                          optionRefs.current[flatIndex] = node;
                        }}
                        role="option"
                        aria-selected={isSelected}
                        aria-disabled={opt.disabled || undefined}
                        className="thesa-search-select__option"
                        data-selected={isSelected ? "true" : "false"}
                        data-highlighted={isHighlighted ? "true" : "false"}
                        data-disabled={opt.disabled ? "true" : "false"}
                        onMouseEnter={() => {
                          if (!opt.disabled) setHighlightedIndex(flatIndex);
                        }}
                        onClick={() => {
                          if (!opt.disabled) selectValue(opt.value, true, true);
                        }}
                      >
                        <span className="thesa-search-select__option-text">
                          <span className="thesa-search-select__option-label">{opt.label}</span>
                          {opt.meta ? (
                            <span className="thesa-search-select__option-meta">{opt.meta}</span>
                          ) : null}
                        </span>

                        {isSelected ? (
                          <svg
                            className="thesa-search-select__check"
                            viewBox="0 0 16 16"
                            width="15"
                            height="15"
                            fill="none"
                            aria-hidden="true"
                          >
                            <path
                              ref={(node) => {
                                checkPathRefs.current[flatIndex] = node;
                              }}
                              d="M3.5 8.4L6.6 11.4L12.6 4.8"
                              stroke="currentColor"
                              strokeWidth="1.65"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default SearchSelect;
