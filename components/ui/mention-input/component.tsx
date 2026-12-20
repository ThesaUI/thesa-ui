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
  type FocusEvent,
  type InputHTMLAttributes,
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

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "?").slice(0, 2).toUpperCase();
  return `${(parts[0] ?? "")[0] ?? ""}${(parts[parts.length - 1] ?? "")[0] ?? ""}`.toUpperCase();
}

interface ActiveMentionSpan {
  start: number;
  end: number;
  query: string;
}

function findActiveMention(text: string, caret: number): ActiveMentionSpan | null {
  const safeCaret = Math.min(text.length, Math.max(0, caret));
  const before = text.slice(0, safeCaret);
  const match = /(?:^|\s)@([a-zA-Z0-9._-]*)$/.exec(before);
  if (!match) return null;
  const query = match[1] ?? "";
  const atIndex = safeCaret - query.length - 1;
  if (atIndex < 0 || text[atIndex] !== "@") return null;
  return {
    start: atIndex,
    end: safeCaret,
    query,
  };
}

export interface MentionSuggestion {
  id: string;
  handle: string;
  name: string;
  role?: string;
}

export interface MentionInputProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "defaultValue" | "onChange" | "size"> {
  ref?: Ref<HTMLInputElement>;
  suggestions: ReadonlyArray<MentionSuggestion>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  label?: string;
  placeholder?: string;
  /** Opens the floating suggestion popover without requiring DOM focus (ideal for previews). */
  previewOpen?: boolean;
  effect?: ReactNode;
}

