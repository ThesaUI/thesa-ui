"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type InfoTipSide = "top" | "bottom" | "left" | "right";

export interface InfoTipProps
  extends Omit<HTMLAttributes<HTMLSpanElement>, "content"> {
  content: ReactNode;
  shortcut?: string;
  side?: InfoTipSide;
  delay?: number;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  disabled?: boolean;
  effect?: ReactNode;
  children: ReactNode;
  ref?: Ref<HTMLSpanElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

/** Crisp 4px directional micro-translate offset along the trigger axis */
function getSideOffset(side: InfoTipSide): { x: number; y: number } {
  switch (side) {
    case "top":
      return { x: 0, y: 4 };
    case "bottom":
      return { x: 0, y: -4 };
    case "left":
      return { x: 4, y: 0 };
    case "right":
      return { x: -4, y: 0 };
  }
}

export function InfoTip({
  content,
  shortcut,
  side = "top",
  delay = 120,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  disabled = false,
  effect,
  children,
  className,
  onPointerEnter,
  onPointerLeave,
  onFocus,
  onBlur,
  onKeyDown,
  ref,
  ...rest
}: InfoTipProps) {
  const isControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState<boolean>(
    disabled ? false : defaultOpen
  );
  const isOpen = disabled ? false : isControlled ? controlledOpen : uncontrolledOpen;

  const [isMounted, setIsMounted] = useState<boolean>(isOpen);
  const tooltipId = useId();
  const rootRef = useRef<HTMLSpanElement | null>(null);
  const positionerRef = useRef<HTMLSpanElement | null>(null);
  const bubbleRef = useRef<HTMLSpanElement | null>(null);
  const shortcutRef = useRef<HTMLElement | null>(null);
  const openTimerRef = useRef<number | null>(null);
  const animRef = useRef<JSAnimation | null>(null);
  const shortcutAnimRef = useRef<JSAnimation | null>(null);

  const snapPositionerToInteger = useCallback(() => {
    const root = rootRef.current;
    const positioner = positionerRef.current;
    if (!root || !positioner) return;

    const rootW = root.offsetWidth;
    const rootH = root.offsetHeight;
    const posW = positioner.offsetWidth;
    const posH = positioner.offsetHeight;
    if (posW <= 0 || posH <= 0) return;

    if (side === "top" || side === "bottom") {
      positioner.style.top = "";
      positioner.style.left = `${Math.round((rootW - posW) / 2)}px`;
      positioner.style.transform = "none";
    } else {
      positioner.style.left = "";
      positioner.style.top = `${Math.round((rootH - posH) / 2)}px`;
      positioner.style.transform = "none";
    }
  }, [side]);

  const clearOpenTimer = useCallback(() => {
    if (openTimerRef.current !== null) {
      window.clearTimeout(openTimerRef.current);
      openTimerRef.current = null;
    }
  }, []);

  const setOpenState = useCallback(
    (next: boolean) => {
      if (disabled && next) return;
      if (!isControlled) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
    },
    [disabled, isControlled, onOpenChange]
  );

  const scheduleOpen = useCallback(() => {
    if (disabled) return;
    clearOpenTimer();
    if (delay <= 0) {
      setOpenState(true);
      return;
    }
    openTimerRef.current = window.setTimeout(() => {
      openTimerRef.current = null;
      setOpenState(true);
    }, delay);
  }, [clearOpenTimer, delay, disabled, setOpenState]);

  const closeImmediately = useCallback(() => {
    clearOpenTimer();
    setOpenState(false);
  }, [clearOpenTimer, setOpenState]);

  useEffect(() => {
    if (isOpen) {
      setIsMounted(true);
    }
  }, [isOpen]);

  // Snap tooltip positioner to integer pixels whenever mounted content or side changes
  useEffect(() => {
    if (!isMounted) return;
    snapPositionerToInteger();
  }, [isMounted, side, content, shortcut, snapPositionerToInteger]);

  // Feather-light delayed fade + crisp 4px micro-translate along trigger axis
  useEffect(() => {
    const bubble = bubbleRef.current;
    if (!bubble) return;

    snapPositionerToInteger();

    animRef.current?.cancel();
    animRef.current = null;
    shortcutAnimRef.current?.cancel();
    shortcutAnimRef.current = null;

    const offset = getSideOffset(side);
    const reduced = prefersReducedMotion();

    if (isOpen) {
      if (reduced) {
        bubble.style.opacity = "1";
        bubble.style.transform = "";
        if (shortcutRef.current) {
          shortcutRef.current.style.opacity = "1";
          shortcutRef.current.style.transform = "";
        }
        return;
      }

      animRef.current = animate(bubble, {
        opacity: [0, 1],
        scale: [0.975, 1],
        translateX: [offset.x, 0],
        translateY: [offset.y, 0],
        duration: 145,
        ease: "out(3)",
        onComplete: () => {
          bubble.style.transform = "";
        },
      });

      if (shortcutRef.current) {
        const shortcutEl = shortcutRef.current;
        shortcutAnimRef.current = animate(shortcutEl, {
          opacity: [0, 1],
          scale: [0.92, 1],
          duration: 145,
          delay: 25,
          ease: "out(3)",
          onComplete: () => {
            shortcutEl.style.transform = "";
          },
        });
      }
    } else if (isMounted) {
      if (reduced) {
        bubble.style.opacity = "0";
        setIsMounted(false);
        return;
      }

      animRef.current = animate(bubble, {
        opacity: 0,
        scale: 0.98,
        translateX: offset.x,
        translateY: offset.y,
        duration: 95,
        ease: "out(2)",
        onComplete: () => {
          setIsMounted(false);
        },
      });
    }

    return () => {
      animRef.current?.cancel();
      animRef.current = null;
      shortcutAnimRef.current?.cancel();
      shortcutAnimRef.current = null;
    };
  }, [isOpen, isMounted, side, snapPositionerToInteger]);

  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        closeImmediately();
      }
    };

    document.addEventListener("keydown", handleGlobalKeyDown);
    return () => {
      document.removeEventListener("keydown", handleGlobalKeyDown);
    };
  }, [isOpen, closeImmediately]);

  useEffect(() => {
    return () => {
      clearOpenTimer();
      animRef.current?.cancel();
      shortcutAnimRef.current?.cancel();
    };
  }, [clearOpenTimer]);

  const handlePointerEnter = (event: PointerEvent<HTMLSpanElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") {
      scheduleOpen();
    }
  };

  const handlePointerLeave = (event: PointerEvent<HTMLSpanElement>) => {
    onPointerLeave?.(event);
    closeImmediately();
  };

  const handleFocus = (event: FocusEvent<HTMLSpanElement>) => {
    onFocus?.(event);
    scheduleOpen();
  };

  const handleBlur = (event: FocusEvent<HTMLSpanElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      closeImmediately();
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
    onKeyDown?.(event);
    if (event.key === "Escape" && isOpen) {
      event.stopPropagation();
      closeImmediately();
    }
  };

  return (
    <span
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      className={cn("thesa-info-tip", className)}
      data-state={isOpen ? "open" : "closed"}
      data-open={isOpen ? "true" : "false"}
      data-side={side}
      data-disabled={disabled ? "true" : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {effect ? (
        <span className="thesa-info-tip__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span
        className="thesa-info-tip__trigger"
        aria-describedby={isOpen ? tooltipId : undefined}
      >
        {children}
      </span>
      {isMounted ? (
        <span
          ref={positionerRef}
          className="thesa-info-tip__positioner"
          data-side={side}
          data-state={isOpen ? "open" : "closed"}
        >
          <span
            ref={bubbleRef}
            id={tooltipId}
            role="tooltip"
            className="thesa-info-tip__bubble"
            data-side={side}
            data-state={isOpen ? "open" : "closed"}
          >
            <span className="thesa-info-tip__notch" aria-hidden="true" />
            <span className="thesa-info-tip__rim" aria-hidden="true" />
            <span className="thesa-info-tip__body">
              <span className="thesa-info-tip__content">{content}</span>
              {shortcut ? (
                <kbd ref={shortcutRef} className="thesa-info-tip__shortcut">
                  {shortcut}
                </kbd>
              ) : null}
            </span>
          </span>
        </span>
      ) : null}
    </span>
  );
}

export default InfoTip;
