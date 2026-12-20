"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type InputHTMLAttributes,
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

export type ToggleSwitchSize = "sm" | "md";
export type ToggleSwitchTone = "neutral" | "success";

const TRAVEL_PX: Record<ToggleSwitchSize, number> = {
  sm: 16,
  md: 20,
};

const PRESS_OFFSET_PX: Record<ToggleSwitchSize, number> = {
  sm: 1.4,
  md: 1.8,
};

export interface ToggleSwitchProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "size"> {
  label?: ReactNode;
  description?: ReactNode;
  size?: ToggleSwitchSize;
  tone?: ToggleSwitchTone;
  onCheckedChange?: (checked: boolean) => void;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function ToggleSwitch({
  id: idProp,
  label,
  description,
  size = "md",
  tone = "neutral",
  checked,
  defaultChecked = false,
  disabled,
  className,
  effect,
  onChange,
  onCheckedChange,
  ref,
  "aria-describedby": ariaDescribedBy,
  ...rest
}: ToggleSwitchProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-ts-${autoId}`;
  const descId = `${inputId}-desc`;

  const isControlled = checked !== undefined;
  const [internalChecked, setInternalChecked] = useState<boolean>(Boolean(defaultChecked));
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const carrierRef = useRef<HTMLSpanElement | null>(null);
  const thumbRef = useRef<HTMLSpanElement | null>(null);
  const glowRef = useRef<HTMLSpanElement | null>(null);

  const slideAnimRef = useRef<JSAnimation | null>(null);
  const stretchAnimRef = useRef<JSAnimation | null>(null);
  const glowAnimRef = useRef<JSAnimation | null>(null);
  const pressSlideAnimRef = useRef<JSAnimation | null>(null);
  const pressSquishAnimRef = useRef<JSAnimation | null>(null);
  const isPressedRef = useRef(false);
  const hasMountedRef = useRef(false);

  const isChecked = isControlled ? Boolean(checked) : internalChecked;
  const isDisabled = Boolean(disabled) || fieldsetDisabled;
  const travel = TRAVEL_PX[size];
  const pressOffset = PRESS_OFFSET_PX[size];

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  // Sync <fieldset disabled> and <form> reset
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
        const next = Boolean(defaultChecked);
        setInternalChecked(next);
        onCheckedChange?.(next);
      }
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultChecked, isControlled, onCheckedChange]);

  // Spring-physics liquid thumb glide + horizontal stretch + luminous track inner glow
  useEffect(() => {
    const carrier = carrierRef.current;
    const thumb = thumbRef.current;
    const glow = glowRef.current;
    if (!carrier || !thumb) return;

    slideAnimRef.current?.cancel();
    stretchAnimRef.current?.cancel();
    glowAnimRef.current?.cancel();
    pressSlideAnimRef.current?.cancel();
    pressSquishAnimRef.current?.cancel();
    slideAnimRef.current = null;
    stretchAnimRef.current = null;
    glowAnimRef.current = null;
    pressSlideAnimRef.current = null;
    pressSquishAnimRef.current = null;
    isPressedRef.current = false;

    const targetX = isChecked ? travel : 0;

    if (!hasMountedRef.current || prefersReducedMotion()) {
      carrier.style.transform = `translate3d(${targetX}px, 0px, 0px)`;
      thumb.style.transform = "";
      if (glow) {
        glow.style.opacity = isChecked ? "1" : "0";
      }
      hasMountedRef.current = true;
      return;
    }

    slideAnimRef.current = animate(carrier, {
      translateX: targetX,
      ease: spring({ stiffness: 420, damping: 26, mass: 0.82 }),
    });

    stretchAnimRef.current = animate(thumb, {
      scaleX: [1.06, 1.36, 0.92, 1],
      scaleY: [0.96, 0.84, 1.05, 1],
      duration: 280,
      ease: "out(3)",
      onComplete: () => {
        thumb.style.transform = "";
      },
    });

    if (glow) {
      glowAnimRef.current = animate(glow, {
        opacity: isChecked ? [0, 1] : [1, 0],
        duration: isChecked ? 240 : 170,
        ease: "out(3)",
      });
    }

    return () => {
      slideAnimRef.current?.cancel();
      stretchAnimRef.current?.cancel();
      glowAnimRef.current?.cancel();
    };
  }, [isChecked, travel]);

  useEffect(() => {
    return () => {
      slideAnimRef.current?.cancel();
      stretchAnimRef.current?.cancel();
      glowAnimRef.current?.cancel();
      pressSlideAnimRef.current?.cancel();
      pressSquishAnimRef.current?.cancel();
    };
  }, []);

  // Tactile pointer-down hold compression & slight travel resistance
  const handlePointerDown = () => {
    const carrier = carrierRef.current;
    const thumb = thumbRef.current;
    if (!carrier || !thumb || isDisabled || prefersReducedMotion()) return;

    isPressedRef.current = true;
    pressSlideAnimRef.current?.cancel();
    pressSquishAnimRef.current?.cancel();

    const restX = isChecked ? travel : 0;
    const heldX = isChecked ? restX - pressOffset : restX + pressOffset;

    pressSlideAnimRef.current = animate(carrier, {
      translateX: heldX,
      ease: spring({ stiffness: 520, damping: 26 }),
    });

    pressSquishAnimRef.current = animate(thumb, {
      scaleX: 1.2,
      scaleY: 0.91,
      ease: spring({ stiffness: 540, damping: 24 }),
    });
  };

  const releasePress = () => {
    if (!isPressedRef.current) return;
    isPressedRef.current = false;
    const carrier = carrierRef.current;
    const thumb = thumbRef.current;
    if (!carrier || !thumb || prefersReducedMotion()) return;

    pressSlideAnimRef.current?.cancel();
    pressSquishAnimRef.current?.cancel();

    const restX = isChecked ? travel : 0;
    pressSlideAnimRef.current = animate(carrier, {
      translateX: restX,
      ease: spring({ stiffness: 480, damping: 26 }),
    });

    pressSquishAnimRef.current = animate(thumb, {
      scaleX: 1,
      scaleY: 1,
      ease: spring({ stiffness: 480, damping: 24 }),
      onComplete: () => {
        thumb.style.transform = "";
      },
    });
  };

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const next = event.target.checked;
    if (!isControlled) {
      setInternalChecked(next);
    }
    onChange?.(event);
    onCheckedChange?.(next);
  };

  const describedByParts: string[] = [];
  if (ariaDescribedBy) describedByParts.push(ariaDescribedBy);
  if (description) describedByParts.push(descId);

  return (
    <div
      className={cn("thesa-toggle-switch", className)}
      data-state={isChecked ? "checked" : "unchecked"}
      data-checked={isChecked ? "true" : "false"}
      data-size={size}
      data-tone={tone}
      data-disabled={isDisabled ? "true" : "false"}
    >
      <label
        className="thesa-toggle-switch__row"
        htmlFor={inputId}
        onPointerDown={handlePointerDown}
        onPointerUp={releasePress}
        onPointerLeave={releasePress}
        onPointerCancel={releasePress}
      >
        {effect ? (
          <span className="thesa-toggle-switch__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <span className="thesa-toggle-switch__control">
          <input
            {...rest}
            ref={setInputRef}
            id={inputId}
            type="checkbox"
            role="switch"
            className="thesa-toggle-switch__input"
            checked={isControlled ? isChecked : undefined}
            defaultChecked={!isControlled ? defaultChecked : undefined}
            disabled={disabled}
            aria-checked={isChecked}
            aria-describedby={describedByParts.length > 0 ? describedByParts.join(" ") : undefined}
            onChange={handleChange}
          />

          <span className="thesa-toggle-switch__track" aria-hidden="true">
            <span ref={glowRef} className="thesa-toggle-switch__glow" />
            <span ref={carrierRef} className="thesa-toggle-switch__thumb-carrier">
              <span ref={thumbRef} className="thesa-toggle-switch__thumb" />
            </span>
          </span>
        </span>

        {label || description ? (
          <span className="thesa-toggle-switch__copy">
            {label ? <span className="thesa-toggle-switch__label">{label}</span> : null}
            {description ? (
              <span id={descId} className="thesa-toggle-switch__description">
                {description}
              </span>
            ) : null}
          </span>
        ) : null}
      </label>
    </div>
  );
}

export default ToggleSwitch;
