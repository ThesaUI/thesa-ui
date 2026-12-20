"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type PopoverCardSide = "bottom" | "top" | "left" | "right";
export type PopoverCardAlign = "start" | "center" | "end";

export interface PopoverCardProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  trigger: ReactNode;
  title?: string;
  children: ReactNode;
  footer?: ReactNode;
  side?: PopoverCardSide;
  align?: PopoverCardAlign;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  autoFocusPanel?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (!target) return;
  if (typeof target === "function") {
    target(node);
  } else {
    target.current = node;
  }
}

const SLIDE: Record<PopoverCardSide, { x: number; y: number }> = {
  bottom: { x: 0, y: -6 },
  top: { x: 0, y: 6 },
  left: { x: 6, y: 0 },
  right: { x: -6, y: 0 },
};

export function PopoverCard({
  trigger,
  title,
  children,
  footer,
  side = "bottom",
  align = "start",
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  autoFocusPanel = true,
  effect,
  className,
  ref,
  ...rest
}: PopoverCardProps) {
  const panelId = useId();
  const isControlled = controlledOpen !== undefined;
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isOpen = isControlled ? controlledOpen : internalOpen;
  const [rendered, setRendered] = useState(isOpen);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const closeIconRef = useRef<SVGSVGElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);
  const iconAnimRef = useRef<JSAnimation | null>(null);

  const setOpen = useCallback(
    (next: boolean, returnFocus: boolean) => {
      if (!isControlled) setInternalOpen(next);
      onOpenChange?.(next);
      if (!next && returnFocus) {
        triggerRef.current?.focus({ preventScroll: true });
      }
    },
    [isControlled, onOpenChange],
  );

  const cancelAnims = useCallback(() => {
    for (const a of animsRef.current) a.cancel();
    animsRef.current = [];
  }, []);

  useEffect(() => {
    if (isOpen) setRendered(true);
  }, [isOpen]);

  useEffect(() => {
    const panel = panelRef.current;
    if (!rendered || !panel) return;
    cancelAnims();

    if (isOpen) {
      if (prefersReducedMotion()) {
        panel.style.opacity = "1";
        panel.style.transform = "";
      } else {
        const from = SLIDE[side];
        animsRef.current.push(
          animate(panel, {
            opacity: [0, 1],
            scale: [0.93, 1],
            translateX: [from.x, 0],
            translateY: [from.y, 0],
            ease: spring({ stiffness: 460, damping: 27, mass: 0.82 }),
            onComplete: () => {
              panel.style.transform = "";
            },
          }),
        );
        const sheen = sheenRef.current;
        if (sheen) {
          animsRef.current.push(
            animate(sheen, {
              translateX: ["-130%", "230%"],
              opacity: [0, 0.92, 0],
              duration: 640,
              delay: 110,
              ease: "out(2)",
            }),
          );
        }
      }

      if (autoFocusPanel) {
        const frame = window.requestAnimationFrame(() => {
          panelRef.current?.focus({ preventScroll: true });
        });
        return () => window.cancelAnimationFrame(frame);
      }
      return;
    }

    if (prefersReducedMotion()) {
      setRendered(false);
      return;
    }
    const from = SLIDE[side];
    animsRef.current.push(
      animate(panel, {
        opacity: 0,
        scale: 0.96,
        translateX: from.x * 0.5,
        translateY: from.y * 0.5,
        duration: 130,
        ease: "out(2)",
        onComplete: () => setRendered(false),
      }),
    );
  }, [isOpen, rendered, side, autoFocusPanel, cancelAnims]);

  useEffect(() => {
    if (!isOpen) return;

    const onPointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (root && event.target instanceof Node && !root.contains(event.target)) {
        setOpen(false, false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false, true);
      }
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [isOpen, setOpen]);

  useEffect(() => {
    return () => {
      cancelAnims();
      iconAnimRef.current?.cancel();
    };
  }, [cancelAnims]);

  const spinCloseIcon = (active: boolean) => {
    const icon = closeIconRef.current;
    if (!icon || prefersReducedMotion()) return;
    iconAnimRef.current?.cancel();
    iconAnimRef.current = animate(icon, {
      rotate: active ? 90 : 0,
      ease: spring({ stiffness: 420, damping: 20, mass: 0.7 }),
    });
  };

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      className={cn("thesa-popover-card", className)}
      data-state={isOpen ? "open" : "closed"}
      data-side={side}
      data-align={align}
      {...rest}
    >
      <button
        ref={triggerRef}
        type="button"
        className="thesa-popover-card__trigger"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-controls={rendered ? panelId : undefined}
        onClick={() => setOpen(!isOpen, false)}
      >
        <span className="thesa-popover-card__trigger-label">{trigger}</span>
        <svg
          className="thesa-popover-card__chevron"
          width="12"
          height="12"
          viewBox="0 0 12 12"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M3 4.5L6 7.5L9 4.5"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>

      {rendered ? (
        <div className="thesa-popover-card__positioner" data-side={side} data-align={align}>
          <div
            ref={panelRef}
            id={panelId}
            role="dialog"
            aria-label={title ?? "Details"}
            tabIndex={-1}
            className="thesa-popover-card__panel"
          >
            {effect ? (
              <span className="thesa-popover-card__effect" aria-hidden="true">
                {effect}
              </span>
            ) : null}
            <span ref={sheenRef} className="thesa-popover-card__sheen" aria-hidden="true" />

            <div className="thesa-popover-card__head">
              {title ? <h3 className="thesa-popover-card__title">{title}</h3> : <span />}
              <button
                type="button"
                className="thesa-popover-card__close"
                aria-label="Close"
                onClick={() => setOpen(false, true)}
                onPointerEnter={() => spinCloseIcon(true)}
                onPointerLeave={() => spinCloseIcon(false)}
              >
                <svg
                  ref={closeIconRef}
                  viewBox="0 0 16 16"
                  width="14"
                  height="14"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M4 4l8 8M12 4l-8 8"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>

            <div className="thesa-popover-card__body">{children}</div>

            {footer ? <div className="thesa-popover-card__footer">{footer}</div> : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}

export default PopoverCard;