export function MentionInput({
  ref,
  suggestions,
  value,
  defaultValue = "",
  onValueChange,
  label,
  placeholder = "Type @ to mention a teammate…",
  previewOpen = false,
  name,
  disabled = false,
  effect,
  className,
  id,
  onFocus,
  onBlur,
  onKeyDown,
  ...rest
}: MentionInputProps) {
  const generatedId = useId();
  const inputId = id ?? `thesa-mi-${generatedId}`;
  const listboxId = `${inputId}-listbox`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const [caretPos, setCaretPos] = useState<number>(defaultValue.length);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [dismissedAt, setDismissedAt] = useState<number | null>(null);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(0);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);

  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const currentValue = isControlled ? value : internalValue;

  const effectiveCaret = isFocused ? Math.min(caretPos, currentValue.length) : currentValue.length;
  const activeSpan = useMemo(
    () => findActiveMention(currentValue, effectiveCaret),
    [currentValue, effectiveCaret]
  );

  const filteredSuggestions = useMemo(() => {
    const q = (activeSpan?.query ?? "").trim().toLowerCase();
    if (!q) return suggestions;
    return suggestions.filter(
      (item) =>
        item.handle.toLowerCase().includes(q) ||
        item.name.toLowerCase().includes(q) ||
        (item.role ? item.role.toLowerCase().includes(q) : false)
    );
  }, [activeSpan?.query, suggestions]);

  const isOpenByTyping =
    !isDisabled &&
    isFocused &&
    activeSpan !== null &&
    dismissedAt !== activeSpan.start &&
    filteredSuggestions.length > 0;

  const isOpen =
    !isDisabled && (isOpenByTyping || (previewOpen && filteredSuggestions.length > 0));

  const [isRendered, setIsRendered] = useState<boolean>(isOpen);

  // Selected mentions present in current text
  const selectedMentions = useMemo(() => {
    const byHandle = new Map<string, MentionSuggestion>();
    for (const s of suggestions) {
      byHandle.set(s.handle.toLowerCase(), s);
    }
    const found: MentionSuggestion[] = [];
    const seen = new Set<string>();
    const re = /(?:^|\s)@([a-zA-Z0-9._-]+)/g;
    let m: RegExpExecArray | null = re.exec(currentValue);
    while (m !== null) {
      const key = (m[1] ?? "").toLowerCase();
      const hit = byHandle.get(key);
      if (hit && !seen.has(hit.id)) {
        seen.add(hit.id);
        found.push(hit);
      }
      m = re.exec(currentValue);
    }
    return found;
  }, [currentValue, suggestions]);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const chipRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const chipSheenRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const seenChipIdsRef = useRef<Set<string>>(new Set(selectedMentions.map((m) => m.id)));

  const panelAnimRef = useRef<JSAnimation | null>(null);
  const highlightAnimRef = useRef<JSAnimation | null>(null);
  const chipAnimsRef = useRef<JSAnimation[]>([]);
  const closeTimerRef = useRef<number | null>(null);
  const highlightInitRef = useRef<boolean>(false);
  const highlightYRef = useRef<number>(0);

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Keep highlighted index within filtered bounds
  const safeHighlightIndex =
    filteredSuggestions.length === 0
      ? -1
      : Math.min(Math.max(0, highlightedIndex), filteredSuggestions.length - 1);

  useEffect(() => {
    setHighlightedIndex(0);
  }, [activeSpan?.query, filteredSuggestions.length]);

  // Mount / unmount floating popover with crisp translateY + fade reveal
  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    if (isOpen) {
      setIsRendered(true);
      return;
    }

    if (!isRendered) return;

    if (prefersReducedMotion()) {
      setIsRendered(false);
      highlightInitRef.current = false;
      return;
    }

    const panel = panelRef.current;
    if (panel) {
      panelAnimRef.current?.cancel();
      panelAnimRef.current = animate(panel, {
        opacity: [1, 0],
        translateY: [0, -6],
        duration: 130,
        ease: "out(2)",
      });
    }

    closeTimerRef.current = window.setTimeout(() => {
      setIsRendered(false);
      highlightInitRef.current = false;
    }, 135);
  }, [isOpen, isRendered]);

  useIsomorphicLayoutEffect(() => {
    if (!isOpen || !isRendered) return;
    const panel = panelRef.current;
    if (!panel) return;

    panelAnimRef.current?.cancel();
    if (prefersReducedMotion()) {
      panel.style.opacity = "1";
      panel.style.transform = "";
      return;
    }

    panelAnimRef.current = animate(panel, {
      opacity: [0, 1],
      translateY: [-8, 0],
      duration: 210,
      ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
      onComplete: () => {
        panel.style.transform = "";
        panel.style.opacity = "";
      },
    });
  }, [isOpen, isRendered]);

  // Gliding rounded pill highlight (exact integer translateY + offsetHeight, container-only scrollTop)
  const syncHighlight = useCallback(
    (shouldAnimate: boolean) => {
      const pill = highlightRef.current;
      const list = listRef.current;
      if (!pill || !list) return;

      const optEl = safeHighlightIndex >= 0 ? optionRefs.current[safeHighlightIndex] : null;
      if (!optEl) {
        pill.style.opacity = "0";
        return;
      }

      // Container-only scrollTop clamping (never calls scrollIntoView)
      const optTop = optEl.offsetTop;
      const optBottom = optTop + optEl.offsetHeight;
      const viewTop = list.scrollTop;
      const viewBottom = viewTop + list.clientHeight;
      if (optTop < viewTop + 4) {
        list.scrollTop = Math.max(0, optTop - 4);
      } else if (optBottom > viewBottom - 4) {
        list.scrollTop = optBottom - list.clientHeight + 4;
      }

      const targetY = Math.round(optEl.offsetTop);
      const targetH = Math.round(optEl.offsetHeight);

      highlightAnimRef.current?.cancel();
      highlightAnimRef.current = null;
      pill.style.height = `${targetH}px`;

      if (!shouldAnimate || !highlightInitRef.current || prefersReducedMotion()) {
        highlightYRef.current = targetY;
        pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
        pill.style.opacity = "1";
        highlightInitRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      const state = { y: highlightYRef.current };
      highlightAnimRef.current = animate(state, {
        y: targetY,
        ease: spring({ stiffness: 480, damping: 28, mass: 0.82 }),
        onUpdate: () => {
          highlightYRef.current = state.y;
          pill.style.transform = `translate3d(0, ${Math.round(state.y)}px, 0)`;
        },
        onComplete: () => {
          highlightYRef.current = targetY;
          pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
        },
      });
    },
    [safeHighlightIndex]
  );

  useIsomorphicLayoutEffect(() => {
    if (!isRendered || !isOpen) return;
    syncHighlight(true);
  }, [isOpen, isRendered, syncHighlight, filteredSuggestions.length]);

  // Spring-popping newly added sculpted mention chips + shimmer sheen
  useIsomorphicLayoutEffect(() => {
    const currentIds = new Set(selectedMentions.map((m) => m.id));
    const newlyAdded = selectedMentions.filter((m) => !seenChipIdsRef.current.has(m.id));
    seenChipIdsRef.current = currentIds;

    if (newlyAdded.length === 0 || prefersReducedMotion()) return;

    for (const item of newlyAdded) {
      const chipEl = chipRefs.current.get(item.id);
      if (chipEl) {
        chipAnimsRef.current.push(
          animate(chipEl, {
            scale: [0.84, 1.05, 1],
            translateY: [6, 0],
            opacity: [0, 1],
            ease: spring({ stiffness: 500, damping: 22, mass: 0.8 }),
            onComplete: () => {
              chipEl.style.transform = "";
              chipEl.style.opacity = "";
            },
          })
        );
      }

      const sheenEl = chipSheenRefs.current.get(item.id);
      if (sheenEl) {
        chipAnimsRef.current.push(
          animate(sheenEl, {
            translateX: ["-130%", "220%"],
            duration: 620,
            delay: 70,
            ease: "out(2)",
          })
        );
      }
    }
  }, [selectedMentions]);

  // Sync <fieldset disabled> and native <form> reset
  useEffect(() => {
    const input = inputElRef.current;
    if (!input) return;

    const syncDisabled = () => {
      setFieldsetDisabled(input.matches(":disabled"));
    };
    syncDisabled();

    const fieldset = input.closest("fieldset");
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const form = input.form;
    const handleReset = () => {
      if (!isControlled) {
        setInternalValue(defaultValue);
      }
      setDismissedAt(null);
      onValueChange?.(defaultValue);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, isControlled, onValueChange]);

  useEffect(() => {
    return () => {
      panelAnimRef.current?.cancel();
      highlightAnimRef.current?.cancel();
      for (const a of chipAnimsRef.current) a.cancel();
      chipAnimsRef.current = [];
      if (closeTimerRef.current !== null) window.clearTimeout(closeTimerRef.current);
    };
  }, []);

  const commitText = useCallback(
    (nextText: string, nextCaret?: number) => {
      if (!isControlled) {
        setInternalValue(nextText);
      }
      onValueChange?.(nextText);
      if (nextCaret !== undefined) {
        setCaretPos(nextCaret);
      }
    },
    [isControlled, onValueChange]
  );

  const insertSuggestion = useCallback(
    (item: MentionSuggestion) => {
      if (isDisabled) return;
      const span = activeSpan;
      let nextText: string;
      let nextCaret: number;

      if (span) {
        const before = currentValue.slice(0, span.start);
        const after = currentValue.slice(span.end);
        const insertion = `@${item.handle} `;
        const trimmedAfter = after.startsWith(" ") ? after.slice(1) : after;
        nextText = `${before}${insertion}${trimmedAfter}`;
        nextCaret = before.length + insertion.length;
      } else {
        const needsSpace = currentValue.length > 0 && !currentValue.endsWith(" ");
        const insertion = `${needsSpace ? " " : ""}@${item.handle} `;
        nextText = `${currentValue}${insertion}`;
        nextCaret = nextText.length;
      }

      setDismissedAt(null);
      commitText(nextText, nextCaret);

      if (!previewOpen) {
        window.requestAnimationFrame(() => {
          const input = inputElRef.current;
          if (input) {
            input.focus();
            input.setSelectionRange(nextCaret, nextCaret);
          }
        });
      }
    },
    [activeSpan, commitText, currentValue, isDisabled, previewOpen]
  );

  const removeMention = useCallback(
    (handle: string) => {
      if (isDisabled) return;
      const escaped = handle.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const re = new RegExp(`(^|\\s)@${escaped}(?=\\s|$)`, "gi");
      const nextText = currentValue
        .replace(re, "$1")
        .replace(/\s{2,}/g, " ")
        .trimStart();
      commitText(nextText, nextText.length);
    },
    [commitText, currentValue, isDisabled]
  );

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const nextVal = event.target.value;
    const nextPos = event.target.selectionStart ?? nextVal.length;
    setDismissedAt(null);
    commitText(nextVal, nextPos);
  };

  const handleSelectionSync = () => {
    const input = inputElRef.current;
    if (input) {
      setCaretPos(input.selectionStart ?? currentValue.length);
    }
  };

  const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isOpen && filteredSuggestions.length > 0) {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setHighlightedIndex((prev) => (prev + 1) % filteredSuggestions.length);
        return;
      }
      if (event.key === "ArrowUp") {
        event.preventDefault();
        setHighlightedIndex(
          (prev) => (prev - 1 + filteredSuggestions.length) % filteredSuggestions.length
        );
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        const picked = filteredSuggestions[safeHighlightIndex];
        if (picked) {
          event.preventDefault();
          insertSuggestion(picked);
          return;
        }
      }
      if (event.key === "Escape") {
        event.preventDefault();
        if (activeSpan) {
          setDismissedAt(activeSpan.start);
        }
        return;
      }
    }
    onKeyDown?.(event);
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    setCaretPos(event.currentTarget.selectionStart ?? currentValue.length);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const activeDescendantId =
    isOpen && safeHighlightIndex >= 0 ? `${listboxId}-opt-${safeHighlightIndex}` : undefined;

  return (
    <div
      className={cn("thesa-mention-input", className)}
      data-state={isDisabled ? "disabled" : isFocused || previewOpen ? "focused" : "idle"}
      data-open={isOpen ? "true" : "false"}
      data-disabled={isDisabled ? "true" : undefined}
    >
      {effect ? (
        <span className="thesa-mention-input__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      {label ? (
        <label htmlFor={inputId} className="thesa-mention-input__label">
          {label}
        </label>
      ) : null}

      <div className="thesa-mention-input__anchor">
        <div className="thesa-mention-input__well">
          <span className="thesa-mention-input__at" aria-hidden="true">
            @
          </span>
          <input
            {...rest}
            ref={setInputRef}
            id={inputId}
            type="text"
            name={name}
            value={currentValue}
            placeholder={placeholder}
            disabled={disabled}
            autoComplete="off"
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={isOpen}
            aria-controls={isRendered ? listboxId : undefined}
            aria-activedescendant={activeDescendantId}
            className="thesa-mention-input__field"
            onChange={handleInputChange}
            onClick={handleSelectionSync}
            onKeyUp={handleSelectionSync}
            onKeyDown={handleInputKeyDown}
            onFocus={handleFocus}
            onBlur={handleBlur}
          />
        </div>

        {isRendered ? (
          <div
            ref={panelRef}
            className="thesa-mention-input__popover"
            data-open={isOpen ? "true" : "false"}
          >
            <div
              ref={listRef}
              id={listboxId}
              role="listbox"
              aria-label="Mention suggestions"
              className="thesa-mention-input__list"
            >
              <div ref={highlightRef} className="thesa-mention-input__highlight" aria-hidden="true" />

              {filteredSuggestions.map((item, idx) => {
                const isActive = idx === safeHighlightIndex;
                return (
                  <button
                    key={item.id}
                    id={`${listboxId}-opt-${idx}`}
                    ref={(node) => {
                      optionRefs.current[idx] = node;
                    }}
                    type="button"
                    role="option"
                    aria-selected={isActive}
                    tabIndex={-1}
                    className="thesa-mention-input__option"
                    data-active={isActive ? "true" : "false"}
                    onPointerEnter={() => setHighlightedIndex(idx)}
                    onMouseDown={(e) => {
                      e.preventDefault();
                    }}
                    onClick={() => insertSuggestion(item)}
                  >
                    <span className="thesa-mention-input__avatar" aria-hidden="true">
                      {getInitials(item.name)}
                    </span>
                    <span className="thesa-mention-input__meta">
                      <span className="thesa-mention-input__name">{item.name}</span>
                      <span className="thesa-mention-input__handle">@{item.handle}</span>
                    </span>
                    {item.role ? (
                      <span className="thesa-mention-input__role">{item.role}</span>
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {selectedMentions.length > 0 ? (
        <div className="thesa-mention-input__chips" aria-label="Mentioned people">
          {selectedMentions.map((item) => (
            <span
              key={item.id}
              ref={(node) => {
                if (node) chipRefs.current.set(item.id, node);
                else chipRefs.current.delete(item.id);
              }}
              className="thesa-mention-input__chip"
            >
              <span
                ref={(node) => {
                  if (node) chipSheenRefs.current.set(item.id, node);
                  else chipSheenRefs.current.delete(item.id);
                }}
                className="thesa-mention-input__chip-sheen"
                aria-hidden="true"
              />
              <span className="thesa-mention-input__chip-avatar" aria-hidden="true">
                {getInitials(item.name)}
              </span>
              <span className="thesa-mention-input__chip-handle">@{item.handle}</span>
              <button
                type="button"
                disabled={isDisabled}
                aria-label={`Remove @${item.handle}`}
                className="thesa-mention-input__chip-remove"
                onClick={() => removeMention(item.handle)}
              >
                <svg
                  viewBox="0 0 12 12"
                  width="12"
                  height="12"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3.25 3.25L8.75 8.75M8.75 3.25L3.25 8.75"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default MentionInput;
