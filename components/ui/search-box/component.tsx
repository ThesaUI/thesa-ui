"use client";

import {
  useCallback,
  useEffect,
  useId,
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

export type SearchBoxSize = "sm" | "md" | "lg";

export interface SearchBoxProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "size" | "type"> {
  onValueChange?: (value: string) => void;
  onSubmitSearch?: (value: string) => void;
  shortcut?: string;
  loading?: boolean;
  resultCount?: number;
  clearable?: boolean;
  size?: SearchBoxSize;
  /** Visually elevates the capsule as focused without moving DOM focus (ideal for previews). */
  elevated?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function SearchBox({
  id: idProp,
  value,
  defaultValue,
  placeholder = "Search workspace...",
  shortcut = "⌘K",
  loading = false,
  resultCount,
  clearable = true,
  size = "md",
  elevated = false,
  disabled,
  readOnly,
  className,
  effect,
  onChange,
  onFocus,
  onBlur,
  onKeyDown,
  onValueChange,
  onSubmitSearch,
  ref,
  ...rest
}: SearchBoxProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-sb-${autoId}`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() =>
    defaultValue !== undefined ? String(defaultValue) : ""
  );
  const [isFocused, setIsFocused] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);
  const [isVisible, setIsVisible] = useState(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const inputElRef = useRef<HTMLInputElement | null>(null);
  const capsuleRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLSpanElement | null>(null);
  const lensRef = useRef<SVGSVGElement | null>(null);
  const shimmerRef = useRef<HTMLSpanElement | null>(null);
  const countRef = useRef<HTMLSpanElement | null>(null);
  const clearBtnRef = useRef<HTMLButtonElement | null>(null);

  const wellAnimRef = useRef<JSAnimation | null>(null);
  const ringAnimRef = useRef<JSAnimation | null>(null);
  const lensAnimRef = useRef<JSAnimation | null>(null);
  const shimmerAnimRef = useRef<JSAnimation | null>(null);
  const countAnimRef = useRef<JSAnimation | null>(null);
  const clearAnimRef = useRef<JSAnimation | null>(null);

  const hasMountedFocusRef = useRef(false);
  const prevShowClearRef = useRef(false);
  const prevCountRef = useRef<number | undefined>(resultCount);

  const currentValue = isControlled ? String(value) : internalValue;
  const hasValue = currentValue.length > 0;
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isActiveFocus = (isFocused || elevated) && !isDisabled;
  const showClear = clearable && hasValue && !isDisabled && !readOnly;
  const showCount = typeof resultCount === "number" && Number.isFinite(resultCount);
  const showShortcut = Boolean(shortcut) && !showClear && !loading;

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync native <fieldset disabled> and <form> reset events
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
        const next = defaultValue !== undefined ? String(defaultValue) : "";
        setInternalValue(next);
        onValueChange?.(next);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, isControlled, onValueChange]);

  // Observe viewport visibility to pause loading shimmer offscreen
  useEffect(() => {
    const node = rootRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setIsVisible(entry.isIntersecting);
        }
      },
      { threshold: 0.05 }
    );
    io.observe(node);

    return () => io.disconnect();
  }, []);

  // Luminous focus ring + capsule lift + search lens micro-rotation
  useEffect(() => {
    const capsuleEl = capsuleRef.current;
    const ringEl = ringRef.current;
    const lensEl = lensRef.current;

    wellAnimRef.current?.cancel();
    ringAnimRef.current?.cancel();
    lensAnimRef.current?.cancel();

    const ringOpacity = isActiveFocus ? 1 : 0;
    const ringScale = isActiveFocus ? 1 : 0.985;
    const wellY = isActiveFocus ? -1 : 0;
    const lensRot = isActiveFocus ? -11 : 0;
    const lensScale = isActiveFocus ? 1.07 : 1;

    if (!hasMountedFocusRef.current || prefersReducedMotion()) {
      hasMountedFocusRef.current = true;
      if (capsuleEl) {
        capsuleEl.style.transform = wellY === 0 ? "" : `translate3d(0px, ${wellY}px, 0px)`;
      }
      if (ringEl) {
        ringEl.style.opacity = String(ringOpacity);
        ringEl.style.transform = `scale(${ringScale})`;
      }
      if (lensEl) {
        lensEl.style.transform =
          lensRot === 0 && lensScale === 1 ? "" : `rotate(${lensRot}deg) scale(${lensScale})`;
      }
      return;
    }

    if (capsuleEl) {
      wellAnimRef.current = animate(capsuleEl, {
        translateY: wellY,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        onComplete: () => {
          if (wellY === 0) {
            capsuleEl.style.transform = "";
          }
        },
      });
    }

    if (ringEl) {
      ringAnimRef.current = isActiveFocus
        ? animate(ringEl, {
            opacity: ringOpacity,
            scale: ringScale,
            ease: spring({ stiffness: 430, damping: 26, mass: 0.85 }),
          })
        : animate(ringEl, {
            opacity: ringOpacity,
            scale: ringScale,
            duration: 150,
            ease: "out(3)",
          });
    }

    if (lensEl) {
      lensAnimRef.current = animate(lensEl, {
        rotate: lensRot,
        scale: lensScale,
        ease: spring({ stiffness: 500, damping: 22, mass: 0.78 }),
        onComplete: () => {
          if (!isActiveFocus) {
            lensEl.style.transform = "";
          }
        },
      });
    }

    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      lensAnimRef.current?.cancel();
    };
  }, [isActiveFocus]);

  // Horizontal luminous loading shimmer sweep (pauses on hidden/offscreen/reduced-motion)
  useEffect(() => {
    const shimmerEl = shimmerRef.current;
    shimmerAnimRef.current?.cancel();
    shimmerAnimRef.current = null;

    if (!shimmerEl) return;

    const resetShimmer = () => {
      shimmerEl.style.opacity = "0";
      shimmerEl.style.transform = "";
    };

    if (!loading || !isVisible || prefersReducedMotion()) {
      shimmerEl.style.opacity = loading ? "0.28" : "0";
      shimmerEl.style.transform = "";
      return;
    }

    const startSweep = () => {
      shimmerAnimRef.current?.cancel();
      if (document.hidden) {
        resetShimmer();
        return;
      }
      shimmerEl.style.opacity = "1";
      shimmerAnimRef.current = animate(shimmerEl, {
        translateX: ["-115%", "215%"],
        duration: 1280,
        ease: "inOut(2)",
        loop: true,
      });
    };

    const handleVisibility = () => {
      if (document.hidden) {
        shimmerAnimRef.current?.cancel();
        shimmerAnimRef.current = null;
        resetShimmer();
      } else {
        startSweep();
      }
    };

    startSweep();
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      shimmerAnimRef.current?.cancel();
      shimmerAnimRef.current = null;
      document.removeEventListener("visibilitychange", handleVisibility);
      resetShimmer();
    };
  }, [loading, isVisible]);

  // Spring-pop clear pill
  useEffect(() => {
    const clearBtn = clearBtnRef.current;
    const wasShowing = prevShowClearRef.current;
    prevShowClearRef.current = showClear;

    if (!clearBtn) return;
    clearAnimRef.current?.cancel();

    if (!showClear) {
      clearBtn.style.opacity = "0";
      clearBtn.style.transform = "scale(0.7)";
      return;
    }

    if (prefersReducedMotion()) {
      clearBtn.style.opacity = "1";
      clearBtn.style.transform = "";
      return;
    }

    if (!wasShowing) {
      clearAnimRef.current = animate(clearBtn, {
        opacity: [0, 1],
        scale: [0.68, 1],
        rotate: [-24, 0],
        ease: spring({ stiffness: 540, damping: 22, mass: 0.72 }),
        onComplete: () => {
          clearBtn.style.transform = "";
        },
      });
    } else {
      clearBtn.style.opacity = "1";
      clearBtn.style.transform = "";
    }

    return () => {
      clearAnimRef.current?.cancel();
    };
  }, [showClear]);

  // Result count badge spring pop on value change
  useEffect(() => {
    const countEl = countRef.current;
    const prevCount = prevCountRef.current;
    prevCountRef.current = resultCount;

    if (!countEl || !showCount) return;
    countAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      countEl.style.opacity = "1";
      countEl.style.transform = "";
      return;
    }

    const fromScale = prevCount === undefined ? 0.78 : 0.9;
    countAnimRef.current = animate(countEl, {
      opacity: [prevCount === undefined ? 0 : 0.75, 1],
      scale: [fromScale, 1],
      ease: spring({ stiffness: 520, damping: 22, mass: 0.75 }),
      onComplete: () => {
        countEl.style.transform = "";
      },
    });

    return () => {
      countAnimRef.current?.cancel();
    };
  }, [resultCount, showCount]);

  useEffect(() => {
    return () => {
      wellAnimRef.current?.cancel();
      ringAnimRef.current?.cancel();
      lensAnimRef.current?.cancel();
      shimmerAnimRef.current?.cancel();
      countAnimRef.current?.cancel();
      clearAnimRef.current?.cancel();
    };
  }, []);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternalValue(next);
    }
    onChange?.(event);
    onValueChange?.(next);
  };

  const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(true);
    onFocus?.(event);
  };

  const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
    setIsFocused(false);
    onBlur?.(event);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented) return;
    if (event.key === "Enter") {
      onSubmitSearch?.(currentValue);
    } else if (event.key === "Escape" && showClear) {
      event.preventDefault();
      handleClear();
    }
  };

  const handleClear = () => {
    if (isDisabled || readOnly) return;
    if (!isControlled) {
      setInternalValue("");
    }
    onValueChange?.("");
    inputElRef.current?.focus();
  };

  const state = loading
    ? "loading"
    : isActiveFocus
      ? "focused"
      : hasValue
        ? "filled"
        : "idle";

  return (
    <div
      ref={rootRef}
      className={cn("thesa-search-box", className)}
      data-size={size}
      data-state={state}
      data-focused={isActiveFocus ? "true" : "false"}
      data-loading={loading ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      data-filled={hasValue ? "true" : "false"}
    >
      <div ref={capsuleRef} className="thesa-search-box__capsule">
        <span ref={ringRef} className="thesa-search-box__ring" aria-hidden="true" />
        <span className="thesa-search-box__sheen-clip" aria-hidden="true">
          <span ref={shimmerRef} className="thesa-search-box__shimmer" />
        </span>
        {effect ? (
          <div className="thesa-search-box__effect" aria-hidden="true">
            {effect}
          </div>
        ) : null}

        <span className="thesa-search-box__icon" aria-hidden="true">
          <svg
            ref={lensRef}
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            className="thesa-search-box__lens"
          >
            <circle
              cx="7"
              cy="7"
              r="4.75"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M10.75 10.75L13.75 13.75"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>

        <input
          {...rest}
          ref={setInputRef}
          id={inputId}
          type="search"
          role="searchbox"
          className="thesa-search-box__input"
          value={currentValue}
          placeholder={placeholder}
          disabled={disabled}
          readOnly={readOnly}
          aria-busy={loading || undefined}
          onChange={handleChange}
          onFocus={handleFocus}
          onBlur={handleBlur}
          onKeyDown={handleKeyDown}
        />

        <span className="thesa-search-box__trailing">
          {showCount ? (
            <span
              ref={countRef}
              className="thesa-search-box__count"
              aria-live="polite"
            >
              {resultCount} {resultCount === 1 ? "result" : "results"}
            </span>
          ) : null}

          {showClear ? (
            <button
              ref={clearBtnRef}
              type="button"
              className="thesa-search-box__clear"
              aria-label="Clear search"
              onClick={handleClear}
              onMouseDown={(event) => event.preventDefault()}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                <path
                  d="M3 3L9 9M9 3L3 9"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </button>
          ) : null}

          {showShortcut ? (
            <kbd className="thesa-search-box__shortcut" aria-hidden="true">
              {shortcut}
            </kbd>
          ) : null}
        </span>
      </div>
    </div>
  );
}

export default SearchBox;
