"use client";

import {
  cloneElement,
  isValidElement,
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type ReactElement,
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

export interface FormFieldProps extends HTMLAttributes<HTMLDivElement> {
  label?: ReactNode;
  htmlFor?: string;
  description?: ReactNode;
  error?: ReactNode;
  success?: ReactNode;
  required?: boolean;
  optional?: boolean;
  disabled?: boolean;
  /** Visually illuminates the field wrapper without moving browser focus (ideal for previews). */
  elevated?: boolean;
  children: ReactNode;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

interface ChildDescribedProps {
  id?: string;
  "aria-describedby"?: string;
  "aria-invalid"?: boolean | "true" | "false";
}

export function FormField({
  label,
  htmlFor,
  description,
  error,
  success,
  required = false,
  optional = false,
  disabled = false,
  elevated = false,
  children,
  effect,
  className,
  onFocusCapture,
  onBlurCapture,
  ref,
  ...rest
}: FormFieldProps) {
  const autoId = useId();
  const fieldId = htmlFor ?? `thesa-ff-${autoId}`;
  const descriptionId = `${fieldId}-desc`;
  const feedbackId = `${fieldId}-msg`;

  const [isFocusedWithin, setIsFocusedWithin] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const labelRef = useRef<HTMLLabelElement | null>(null);
  const messageRef = useRef<HTMLDivElement | null>(null);

  const shakeAnimRef = useRef<JSAnimation | null>(null);
  const messageAnimRef = useRef<JSAnimation | null>(null);
  const labelAnimRef = useRef<JSAnimation | null>(null);
  const prevErrorRef = useRef<ReactNode>(error);

  const hasError = Boolean(error);
  const hasSuccess = !hasError && Boolean(success);
  const isActive = (isFocusedWithin || elevated) && !disabled;

  const fieldState = disabled
    ? "disabled"
    : hasError
      ? "invalid"
      : hasSuccess
        ? "valid"
        : isActive
          ? "focused"
          : "idle";

  const setRootNode = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Subtle label micro-lift on focus-within
  useEffect(() => {
    const labelEl = labelRef.current;
    if (!labelEl) return;

    labelAnimRef.current?.cancel();
    const targetY = isActive ? -1 : 0;

    if (prefersReducedMotion()) {
      labelEl.style.transform = targetY === 0 ? "" : `translate3d(0px, ${targetY}px, 0px)`;
      return () => {
        labelEl.style.transform = "";
      };
    }

    labelAnimRef.current = animate(labelEl, {
      translateY: targetY,
      ease: spring({ stiffness: 460, damping: 28, mass: 0.8 }),
      onComplete: () => {
        if (targetY === 0) {
          labelEl.style.transform = "";
        }
      },
    });

    return () => {
      labelAnimRef.current?.cancel();
      labelEl.style.transform = "";
    };
  }, [isActive]);

  // Animate error / success feedback message entrance
  const feedbackKey = hasError ? `err:${String(error)}` : hasSuccess ? `ok:${String(success)}` : "";

  useEffect(() => {
    const msgEl = messageRef.current;
    if (!msgEl || !feedbackKey) return;

    messageAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      msgEl.style.opacity = "";
      msgEl.style.transform = "";
      return;
    }

    messageAnimRef.current = animate(msgEl, {
      opacity: [0, 1],
      translateY: [-5, 0],
      duration: 220,
      ease: "out(3)",
      onComplete: () => {
        msgEl.style.opacity = "";
        msgEl.style.transform = "";
      },
    });

    return () => {
      messageAnimRef.current?.cancel();
      msgEl.style.opacity = "";
      msgEl.style.transform = "";
    };
  }, [feedbackKey]);

  // Subtle horizontal micro-shake when entering error state
  useEffect(() => {
    const hadError = Boolean(prevErrorRef.current);
    prevErrorRef.current = error;

    const frameEl = frameRef.current;
    if (!frameEl || !hasError || hadError || prefersReducedMotion()) return;

    shakeAnimRef.current?.cancel();
    shakeAnimRef.current = animate(frameEl, {
      translateX: [0, -5, 5, -3, 2, 0],
      duration: 340,
      ease: "out(2)",
      onComplete: () => {
        frameEl.style.transform = "";
      },
    });

    return () => {
      shakeAnimRef.current?.cancel();
      frameEl.style.transform = "";
    };
  }, [error, hasError]);

  const handleFocusCapture = (event: FocusEvent<HTMLDivElement>) => {
    if (!disabled) {
      setIsFocusedWithin(true);
    }
    onFocusCapture?.(event);
  };

  const handleBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
    const nextTarget = event.relatedTarget as Node | null;
    if (!rootRef.current || !nextTarget || !rootRef.current.contains(nextTarget)) {
      setIsFocusedWithin(false);
    }
    onBlurCapture?.(event);
  };

  const describedIds: string[] = [];
  if (description) describedIds.push(descriptionId);
  if (hasError || hasSuccess) describedIds.push(feedbackId);
  const mergedDescribedBy = describedIds.length > 0 ? describedIds.join(" ") : undefined;

  let enhancedChildren = children;
  if (isValidElement<ChildDescribedProps>(children) && typeof children.type === "string") {
    const existingDesc = children.props["aria-describedby"];
    const combinedDesc =
      [existingDesc, mergedDescribedBy].filter(Boolean).join(" ") || undefined;
    enhancedChildren = cloneElement(children as ReactElement<ChildDescribedProps>, {
      id: children.props.id ?? fieldId,
      "aria-describedby": combinedDesc,
      "aria-invalid": hasError ? true : children.props["aria-invalid"],
    });
  }

  return (
    <div
      ref={setRootNode}
      className={cn("thesa-form-field", className)}
      data-state={fieldState}
      data-focused={isActive ? "true" : "false"}
      data-invalid={hasError ? "true" : "false"}
      data-valid={hasSuccess ? "true" : "false"}
      data-disabled={disabled ? "true" : "false"}
      onFocusCapture={handleFocusCapture}
      onBlurCapture={handleBlurCapture}
      {...rest}
    >
      <div ref={frameRef} className="thesa-form-field__frame">
        {effect ? (
          <span className="thesa-form-field__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        {label ? (
          <div className="thesa-form-field__header">
            <label
              ref={labelRef}
              htmlFor={fieldId}
              className="thesa-form-field__label"
            >
              <span>{label}</span>
              {required ? (
                <span className="thesa-form-field__req" aria-hidden="true">
                  <span className="thesa-form-field__req-dot" />
                </span>
              ) : null}
            </label>

            {optional && !required ? (
              <span className="thesa-form-field__optional">Optional</span>
            ) : null}
          </div>
        ) : null}

        <div
          className="thesa-form-field__control"
          data-describedby={mergedDescribedBy}
        >
          {enhancedChildren}
        </div>

        {description ? (
          <p id={descriptionId} className="thesa-form-field__description">
            {description}
          </p>
        ) : null}

        {hasError ? (
          <div
            ref={messageRef}
            id={feedbackId}
            role="alert"
            className="thesa-form-field__message thesa-form-field__message--error"
          >
            <svg
              className="thesa-form-field__icon"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M8 5v3.5M8 11.25h.01"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
            <span>{error}</span>
          </div>
        ) : hasSuccess ? (
          <div
            ref={messageRef}
            id={feedbackId}
            role="status"
            className="thesa-form-field__message thesa-form-field__message--success"
          >
            <svg
              className="thesa-form-field__icon"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden="true"
            >
              <circle cx="8" cy="8" r="6.25" stroke="currentColor" strokeWidth="1.5" />
              <path
                d="M5.4 8.2l1.8 1.8 3.4-3.7"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span>{success}</span>
          </div>
        ) : null}
      </div>
    </div>
  );
}

export default FormField;
