"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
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

export interface TagFieldProps {
  id?: string;
  tags?: ReadonlyArray<string>;
  defaultTags?: ReadonlyArray<string>;
  onTagsChange?: (tags: string[]) => void;
  placeholder?: string;
  label?: ReactNode;
  hint?: ReactNode;
  maxTags?: number;
  allowDuplicates?: boolean;
  /** Visually elevates the well as focused without stealing DOM focus. */
  elevated?: boolean;
  name?: string;
  disabled?: boolean;
  readOnly?: boolean;
  className?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function TagField({
  id: idProp,
  tags,
  defaultTags = [],
  onTagsChange,
  placeholder = "Add a tag...",
  label,
  hint,
  maxTags,
  allowDuplicates = false,
  elevated = false,
  name,
  disabled = false,
  readOnly = false,
  className,
  effect,
  ref,
}: TagFieldProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-tag-${autoId}`;
  const hintId = `${inputId}-hint`;

  const isControlled = tags !== undefined;
  const [internalTags, setInternalTags] = useState<string[]>(() => [...defaultTags]);
  const [draft, setDraft] = useState("");
  const [isFocused, setIsFocused] = useState(false);
  const [armedIndex, setArmedIndex] = useState<number | null>(null);
  const [duplicateIndex, setDuplicateIndex] = useState<number | null>(null);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);
  const controlRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const chipRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const sheenRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  const wellAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const nudgeAnimRef = useRef<JSAnimation | null>(null);
  const chipAnimsRef = useRef<JSAnimation[]>([]);
  const removingKeysRef = useRef<Set<string>>(new Set());
  const dupTimerRef = useRef<number | null>(null);
  const hasMountedFocusRef = useRef(false);
  const prevTagsRef = useRef<string[]>([...(isControlled ? tags : defaultTags)]);

  const currentTags = isControlled ? [...tags] : internalTags;
  const isDisabled = disabled || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;
  const isAtMax = typeof maxTags === "number" && currentTags.length >= maxTags;

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  const commitTags = useCallback(
    (next: string[]) => {
      if (!isControlled) {
        setInternalTags(next);
      }
      onTagsChange?.(next);
    },
    [isControlled, onTagsChange]
  );

  // Sync native <fieldset disabled> and <form> reset
  useEffect(() => {
    const input = inputElRef.current;
    const form = hiddenInputRef.current?.form ?? input?.form ?? null;

    const syncDisabled = () => {
      if (input) {
        setFieldsetDisabled(input.matches(":disabled") && !disabled);
      }
    };
    syncDisabled();

    const fieldset = input?.closest("fieldset") ?? null;
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const handleReset = () => {
      const next = [...defaultTags];
      setDraft("");
      setArmedIndex(null);
      if (!isControlled) {
        setInternalTags(next);
      }
      onTagsChange?.(next);
    };

    form?.addEventListener("reset", handleReset);
    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultTags, disabled, isControlled, onTagsChange]);

  // Luminous focus ring + well elevation
  useEffect(() => {
    const controlEl = controlRef.current;
    const ringEl = ringRef.current;

    wellAnimRef.current?.cancel();
    ringAnimRef.current?.cancel();

    const ringOpacity = isActiveFocus ? 1 : 0;
    const ringScale = isActiveFocus ? 1 : 0.985;
    const wellY = isActiveFocus ? -1 : 0;

    if (!hasMountedFocusRef.current || prefersReducedMotion()) {
      hasMountedFocusRef.current = true;
      if (controlEl) {
        controlEl.style.transform = wellY === 0 ? "" : `translate3d(0px, ${wellY}px, 0px)`;
      }
      if (ringEl) {
        ringEl.style.opacity = String(ringOpacity);
        ringEl.style.transform = `scale(${ringScale})`;
      }
      return;
    }

    if (controlEl) {
      wellAnimRef.current = animate(controlEl, {
        translateY: wellY,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        onComplete: () => {
          if (wellY === 0) {
            controlEl.style.transform = "";
          }
        },
      });
    }

    if (ringEl) {
      ringAnimRef.current = isActiveFocus
        ? animate(ringEl, {
            opacity: ringOpacity,
            scale: ringScale,
            ease: spring({ stiffness: 420, damping: 26, mass: 0.85 }),
          })
        : animate(ringEl, {
            opacity: ringOpacity,
            scale: ringScale,
            duration: 150,
            ease: "out(3)",
          });
    }

    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
    };
  }, [isActiveFocus]);

  // Spring-pop + diagonal shimmer sheen for newly inserted tags
  useEffect(() => {
    const prev = prevTagsRef.current;
    prevTagsRef.current = [...currentTags];

    if (prefersReducedMotion()) return;
    if (currentTags.length <= prev.length) return;

    const addedIndices: number[] = [];
    for (let i = 0; i < currentTags.length; i += 1) {
      if (i >= prev.length || currentTags[i] !== prev[i]) {
        addedIndices.push(i);
      }
    }

    for (const idx of addedIndices) {
      const labelText = currentTags[idx];
      if (labelText === undefined) continue;
      const chipKey = `${idx}:${labelText}`;
      const chipEl = chipRefs.current.get(chipKey);
      const sheenEl = sheenRefs.current.get(chipKey);

      if (chipEl) {
        chipAnimsRef.current.push(
          animate(chipEl, {
            scale: [0.78, 1],
            opacity: [0, 1],
            ease: spring({ stiffness: 520, damping: 22, mass: 0.78 }),
            onComplete: () => {
              chipEl.style.transform = "";
            },
          })
        );
      }

      if (sheenEl) {
        chipAnimsRef.current.push(
          animate(sheenEl, {
            translateX: ["-130%", "230%"],
            opacity: [0, 0.95, 0],
            duration: 500,
            delay: 45,
            ease: "out(2)",
          })
        );
      }
    }
  }, [currentTags]);

  useEffect(() => {
    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      nudgeAnimRef.current?.cancel();
      for (const anim of chipAnimsRef.current) anim.cancel();
      if (dupTimerRef.current !== null) window.clearTimeout(dupTimerRef.current);
    };
  }, []);

  const triggerRubberNudge = useCallback(
    (dupIdx: number | null = null) => {
      if (dupIdx !== null) {
        setDuplicateIndex(dupIdx);
        if (dupTimerRef.current !== null) window.clearTimeout(dupTimerRef.current);
        dupTimerRef.current = window.setTimeout(() => {
          setDuplicateIndex(null);
          dupTimerRef.current = null;
        }, 560);
      }

      if (prefersReducedMotion()) return;
      const controlEl = controlRef.current;
      if (!controlEl) return;

      nudgeAnimRef.current?.cancel();
      nudgeAnimRef.current = animate(controlEl, {
        translateX: [0, -5, 5, -3, 2.5, 0],
        duration: 320,
        ease: "out(2)",
        onComplete: () => {
          controlEl.style.transform = isActiveFocus ? "translate3d(0px, -1px, 0px)" : "";
        },
      });
    },
    [isActiveFocus]
  );

  const removeTagAt = useCallback(
    (index: number) => {
      if (isDisabled || readOnly) return;
      const targetTag = currentTags[index];
      if (targetTag === undefined) return;
      const chipKey = `${index}:${targetTag}`;
      if (removingKeysRef.current.has(chipKey)) return;

      const chipEl = chipRefs.current.get(chipKey);
      const finalize = () => {
        removingKeysRef.current.delete(chipKey);
        setArmedIndex(null);
        const next = currentTags.filter((_, idx) => idx !== index);
        commitTags(next);
      };

      if (!chipEl || prefersReducedMotion()) {
        finalize();
        return;
      }

      removingKeysRef.current.add(chipKey);
      chipAnimsRef.current.push(
        animate(chipEl, {
          scale: [1, 0.72],
          opacity: [1, 0],
          duration: 145,
          ease: "in(2)",
          onComplete: finalize,
        })
      );
    },
    [commitTags, currentTags, isDisabled, readOnly]
  );

  const tryAddTag = useCallback(
    (raw: string) => {
      if (isDisabled || readOnly) return false;
      const cleaned = raw.trim();
      if (!cleaned) return false;

      if (typeof maxTags === "number" && currentTags.length >= maxTags) {
        triggerRubberNudge(null);
        return false;
      }

      if (!allowDuplicates) {
        const existingIdx = currentTags.findIndex(
          (item) => item.toLowerCase() === cleaned.toLowerCase()
        );
        if (existingIdx !== -1) {
          triggerRubberNudge(existingIdx);
          return false;
        }
      }

      setArmedIndex(null);
      commitTags([...currentTags, cleaned]);
      return true;
    },
    [allowDuplicates, commitTags, currentTags, isDisabled, maxTags, readOnly, triggerRubberNudge]
  );

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const val = event.target.value;
    setArmedIndex(null);

    if (val.includes(",")) {
      const parts = val.split(",");
      const trailing = parts.pop() ?? "";
      for (const part of parts) {
        if (part.trim()) {
          tryAddTag(part);
        }
      }
      setDraft(trailing);
      return;
    }

    setDraft(val);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isDisabled || readOnly) return;

    if (event.key === "Enter" || event.key === ",") {
      event.preventDefault();
      if (draft.trim()) {
        if (tryAddTag(draft)) {
          setDraft("");
        }
      }
      return;
    }

    if (event.key === "Backspace" && draft.length === 0 && currentTags.length > 0) {
      event.preventDefault();
      const lastIndex = currentTags.length - 1;
      if (armedIndex === lastIndex) {
        removeTagAt(lastIndex);
      } else {
        setArmedIndex(lastIndex);
      }
      return;
    }

    if (event.key === "Escape" && armedIndex !== null) {
      setArmedIndex(null);
    }
  };

  const handleFocus = (_event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
  };

  const handleBlur = (_event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    setArmedIndex(null);
  };

  const handleWellClick = (event: MouseEvent<HTMLDivElement>) => {
    if (isDisabled || readOnly) return;
    if ((event.target as HTMLElement).closest("button")) return;
    inputElRef.current?.focus();
  };

  const state = isActiveFocus ? "focused" : currentTags.length > 0 ? "filled" : "idle";

  return (
    <div
      className={cn("thesa-tag-field", className)}
      data-state={state}
      data-focused={isActiveFocus ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-at-max={isAtMax ? "true" : "false"}
    >
      {label || typeof maxTags === "number" ? (
        <div className="thesa-tag-field__header">
          {label ? (
            <label htmlFor={inputId} className="thesa-tag-field__label">
              {label}
            </label>
          ) : (
            <span />
          )}
          {typeof maxTags === "number" ? (
            <span className="thesa-tag-field__counter" aria-live="polite">
              {currentTags.length}/{maxTags}
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        ref={controlRef}
        className="thesa-tag-field__control"
        onClick={handleWellClick}
      >
        <span ref={ringRef} className="thesa-tag-field__ring" aria-hidden="true" />
        {effect ? (
          <div className="thesa-tag-field__effect" aria-hidden="true">
            {effect}
          </div>
        ) : null}

        <input
          ref={hiddenInputRef}
          type="hidden"
          name={name}
          value={currentTags.join(",")}
          disabled={isDisabled}
        />

        <div className="thesa-tag-field__tokens" role="list" aria-label="Selected tags">
          {currentTags.map((tag, index) => {
            const chipKey = `${index}:${tag}`;
            const isArmed = armedIndex === index;
            const isDup = duplicateIndex === index;

            return (
              <span
                key={chipKey}
                role="listitem"
                ref={(el) => {
                  if (el) {
                    chipRefs.current.set(chipKey, el);
                  } else {
                    chipRefs.current.delete(chipKey);
                  }
                }}
                className="thesa-tag-field__chip"
                data-armed={isArmed ? "true" : "false"}
                data-duplicate={isDup ? "true" : "false"}
              >
                <span className="thesa-tag-field__chip-sheen-clip" aria-hidden="true">
                  <span
                    ref={(el) => {
                      if (el) {
                        sheenRefs.current.set(chipKey, el);
                      } else {
                        sheenRefs.current.delete(chipKey);
                      }
                    }}
                    className="thesa-tag-field__chip-sheen"
                  />
                </span>
                <span className="thesa-tag-field__chip-text">{tag}</span>
                {!isDisabled && !readOnly ? (
                  <button
                    type="button"
                    className="thesa-tag-field__chip-remove"
                    aria-label={`Remove ${tag}`}
                    tabIndex={-1}
                    onClick={() => removeTagAt(index)}
                    onMouseDown={(event) => event.preventDefault()}
                  >
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
                      <path
                        d="M2.5 2.5L7.5 7.5M7.5 2.5L2.5 7.5"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ) : null}
              </span>
            );
          })}

          <input
            ref={setInputRef}
            id={inputId}
            type="text"
            className="thesa-tag-field__input"
            value={draft}
            placeholder={currentTags.length === 0 ? placeholder : isAtMax ? "Limit reached" : "Add..."}
            disabled={isDisabled}
            readOnly={readOnly}
            aria-describedby={hint ? hintId : undefined}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            onBlur={handleBlur}
          />
        </div>
      </div>

      {hint ? (
        <p id={hintId} className="thesa-tag-field__hint">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export default TagField;
