"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type LabelHTMLAttributes,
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

export type FieldLabelSize = "sm" | "md";

export interface FieldLabelProps extends LabelHTMLAttributes<HTMLLabelElement> {
  htmlFor?: string;
  children: ReactNode;
  required?: boolean;
  optional?: boolean;
  badge?: string;
  active?: boolean;
  disabled?: boolean;
  size?: FieldLabelSize;
  effect?: ReactNode;
  ref?: Ref<HTMLLabelElement>;
}

export function FieldLabel({
  htmlFor,
  children,
  required = false,
  optional = false,
  badge,
  active = false,
  disabled = false,
  size = "md",
  effect,
  className,
  onMouseEnter,
  onMouseLeave,
  ref,
  ...rest
}: FieldLabelProps) {
  const [hovered, setHovered] = useState(false);

  const labelElRef = useRef<HTMLLabelElement | null>(null);
  const dotRef = useRef<HTMLSpanElement | null>(null);
  const liftAnimRef = useRef<JSAnimation | null>(null);
  const dotAnimRef = useRef<JSAnimation | null>(null);

  const isLifted = (active || hovered) && !disabled;
  const showDot = required || active;
  const dotMode = active ? "active" : required ? "required" : "none";

  const setLabelRef = useCallback(
    (node: HTMLLabelElement | null) => {
      labelElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Subtle hover / active micro-lift
  useEffect(() => {
    const el = labelElRef.current;
    if (!el) return;

    liftAnimRef.current?.cancel();
    const targetY = isLifted ? -1 : 0;

    if (prefersReducedMotion()) {
      el.style.transform = targetY === 0 ? "" : `translate3d(0px, ${targetY}px, 0px)`;
      return () => {
        el.style.transform = "";
      };
    }

    liftAnimRef.current = animate(el, {
      translateY: targetY,
      ease: spring({ stiffness: 480, damping: 28, mass: 0.8 }),
      onComplete: () => {
        if (targetY === 0) {
          el.style.transform = "";
        }
      },
    });

    return () => {
      liftAnimRef.current?.cancel();
      el.style.transform = "";
    };
  }, [isLifted]);

  // Crisp glowing indicator dot entrance
  useEffect(() => {
    const dot = dotRef.current;
    if (!dot || !showDot) return;

    dotAnimRef.current?.cancel();

    if (prefersReducedMotion()) {
      dot.style.opacity = "";
      dot.style.transform = "";
      return;
    }

    dotAnimRef.current = animate(dot, {
      opacity: [0, 1],
      scale: [0.5, 1],
      ease: spring({ stiffness: 520, damping: 22, mass: 0.75 }),
      onComplete: () => {
        dot.style.opacity = "";
        dot.style.transform = "";
      },
    });

    return () => {
      dotAnimRef.current?.cancel();
      dot.style.opacity = "";
      dot.style.transform = "";
    };
  }, [showDot, dotMode]);

  const handleMouseEnter = (event: MouseEvent<HTMLLabelElement>) => {
    if (!disabled) setHovered(true);
    onMouseEnter?.(event);
  };

  const handleMouseLeave = (event: MouseEvent<HTMLLabelElement>) => {
    setHovered(false);
    onMouseLeave?.(event);
  };

  return (
    <label
      ref={setLabelRef}
      htmlFor={htmlFor}
      className={cn("thesa-field-label", className)}
      data-state={disabled ? "disabled" : active ? "active" : "idle"}
      data-size={size}
      data-active={active ? "true" : "false"}
      data-required={required ? "true" : "false"}
      data-disabled={disabled ? "true" : "false"}
      aria-disabled={disabled || undefined}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-field-label__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-field-label__text">{children}</span>

      {showDot ? (
        <span
          ref={dotRef}
          className="thesa-field-label__dot"
          data-tone={dotMode}
          aria-hidden="true"
        />
      ) : null}

      {optional && !required ? (
        <span className="thesa-field-label__pill">Optional</span>
      ) : null}

      {badge ? (
        <span className="thesa-field-label__pill thesa-field-label__pill--badge">
          {badge}
        </span>
      ) : null}
    </label>
  );
}

export default FieldLabel;
