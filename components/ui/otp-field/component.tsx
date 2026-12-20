"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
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

function sanitizeDigits(raw: string, maxLength: number): string {
  return raw.replace(/\D+/g, "").slice(0, maxLength);
}

export interface OtpFieldProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" | "onChange"> {
  ref?: Ref<HTMLDivElement>;
  length?: number;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onComplete?: (value: string) => void;
  masked?: boolean;
  invalid?: boolean;
  name?: string;
  disabled?: boolean;
  /** Visually highlights a slot as active without stealing DOM focus (ideal for previews). */
  activeSlot?: number | null;
  effect?: ReactNode;
}

export function OtpField({
  ref,
  length = 6,
  value,
  defaultValue = "",
  onValueChange,
  onComplete,
  masked = false,
  invalid = false,
  name,
  disabled = false,
  activeSlot = null,
  effect,
  className,
  id,
  "aria-label": ariaLabel,
  ...rest
}: OtpFieldProps) {
  const safeLength = Math.max(1, Math.min(12, Math.floor(length)));
  const generatedId = useId();
  const fieldId = id ?? generatedId;

  const isControlled = value !== undefined;
  const [internalValue, setInternalValue] = useState<string>(() =>
    sanitizeDigits(defaultValue, safeLength)
  );
  const currentValue = isControlled
    ? sanitizeDigits(value, safeLength)
    : sanitizeDigits(internalValue, safeLength);

  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const effectiveFocus =
    disabled ? null : focusedIndex !== null ? focusedIndex : activeSlot;

  const slotsRef = useRef<Array<HTMLInputElement | null>>([]);
  const glyphRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const slotWrapRefs = useRef<Array<HTMLDivElement | null>>([]);
  const shineRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const groupRef = useRef<HTMLDivElement | null>(null);
  const hiddenInputRef = useRef<HTMLInputElement | null>(null);

  const prevValueRef = useRef<string>(currentValue);
  const prevInvalidRef = useRef<boolean>(invalid);
  const prevFocusRef = useRef<number | null>(effectiveFocus);
  const lastCompletedRef = useRef<string | null>(
    currentValue.length === safeLength ? currentValue : null
  );
  const activeAnimsRef = useRef<Set<JSAnimation>>(new Set());

  const trackAnim = useCallback((anim: JSAnimation) => {
    activeAnimsRef.current.add(anim);
    return anim;
  }, []);

  const cancelAllAnims = useCallback(() => {
    for (const anim of activeAnimsRef.current) {
      anim.cancel();
    }
    activeAnimsRef.current.clear();
  }, []);

  useEffect(() => {
    return () => {
      cancelAllAnims();
    };
  }, [cancelAllAnims]);

  // Participate in ancestor <form> reset
  useEffect(() => {
    const form = hiddenInputRef.current?.form;
    if (!form) return;

    const handleReset = () => {
      const resetCode = sanitizeDigits(defaultValue, safeLength);
      if (!isControlled) {
        setInternalValue(resetCode);
      }
      lastCompletedRef.current = resetCode.length === safeLength ? resetCode : null;
      onValueChange?.(resetCode);
    };

    form.addEventListener("reset", handleReset);
    return () => form.removeEventListener("reset", handleReset);
  }, [defaultValue, isControlled, onValueChange, safeLength]);

  // Scale-pop + elevation when active/focused slot changes (works for real focus & activeSlot)
  useEffect(() => {
    const prev = prevFocusRef.current;
    prevFocusRef.current = effectiveFocus;
    if (prev === effectiveFocus) return;

    const prevTile = prev !== null ? slotWrapRefs.current[prev] : null;
    const nextTile = effectiveFocus !== null ? slotWrapRefs.current[effectiveFocus] : null;

    if (prefersReducedMotion()) {
      if (prevTile) prevTile.style.transform = "translate3d(0px, 0px, 0px)";
      if (nextTile) nextTile.style.transform = "translate3d(0px, -2px, 0px)";
      return;
    }

    if (prevTile) {
      trackAnim(
        animate(prevTile, {
          translateY: 0,
          scale: 1,
          ease: spring({ stiffness: 420, damping: 26, mass: 0.85 }),
        })
      );
    }

    if (nextTile) {
      trackAnim(
        animate(nextTile, {
          translateY: -2,
          scale: [0.95, 1.05, 1],
          ease: spring({ stiffness: 480, damping: 22, mass: 0.8 }),
        })
      );
    }
  }, [effectiveFocus, trackAnim]);

  // Digit slot-roll pop-in, staggered paste wave, and celebratory completion shimmer sweep
  useEffect(() => {
    const prev = prevValueRef.current;
    prevValueRef.current = currentValue;

    if (prev === currentValue) return;

    const changedIndices: number[] = [];
    for (let i = 0; i < safeLength; i += 1) {
      const nextChar = currentValue[i] ?? "";
      const prevChar = prev[i] ?? "";
      if (nextChar && nextChar !== prevChar) {
        changedIndices.push(i);
      }
    }

    const isComplete = currentValue.length === safeLength;
    if (isComplete && lastCompletedRef.current !== currentValue) {
      lastCompletedRef.current = currentValue;
      onComplete?.(currentValue);
    } else if (!isComplete) {
      lastCompletedRef.current = null;
    }

    if (prefersReducedMotion()) return;

    if (changedIndices.length === 1) {
      const idx = changedIndices[0];
      const glyph = idx !== undefined ? glyphRefs.current[idx] : null;
      const tile = idx !== undefined ? slotWrapRefs.current[idx] : null;
      if (glyph) {
        trackAnim(
          animate(glyph, {
            translateY: [10, 0],
            scale: [0.82, 1.06, 1],
            opacity: [0, 1],
            ease: spring({ stiffness: 480, damping: 24, mass: 0.8 }),
          })
        );
      }
      if (tile && idx !== effectiveFocus && !isComplete) {
        trackAnim(
          animate(tile, {
            scale: [0.94, 1.04, 1],
            ease: spring({ stiffness: 460, damping: 24, mass: 0.8 }),
          })
        );
      }
    } else if (changedIndices.length > 1) {
      const glyphs = changedIndices
        .map((idx) => glyphRefs.current[idx])
        .filter((el): el is HTMLSpanElement => el !== null && el !== undefined);

      const tiles = changedIndices
        .map((idx) => slotWrapRefs.current[idx])
        .filter((el): el is HTMLDivElement => el !== null && el !== undefined);

      if (glyphs.length > 0) {
        trackAnim(
          animate(glyphs, {
            translateY: [10, 0],
            scale: [0.84, 1],
            opacity: [0, 1],
            delay: stagger(40),
            ease: spring({ stiffness: 460, damping: 25, mass: 0.82 }),
          })
        );
      }

      if (tiles.length > 0 && !isComplete) {
        trackAnim(
          animate(tiles, {
            translateY: [0, -4, 0],
            scale: [1, 1.04, 1],
            delay: stagger(38),
            duration: 320,
            ease: "out(3)",
          })
        );
      }
    }

    if (isComplete && !invalid) {
      const wraps = slotWrapRefs.current.filter(
        (el): el is HTMLDivElement => el !== null && el !== undefined
      );
      const shines = shineRefs.current.filter(
        (el): el is HTMLSpanElement => el !== null && el !== undefined
      );

      if (wraps.length > 0) {
        trackAnim(
          animate(wraps, {
            translateY: [0, -5.5, 0],
            scale: [1, 1.06, 1],
            delay: stagger(42),
            duration: 420,
            ease: "out(3)",
          })
        );
      }

      if (shines.length > 0) {
        trackAnim(
          animate(shines, {
            translateX: ["-160%", "230%"],
            opacity: [0, 1, 0.9, 0],
            delay: stagger(52),
            duration: 560,
            ease: "out(2)",
          })
        );
      }
    }
  }, [currentValue, effectiveFocus, invalid, onComplete, safeLength, trackAnim]);

  // Synchronized staggered horizontal wave-shake across all tiles when invalid becomes true
  useEffect(() => {
    const wasInvalid = prevInvalidRef.current;
    prevInvalidRef.current = invalid;
    if (!wasInvalid && invalid && !prefersReducedMotion()) {
      const wraps = slotWrapRefs.current.filter(
        (el): el is HTMLDivElement => el !== null && el !== undefined
      );
      if (wraps.length > 0) {
        trackAnim(
          animate(wraps, {
            translateX: [0, -8, 7, -5, 2.5, 0],
            delay: stagger(32),
            duration: 430,
            ease: "out(2)",
          })
        );
      }
    }
  }, [invalid, trackAnim]);

  const commitCode = useCallback(
    (nextRaw: string) => {
      if (disabled) return;
      const next = sanitizeDigits(nextRaw, safeLength);
      if (!isControlled) {
        setInternalValue(next);
      }
      onValueChange?.(next);
    },
    [disabled, isControlled, onValueChange, safeLength]
  );

  const focusSlot = useCallback(
    (index: number) => {
      const clamped = Math.max(0, Math.min(safeLength - 1, index));
      const input = slotsRef.current[clamped];
      if (input && !disabled) {
        input.focus();
        input.select();
      }
    },
    [disabled, safeLength]
  );

  const chars = Array.from({ length: safeLength }, (_, idx) => currentValue[idx] ?? "");

  const handleChange = useCallback(
    (index: number, event: ChangeEvent<HTMLInputElement>) => {
      if (disabled) return;
      const digits = sanitizeDigits(event.target.value, safeLength);
      if (!digits) {
        const nextArr = [...chars];
        nextArr[index] = "";
        commitCode(nextArr.join(""));
        return;
      }

      // Handle overwriting an existing single digit cleanly with immediate auto-advance
      const existingChar = chars[index];
      if (digits.length === 2 && existingChar) {
        const replacement =
          digits[0] === existingChar
            ? digits[1]
            : digits[1] === existingChar
              ? digits[0]
              : undefined;
        if (replacement) {
          const nextArr = [...chars];
          nextArr[index] = replacement;
          commitCode(nextArr.join(""));
          if (index < safeLength - 1) {
            focusSlot(index + 1);
          }
          return;
        }
      }

      if (digits.length > 1) {
        const nextArr = [...chars];
        const start = digits.length >= safeLength ? 0 : index;
        for (let offset = 0; offset < digits.length && start + offset < safeLength; offset += 1) {
          nextArr[start + offset] = digits[offset] ?? "";
        }
        const merged = nextArr.join("").slice(0, safeLength);
        commitCode(merged);
        focusSlot(Math.min(safeLength - 1, start + digits.length));
        return;
      }

      const nextArr = [...chars];
      nextArr[index] = digits;
      commitCode(nextArr.join(""));
      if (index < safeLength - 1) {
        focusSlot(index + 1);
      }
    },
    [chars, commitCode, disabled, focusSlot, safeLength]
  );

  const handlePaste = useCallback(
    (index: number, event: ClipboardEvent<HTMLInputElement>) => {
      if (disabled) return;
      const pastedText = event.clipboardData.getData("text");
      const digits = sanitizeDigits(pastedText, safeLength);
      if (!digits) return;
      event.preventDefault();

      const nextArr = [...chars];
      const start = digits.length >= safeLength ? 0 : index;
      for (let offset = 0; offset < digits.length && start + offset < safeLength; offset += 1) {
        nextArr[start + offset] = digits[offset] ?? "";
      }
      const merged = nextArr.join("").slice(0, safeLength);
      commitCode(merged);
      focusSlot(Math.min(safeLength - 1, start + digits.length));
    },
    [chars, commitCode, disabled, focusSlot, safeLength]
  );

  const handleKeyDown = useCallback(
    (index: number, event: KeyboardEvent<HTMLInputElement>) => {
      if (disabled) return;

      switch (event.key) {
        case "Backspace": {
          event.preventDefault();
          const nextArr = [...chars];
          if (nextArr[index]) {
            nextArr[index] = "";
            commitCode(nextArr.join(""));
          } else if (index > 0) {
            nextArr[index - 1] = "";
            commitCode(nextArr.join(""));
            focusSlot(index - 1);
          }
          break;
        }
        case "Delete": {
          event.preventDefault();
          const nextArr = [...chars];
          nextArr[index] = "";
          commitCode(nextArr.join(""));
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          focusSlot(index - 1);
          break;
        }
        case "ArrowRight": {
          event.preventDefault();
          focusSlot(index + 1);
          break;
        }
        case "Home": {
          event.preventDefault();
          focusSlot(0);
          break;
        }
        case "End": {
          event.preventDefault();
          focusSlot(safeLength - 1);
          break;
        }
        default: {
          if (/^\d$/.test(event.key) && chars[index] === event.key && index < safeLength - 1) {
            event.preventDefault();
            focusSlot(index + 1);
          }
          break;
        }
      }
    },
    [chars, commitCode, disabled, focusSlot, safeLength]
  );

  const isComplete = currentValue.length === safeLength;
  const stateAttr = disabled
    ? "disabled"
    : invalid
      ? "invalid"
      : isComplete
        ? "complete"
        : effectiveFocus !== null
          ? "focused"
          : "idle";

  return (
    <div
      ref={ref}
      id={fieldId}
      role="group"
      aria-label={ariaLabel ?? "Verification code"}
      className={cn("thesa-otp-field", className)}
      data-state={stateAttr}
      data-complete={isComplete ? "true" : "false"}
      data-invalid={invalid ? "true" : undefined}
      data-masked={masked ? "true" : undefined}
      data-disabled={disabled ? "true" : undefined}
      data-length={String(safeLength)}
      data-value={masked ? "*".repeat(currentValue.length) : currentValue}
      {...rest}
    >
      {effect ? (
        <span className="thesa-otp-field__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <input
        ref={hiddenInputRef}
        type="hidden"
        name={name}
        value={currentValue}
        disabled={disabled}
      />

      <div ref={groupRef} className="thesa-otp-field__slots">
        {chars.map((char, index) => {
          const isFocused = effectiveFocus === index;
          const isFilled = char.length > 0;
          const isGroupSplit = safeLength === 6 && index === 3;

          return (
            <div
              key={index}
              ref={(node) => {
                slotWrapRefs.current[index] = node;
              }}
              className={cn(
                "thesa-otp-field__slot",
                isGroupSplit && "thesa-otp-field__slot--grouped"
              )}
              data-focused={isFocused ? "true" : "false"}
              data-filled={isFilled ? "true" : "false"}
            >
              <span
                ref={(node) => {
                  shineRefs.current[index] = node;
                }}
                className="thesa-otp-field__slot-shine"
                aria-hidden="true"
              />

              <span
                ref={(node) => {
                  glyphRefs.current[index] = node;
                }}
                className="thesa-otp-field__glyph"
                aria-hidden="true"
              >
                {isFilled ? (
                  masked ? (
                    <span className="thesa-otp-field__mask-dot" />
                  ) : (
                    char
                  )
                ) : isFocused ? (
                  <span className="thesa-otp-field__caret" />
                ) : null}
              </span>

              <input
                ref={(node) => {
                  slotsRef.current[index] = node;
                }}
                id={`${fieldId}-slot-${index}`}
                type={masked ? "password" : "text"}
                inputMode="numeric"
                autoComplete={index === 0 ? "one-time-code" : "off"}
                pattern="[0-9]*"
                maxLength={safeLength}
                value={char}
                disabled={disabled}
                tabIndex={activeSlot !== null ? -1 : 0}
                aria-label={`Digit ${index + 1} of ${safeLength}`}
                aria-invalid={invalid ? "true" : undefined}
                className="thesa-otp-field__input"
                onFocus={(event) => {
                  setFocusedIndex(index);
                  event.currentTarget.select();
                }}
                onBlur={() => {
                  setFocusedIndex((prev) => (prev === index ? null : prev));
                }}
                onChange={(event) => handleChange(index, event)}
                onPaste={(event) => handlePaste(index, event)}
                onKeyDown={(event) => handleKeyDown(index, event)}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default OtpField;
