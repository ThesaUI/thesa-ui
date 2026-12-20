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
import { animate, createDrawable, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface ComboSelectOption {
  value: string;
  label: string;
  meta?: string;
  disabled?: boolean;
}

export interface ComboSelectProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  options: ReadonlyArray<ComboSelectOption>;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  placeholder?: string;
  label?: string;
  name?: string;
  required?: boolean;
  disabled?: boolean;
  effect?: ReactNode;
}

export function ComboSelect({
  ref,
  options,
  value,
  defaultValue = "",
  onValueChange,
  open,
  onOpenChange,
  placeholder = "Select an option",
  label,
  name,
  required = false,
  disabled = false,
  effect,
  className,
  id,
  ...rest
}: ComboSelectProps) {
  const generatedId = useId();
  const baseId = id ?? generatedId;
  const labelId = `${baseId}-label`;
  const listboxId = `${baseId}-listbox`;

  const isControlledValue = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const currentValue = isControlledValue ? value : internalValue;

  const isControlledOpen = open !== undefined;
  const [internalOpen, setInternalOpen] = useState<boolean>(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState<boolean>(false);
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const isOpen = isDisabled ? false : isControlledOpen ? open : internalOpen;

  const [isRendered, setIsRendered] = useState<boolean>(isOpen);
  const [highlightedIndex, setHighlightedIndex] = useState<number>(-1);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const highlightRef = useRef<HTMLDivElement | null>(null);
  const optionRefs = useRef<Array<HTMLDivElement | null>>([]);
  const checkWrapRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const checkPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const panelAnimRef = useRef<JSAnimation | null>(null);
  const optionsAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const highlightAnimRef = useRef<JSAnimation | null>(null);
  const checkAnimRef = useRef<JSAnimation | null>(null);
  const checkPopAnimRef = useRef<JSAnimation | null>(null);
  const closeTimerRef = useRef<number | null>(null);
  const typeaheadBufferRef = useRef<string>("");
  const typeaheadTimerRef = useRef<number | null>(null);
  const highlightInitializedRef = useRef<boolean>(false);
  const wasOpenRef = useRef<boolean>(false);
  const hasMountedChevronRef = useRef<boolean>(false);

  const selectedIndex = useMemo(
    () => options.findIndex((opt) => opt.value === currentValue),
    [currentValue, options]
  );
  const selectedOption = selectedIndex >= 0 ? options[selectedIndex] : undefined;

  const findEnabledIndex = useCallback(
    (startIndex: number, step: 1 | -1): number => {
      const len = options.length;
      if (len === 0) return -1;
      for (let i = 0; i < len; i += 1) {
        const candidate = (startIndex + i * step + len) % len;
        if (!options[candidate]?.disabled) {
          return candidate;
        }
      }
      return -1;
    },
    [options]
  );

  const setOpenState = useCallback(
    (nextOpen: boolean, returnFocusToTrigger = false) => {
      if (isDisabled && nextOpen) return;
      if (!isControlledOpen) {
        setInternalOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
      if (!nextOpen && returnFocusToTrigger) {
        triggerRef.current?.focus();
      }
    },
    [isControlledOpen, isDisabled, onOpenChange]
  );

  const selectValue = useCallback(
    (nextVal: string, closeAfter = true, returnFocus = true) => {
      if (isDisabled) return;
      if (!isControlledValue) {
        setInternalValue(nextVal);
      }
      onValueChange?.(nextVal);
      if (closeAfter) {
        setOpenState(false, returnFocus);
      }
    },
    [isControlledValue, isDisabled, onValueChange, setOpenState]
  );

  // Merge forwarded ref and local rootRef
  const setRootNode = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && typeof ref === "object") {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref]
  );

  // Cleanup all animations and timers on unmount
  useEffect(() => {
    return () => {
      panelAnimRef.current?.cancel();
      optionsAnimRef.current?.cancel();
      chevronAnimRef.current?.cancel();
      highlightAnimRef.current?.cancel();
      checkAnimRef.current?.cancel();
      checkPopAnimRef.current?.cancel();
      if (closeTimerRef.current !== null) {
        window.clearTimeout(closeTimerRef.current);
      }
      if (typeaheadTimerRef.current !== null) {
        window.clearTimeout(typeaheadTimerRef.current);
      }
    };
  }, []);

  // Participate in ancestor <fieldset disabled> and <form> reset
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

  // Close on outside click
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null;
      if (rootRef.current && target && !rootRef.current.contains(target)) {
        setOpenState(false, false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    return () => document.removeEventListener("pointerdown", handlePointerDown);
  }, [isOpen, setOpenState]);

  // Spring-rotating 180-degree chevron icon
  useEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;

    chevronAnimRef.current?.cancel();
    chevronAnimRef.current = null;

    const targetAngle = isOpen ? 180 : 0;

    if (!hasMountedChevronRef.current || prefersReducedMotion()) {
      chevron.style.transform = `rotate(${targetAngle}deg)`;
      hasMountedChevronRef.current = true;
      return;
    }

    chevronAnimRef.current = animate(chevron, {
      rotate: targetAngle,
      ease: spring({ stiffness: 460, damping: 22, mass: 0.85 }),
    });

    return () => {
      chevronAnimRef.current?.cancel();
      chevronAnimRef.current = null;
    };
  }, [isOpen]);

  // Mount/unmount popover & track initial highlighted option
  useEffect(() => {
    if (closeTimerRef.current !== null) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }

    const wasOpen = wasOpenRef.current;
    wasOpenRef.current = isOpen;

    if (isOpen) {
      if (!wasOpen) {
        highlightInitializedRef.current = false;
      }
      setIsRendered(true);
      const nextIdx =
        selectedIndex >= 0 && !options[selectedIndex]?.disabled
          ? selectedIndex
          : findEnabledIndex(0, 1);
      setHighlightedIndex(nextIdx);
    } else if (isRendered) {
      if (prefersReducedMotion() || !panelRef.current) {
        setIsRendered(false);
      } else {
        panelAnimRef.current?.cancel();
        optionsAnimRef.current?.cancel();
        panelAnimRef.current = animate(panelRef.current, {
          scaleY: [1, 0.9],
          translateY: [0, -5],
          opacity: [1, 0],
          duration: 120,
          ease: "out(2)",
        });
        closeTimerRef.current = window.setTimeout(() => {
          setIsRendered(false);
        }, 125);
      }
    }
  }, [findEnabledIndex, isOpen, isRendered, options, selectedIndex]);

  // Crisp scaleY(0.88 -> 1) + fade reveal from top center + staggered option fade-rise
  useIsomorphicLayoutEffect(() => {
    if (!isOpen || !isRendered || !panelRef.current) return;
    if (prefersReducedMotion()) return;

    panelAnimRef.current?.cancel();
    panelAnimRef.current = animate(panelRef.current, {
      scaleY: [0.88, 1],
      translateY: [-6, 0],
      opacity: [0, 1],
      ease: spring({ stiffness: 480, damping: 28, mass: 0.82 }),
    });

    const optionNodes = optionRefs.current.filter(
      (node): node is HTMLDivElement => node !== null
    );
    if (optionNodes.length > 0) {
      optionsAnimRef.current?.cancel();
      optionsAnimRef.current = animate(optionNodes, {
        opacity: [0, 1],
        translateY: [6, 0],
        delay: stagger(26, { start: 18 }),
        duration: 210,
        ease: "out(3)",
      });
    }
  }, [isOpen, isRendered]);

  // Pure-transform gliding highlight capsule bar tracking hovered/arrowed option
  useIsomorphicLayoutEffect(() => {
    if (!isOpen || !isRendered) return;
    const bar = highlightRef.current;
    const targetOption =
      highlightedIndex >= 0 ? optionRefs.current[highlightedIndex] : null;
    if (!bar) return;

    if (!targetOption) {
      bar.style.opacity = "0";
      return;
    }

    const offsetTop = Math.round(targetOption.offsetTop);
    const targetHeight = Math.round(targetOption.offsetHeight);

    if (prefersReducedMotion() || !highlightInitializedRef.current) {
      highlightAnimRef.current?.cancel();
      const prevTransition = bar.style.transition;
      bar.style.transition = "none";
      bar.style.height = `${targetHeight}px`;
      bar.style.transform = `translate3d(0, ${offsetTop}px, 0)`;
      bar.style.opacity = "1";
      void bar.offsetHeight;
      bar.style.transition = prevTransition;
      highlightInitializedRef.current = true;
      return;
    }

    highlightAnimRef.current?.cancel();
    bar.style.height = `${targetHeight}px`;
    highlightAnimRef.current = animate(bar, {
      translateY: offsetTop,
      opacity: 1,
      ease: spring({ stiffness: 500, damping: 30, mass: 0.78 }),
    });
  }, [highlightedIndex, isOpen, isRendered]);

  // Draw crisp 1:1 SVG checkmark with subtle spring pop on selected option
  useEffect(() => {
    if (!isOpen || !isRendered || selectedIndex < 0) return;
    if (prefersReducedMotion()) return;

    const pathEl = checkPathRefs.current[selectedIndex];
    const wrapEl = checkWrapRefs.current[selectedIndex];
    if (!pathEl) return;

    checkAnimRef.current?.cancel();
    checkPopAnimRef.current?.cancel();

    const drawable = createDrawable(pathEl, 0, 0);
    checkAnimRef.current = animate(drawable, {
      draw: ["0 0", "0 1"],
      duration: 260,
      ease: "out(3)",
    });

    if (wrapEl) {
      checkPopAnimRef.current = animate(wrapEl, {
        scale: [0.76, 1.12, 1],
        duration: 280,
        ease: spring({ stiffness: 500, damping: 22 }),
      });
    }

    return () => {
      checkAnimRef.current?.cancel();
      checkAnimRef.current = null;
      checkPopAnimRef.current?.cancel();
      checkPopAnimRef.current = null;
    };
  }, [isOpen, isRendered, selectedIndex]);

  // Keep highlighted option visible inside listbox ONLY (container scrollTop, NEVER page scroll)
  useEffect(() => {
    if (!isOpen || !isRendered || highlightedIndex < 0) return;
    const listEl = listRef.current;
    const optionEl = optionRefs.current[highlightedIndex];
    if (!listEl || !optionEl) return;
    if (listEl.scrollHeight <= listEl.clientHeight) return;

    const pad = 6;
    const optTop = optionEl.offsetTop;
    const optBottom = optTop + optionEl.offsetHeight;

    if (optTop - pad < listEl.scrollTop) {
      listEl.scrollTop = Math.max(0, optTop - pad);
    } else if (optBottom + pad > listEl.scrollTop + listEl.clientHeight) {
      listEl.scrollTop = optBottom + pad - listEl.clientHeight;
    }
  }, [highlightedIndex, isOpen, isRendered]);

  const handleTypeahead = useCallback(
    (char: string) => {
      if (typeaheadTimerRef.current !== null) {
        window.clearTimeout(typeaheadTimerRef.current);
      }
      typeaheadBufferRef.current += char.toLowerCase();
      const query = typeaheadBufferRef.current;

      const matchIndex = options.findIndex(
        (opt) => !opt.disabled && opt.label.toLowerCase().startsWith(query)
      );

      if (matchIndex >= 0) {
        if (isOpen) {
          setHighlightedIndex(matchIndex);
        } else {
          const matchedOption = options[matchIndex];
          if (matchedOption) {
            selectValue(matchedOption.value, false, false);
          }
        }
      }

      typeaheadTimerRef.current = window.setTimeout(() => {
        typeaheadBufferRef.current = "";
      }, 550);
    },
    [isOpen, options, selectValue]
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLButtonElement>) => {
      if (isDisabled) return;

      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          if (!isOpen) {
            setOpenState(true, false);
          } else {
            const start = highlightedIndex >= 0 ? highlightedIndex + 1 : 0;
            setHighlightedIndex(findEnabledIndex(start, 1));
          }
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          if (!isOpen) {
            setOpenState(true, false);
          } else {
            const start =
              highlightedIndex >= 0 ? highlightedIndex - 1 : options.length - 1;
            setHighlightedIndex(findEnabledIndex(start, -1));
          }
          break;
        }
        case "Home": {
          if (isOpen) {
            event.preventDefault();
            setHighlightedIndex(findEnabledIndex(0, 1));
          }
          break;
        }
        case "End": {
          if (isOpen) {
            event.preventDefault();
            setHighlightedIndex(findEnabledIndex(options.length - 1, -1));
          }
          break;
        }
        case "Enter":
        case " ": {
          event.preventDefault();
          if (!isOpen) {
            setOpenState(true, false);
          } else if (highlightedIndex >= 0) {
            const opt = options[highlightedIndex];
            if (opt && !opt.disabled) {
              selectValue(opt.value, true, true);
            }
          }
          break;
        }
        case "Escape": {
          if (isOpen) {
            event.preventDefault();
            setOpenState(false, true);
          }
          break;
        }
        case "Tab": {
          if (isOpen) {
            setOpenState(false, false);
          }
          break;
        }
        default: {
          if (
            event.key.length === 1 &&
            !event.ctrlKey &&
            !event.metaKey &&
            !event.altKey
          ) {
            handleTypeahead(event.key);
          }
          break;
        }
      }
    },
    [
      findEnabledIndex,
      handleTypeahead,
      highlightedIndex,
      isDisabled,
      isOpen,
      options,
      selectValue,
      setOpenState,
    ]
  );

  const activeOptionId =
    isOpen && highlightedIndex >= 0 ? `${baseId}-opt-${highlightedIndex}` : undefined;

  return (
    <div
      ref={setRootNode}
      id={baseId}
      className={cn("thesa-combo-select", className)}
      data-state={isDisabled ? "disabled" : isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      data-value={currentValue}
      data-has-value={selectedOption ? "true" : "false"}
      data-required={required ? "true" : undefined}
      data-disabled={isDisabled ? "true" : undefined}
      {...rest}
    >
      {effect ? (
        <span className="thesa-combo-select__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={currentValue}
        disabled={isDisabled}
      />

      {label ? (
        <span id={labelId} className="thesa-combo-select__label">
          <span>{label}</span>
          {required ? (
            <span className="thesa-combo-select__required" aria-hidden="true">
              *
            </span>
          ) : null}
        </span>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        role="combobox"
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-controls={listboxId}
        aria-activedescendant={activeOptionId}
        aria-labelledby={label ? labelId : undefined}
        aria-label={label ? undefined : placeholder}
        aria-required={required ? "true" : undefined}
        disabled={disabled}
        className="thesa-combo-select__trigger"
        onClick={() => setOpenState(!isOpen, false)}
        onKeyDown={handleKeyDown}
      >
        <span className="thesa-combo-select__value-group">
          <span
            className={cn(
              "thesa-combo-select__value",
              !selectedOption && "thesa-combo-select__value--placeholder"
            )}
          >
            {selectedOption ? selectedOption.label : placeholder}
          </span>
          {selectedOption?.meta ? (
            <span className="thesa-combo-select__trigger-meta">
              {selectedOption.meta}
            </span>
          ) : null}
        </span>

        <svg
          ref={chevronRef}
          className="thesa-combo-select__chevron"
          viewBox="0 0 16 16"
          width="15"
          height="15"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 6.25L8 10.25L12 6.25"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {isRendered ? (
        <div
          ref={panelRef}
          className="thesa-combo-select__panel"
          data-open={isOpen ? "true" : "false"}
        >
          <div
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-labelledby={label ? labelId : undefined}
            className="thesa-combo-select__listbox"
          >
            <div
              ref={highlightRef}
              className="thesa-combo-select__highlight"
              aria-hidden="true"
            />

            {options.map((option, index) => {
              const isSelected = option.value === currentValue;
              const isHighlighted = index === highlightedIndex;
              const optId = `${baseId}-opt-${index}`;

              return (
                <div
                  key={option.value}
                  ref={(node) => {
                    optionRefs.current[index] = node;
                  }}
                  id={optId}
                  role="option"
                  aria-selected={isSelected}
                  aria-disabled={option.disabled ? "true" : undefined}
                  className="thesa-combo-select__option"
                  data-selected={isSelected ? "true" : "false"}
                  data-highlighted={isHighlighted ? "true" : "false"}
                  data-disabled={option.disabled ? "true" : undefined}
                  onPointerEnter={() => {
                    if (!option.disabled) {
                      setHighlightedIndex(index);
                    }
                  }}
                  onMouseDown={(event) => {
                    event.preventDefault();
                  }}
                  onClick={() => {
                    if (!option.disabled) {
                      selectValue(option.value, true, true);
                    }
                  }}
                >
                  <span className="thesa-combo-select__option-copy">
                    <span className="thesa-combo-select__option-label">
                      {option.label}
                    </span>
                    {option.meta ? (
                      <span className="thesa-combo-select__option-meta">
                        {option.meta}
                      </span>
                    ) : null}
                  </span>

                  <span
                    ref={(node) => {
                      checkWrapRefs.current[index] = node;
                    }}
                    className="thesa-combo-select__check"
                    aria-hidden="true"
                  >
                    {isSelected ? (
                      <svg
                        viewBox="0 0 16 16"
                        width="14"
                        height="14"
                        fill="none"
                      >
                        <path
                          ref={(node) => {
                            checkPathRefs.current[index] = node;
                          }}
                          d="M3.25 8.25L6.5 11.5L12.75 4.75"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : null}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default ComboSelect;
