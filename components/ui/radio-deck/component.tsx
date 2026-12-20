"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type FieldsetHTMLAttributes,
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

const SELECTED_LIFT_PX = -1;

export interface RadioDeckOption {
  value: string;
  label: string;
  description?: string;
  meta?: string;
  disabled?: boolean;
}

export type RadioDeckLayout = "list" | "cards";
export type RadioDeckOrientation = "vertical" | "horizontal";

export interface RadioDeckProps
  extends Omit<FieldsetHTMLAttributes<HTMLFieldSetElement>, "onChange"> {
  options: ReadonlyArray<RadioDeckOption>;
  name?: string;
  legend?: ReactNode;
  layout?: RadioDeckLayout;
  orientation?: RadioDeckOrientation;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  error?: ReactNode;
  required?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLFieldSetElement>;
}

export function RadioDeck({
  options,
  name: nameProp,
  legend,
  layout = "list",
  orientation = "vertical",
  value,
  defaultValue = "",
  onValueChange,
  error,
  required,
  disabled,
  className,
  effect,
  ref,
  "aria-invalid": ariaInvalid,
  ...rest
}: RadioDeckProps) {
  const autoId = useId();
  const groupName = nameProp ?? `thesa-rd-${autoId}`;
  const errorId = `${groupName}-error`;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(defaultValue);
  const [ancestorDisabled, setAncestorDisabled] = useState(false);

  const fieldsetElRef = useRef<HTMLFieldSetElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const indicatorRef = useRef<HTMLSpanElement | null>(null);
  const itemRefs = useRef<Map<string, HTMLLabelElement>>(new Map());
  const dotRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  const indicatorAnimRef = useRef<JSAnimation | null>(null);
  const dotAnimsRef = useRef<JSAnimation[]>([]);
  const liftAnimsRef = useRef<JSAnimation[]>([]);
  const prevValueRef = useRef<string>(value !== undefined ? value : defaultValue);
  const hasPositionedRef = useRef(false);

  const currentValue = isControlled ? value : internalValue;
  const isInvalid = Boolean(error) || ariaInvalid === true || ariaInvalid === "true";
  const isDisabled = Boolean(disabled) || ancestorDisabled;

  const setFieldsetRef = useCallback(
    (node: HTMLFieldSetElement | null) => {
      fieldsetElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  const registerItem = useCallback((optValue: string, node: HTMLLabelElement | null) => {
    if (node) {
      itemRefs.current.set(optValue, node);
    } else {
      itemRefs.current.delete(optValue);
    }
  }, []);

  const registerDot = useCallback((optValue: string, node: HTMLSpanElement | null) => {
    if (node) {
      dotRefs.current.set(optValue, node);
    } else {
      dotRefs.current.delete(optValue);
    }
  }, []);

  const syncIndicator = useCallback(
    (immediate: boolean) => {
      const grid = gridRef.current;
      const indicator = indicatorRef.current;
      if (!grid || !indicator) return;

      indicatorAnimRef.current?.cancel();
      indicatorAnimRef.current = null;

      const activeItem = currentValue ? itemRefs.current.get(currentValue) : undefined;
      if (!activeItem) {
        indicator.style.opacity = "0";
        hasPositionedRef.current = false;
        return;
      }

      const rect = activeItem.getBoundingClientRect();
      const targetW = Math.round(rect.width);
      const targetH = Math.round(rect.height);
      if (targetW === 0 || targetH === 0) return;

      const reduced = prefersReducedMotion();
      const liftY = reduced ? 0 : SELECTED_LIFT_PX;
      const tx = Math.round(activeItem.offsetLeft);
      const ty = Math.round(activeItem.offsetTop + liftY);

      if (immediate || !hasPositionedRef.current || reduced) {
        indicator.style.transition = "none";
        indicator.style.width = `${targetW}px`;
        indicator.style.height = `${targetH}px`;
        indicator.style.transform = `translate3d(${tx}px, ${ty}px, 0px)`;
        indicator.style.opacity = "1";
        void indicator.offsetWidth;
        indicator.style.transition = "";
        hasPositionedRef.current = true;
        return;
      }

      indicator.style.width = `${targetW}px`;
      indicator.style.height = `${targetH}px`;

      indicatorAnimRef.current = animate(indicator, {
        translateX: tx,
        translateY: ty,
        opacity: 1,
        ease: spring({ stiffness: 420, damping: 28, mass: 0.84 }),
      });
    },
    [currentValue]
  );

  // Sync shared-layout sliding active indicator whenever value, layout, orientation, or options change
  useEffect(() => {
    syncIndicator(false);
    return () => {
      indicatorAnimRef.current?.cancel();
      indicatorAnimRef.current = null;
    };
  }, [syncIndicator, layout, orientation, options]);

  // Subtle elevation lift (-1.5px) on selected card + spring-popping inner radio dot
  useEffect(() => {
    const prevValue = prevValueRef.current;
    prevValueRef.current = currentValue;

    for (const anim of dotAnimsRef.current) anim.cancel();
    dotAnimsRef.current = [];
    for (const anim of liftAnimsRef.current) anim.cancel();
    liftAnimsRef.current = [];

    const activeDot = currentValue ? dotRefs.current.get(currentValue) : undefined;
    const prevDot =
      prevValue && prevValue !== currentValue ? dotRefs.current.get(prevValue) : undefined;
    const activeItem = currentValue ? itemRefs.current.get(currentValue) : undefined;
    const prevItem =
      prevValue && prevValue !== currentValue ? itemRefs.current.get(prevValue) : undefined;

    if (prefersReducedMotion()) {
      for (const item of itemRefs.current.values()) {
        item.style.transform = "";
      }
      if (prevDot) prevDot.style.transform = "";
      if (activeDot) activeDot.style.transform = "";
      return;
    }

    // Settle all unselected items cleanly and elevate the newly selected card
    if (prevItem) {
      liftAnimsRef.current.push(
        animate(prevItem, {
          translateY: 0,
          ease: spring({ stiffness: 440, damping: 28, mass: 0.85 }),
          onComplete: () => {
            prevItem.style.transform = "";
          },
        })
      );
    }

    if (activeItem) {
      if (prevValue !== currentValue) {
        liftAnimsRef.current.push(
          animate(activeItem, {
            translateY: SELECTED_LIFT_PX,
            ease: spring({ stiffness: 480, damping: 24, mass: 0.78 }),
          })
        );
      } else {
        activeItem.style.transform = `translate3d(0px, ${SELECTED_LIFT_PX}px, 0px)`;
      }
    }

    if (prevDot) {
      dotAnimsRef.current.push(
        animate(prevDot, {
          scale: 0,
          duration: 130,
          ease: "out(2)",
          onComplete: () => {
            prevDot.style.transform = "";
          },
        })
      );
    }

    if (activeDot && prevValue !== currentValue) {
      dotAnimsRef.current.push(
        animate(activeDot, {
          scale: [0, 1.2, 1],
          duration: 280,
          ease: spring({ stiffness: 540, damping: 20, mass: 0.75 }),
          onComplete: () => {
            activeDot.style.transform = "";
          },
        })
      );
    } else if (activeDot) {
      activeDot.style.transform = "";
    }

    return () => {
      for (const anim of dotAnimsRef.current) anim.cancel();
      dotAnimsRef.current = [];
      for (const anim of liftAnimsRef.current) anim.cancel();
      liftAnimsRef.current = [];
    };
  }, [currentValue]);

  // Re-measure capsule size cleanly on container or option resize
  useEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;

    syncIndicator(true);

    if (typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      syncIndicator(true);
    });
    ro.observe(grid);
    for (const item of itemRefs.current.values()) {
      ro.observe(item);
    }

    return () => {
      ro.disconnect();
    };
  }, [layout, orientation, options, syncIndicator]);

  // Sync ancestor <fieldset disabled> and <form> reset
  useEffect(() => {
    const fs = fieldsetElRef.current;
    if (!fs) return;

    const syncDisabled = () => {
      setAncestorDisabled(fs.matches(":disabled"));
    };
    syncDisabled();

    const parentFieldset = fs.parentElement?.closest("fieldset") ?? null;
    let observer: MutationObserver | null = null;
    if (parentFieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(parentFieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const form = fs.form;
    const handleReset = () => {
      if (!isControlled) {
        setInternalValue(defaultValue);
        onValueChange?.(defaultValue);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultValue, isControlled, onValueChange]);

  useEffect(() => {
    return () => {
      indicatorAnimRef.current?.cancel();
      for (const anim of dotAnimsRef.current) anim.cancel();
      for (const anim of liftAnimsRef.current) anim.cancel();
    };
  }, []);

  const handleOptionChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.value;
    if (!isControlled) {
      setInternalValue(next);
    }
    onValueChange?.(next);
  };

  return (
    <fieldset
      {...rest}
      ref={setFieldsetRef}
      disabled={disabled}
      className={cn("thesa-radio-deck", className)}
      data-layout={layout}
      data-orientation={orientation}
      data-state={isInvalid ? "invalid" : currentValue ? "selected" : "idle"}
      data-value={currentValue}
      data-invalid={isInvalid ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
      aria-invalid={isInvalid || undefined}
      aria-describedby={error ? errorId : undefined}
    >
      {legend ? (
        <legend className="thesa-radio-deck__legend">
          <span>{legend}</span>
          {required ? (
            <span className="thesa-radio-deck__required" aria-hidden="true">
              *
            </span>
          ) : null}
        </legend>
      ) : null}

      <div ref={gridRef} className="thesa-radio-deck__grid">
        {effect ? (
          <span className="thesa-radio-deck__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <span ref={indicatorRef} className="thesa-radio-deck__indicator" aria-hidden="true">
          <span className="thesa-radio-deck__indicator-sheen" />
        </span>

        {options.map((opt) => {
          const isChecked = currentValue === opt.value;
          const optDisabled = isDisabled || Boolean(opt.disabled);
          const inputId = `${groupName}-${opt.value}`;

          return (
            <label
              key={opt.value}
              ref={(node) => registerItem(opt.value, node)}
              htmlFor={inputId}
              className="thesa-radio-deck__item"
              data-checked={isChecked ? "true" : "false"}
              data-disabled={optDisabled ? "true" : "false"}
            >
              <input
                id={inputId}
                type="radio"
                name={groupName}
                value={opt.value}
                className="thesa-radio-deck__input"
                checked={isChecked}
                disabled={optDisabled}
                required={required}
                onChange={handleOptionChange}
              />

              <span className="thesa-radio-deck__dial" aria-hidden="true">
                <span
                  ref={(node) => registerDot(opt.value, node)}
                  className="thesa-radio-deck__dot"
                />
              </span>

              <span className="thesa-radio-deck__body">
                <span className="thesa-radio-deck__header">
                  <span className="thesa-radio-deck__label">{opt.label}</span>
                  {opt.meta ? <span className="thesa-radio-deck__meta">{opt.meta}</span> : null}
                </span>
                {opt.description ? (
                  <span className="thesa-radio-deck__description">{opt.description}</span>
                ) : null}
              </span>
            </label>
          );
        })}
      </div>

      {error ? (
        <p id={errorId} className="thesa-radio-deck__error" role="alert">
          {error}
        </p>
      ) : null}
    </fieldset>
  );
}

export default RadioDeck;
