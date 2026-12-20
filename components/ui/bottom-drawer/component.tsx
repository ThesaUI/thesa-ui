"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent as ReactPointerEvent,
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
    (ref as { current: T | null }).current = value;
  }
}

const DISMISS_THRESHOLD_PX = 72;

export interface BottomDrawerProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  footer?: ReactNode;
  children?: ReactNode;
  inlinePreview?: boolean;
  closeLabel?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLElement>;
}

export function BottomDrawer({
  open,
  onOpenChange,
  title,
  description,
  footer,
  children,
  inlinePreview = false,
  closeLabel = "Close drawer",
  effect,
  className,
  ref,
  ...rest
}: BottomDrawerProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;

  const [dragging, setDragging] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const sheetRef = useRef<HTMLDivElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);
  const dragStartYRef = useRef<number | null>(null);
  const dragOffsetRef = useRef<number>(0);

  const cancelAnims = useCallback(() => {
    animsRef.current.forEach((a) => a.cancel());
    animsRef.current = [];
  }, []);

  const restoreFocus = useCallback(() => {
    const prev = prevFocusRef.current;
    prevFocusRef.current = null;
    if (prev && prev.isConnected) {
      prev.focus();
    }
  }, []);

  const animateOpen = useCallback(() => {
    const backdrop = backdropRef.current;
    const sheet = sheetRef.current;
    cancelAnims();

    if (prefersReducedMotion()) {
      if (backdrop) backdrop.style.opacity = "1";
      if (sheet) {
        sheet.style.transform = "";
        sheet.style.opacity = "1";
      }
      return;
    }

    if (backdrop) {
      animsRef.current.push(
        animate(backdrop, {
          opacity: [0, 1],
          duration: 210,
          ease: "out(3)",
        }),
      );
    }

    if (sheet) {
      animsRef.current.push(
        animate(sheet, {
          translateY: ["104%", "0%"],
          opacity: [0.4, 1],
          duration: 260,
          ease: "out(4)",
          onComplete: () => {
            sheet.style.transform = "";
            sheet.style.opacity = "";
          },
        }),
      );
    }
  }, [cancelAnims]);

  const animateClose = useCallback(
    (fromPx = 0, onDone?: () => void) => {
      const backdrop = backdropRef.current;
      const sheet = sheetRef.current;
      cancelAnims();

      if (prefersReducedMotion()) {
        if (backdrop) backdrop.style.opacity = "0";
        if (sheet) {
          sheet.style.transform = "translate3d(0, 106%, 0)";
          sheet.style.opacity = "0";
        }
        onDone?.();
        return;
      }

      if (backdrop) {
        animsRef.current.push(
          animate(backdrop, {
            opacity: 0,
            duration: 180,
            ease: "out(2)",
          }),
        );
      }

      if (sheet) {
        animsRef.current.push(
          animate(sheet, {
            translateY: [fromPx > 0 ? `${fromPx}px` : "0%", "106%"],
            opacity: [1, 0.2],
            duration: 210,
            ease: "in(2)",
            onComplete: () => {
              onDone?.();
            },
          }),
        );
      } else {
        onDone?.();
      }
    },
    [cancelAnims],
  );

  // Sync native <dialog> or inline preview stage with `open`
  useEffect(() => {
    if (inlinePreview) {
      if (open) {
        animateOpen();
      } else {
        animateClose(0);
      }
      return () => {
        cancelAnims();
      };
    }

    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (document.activeElement instanceof HTMLElement) {
        prevFocusRef.current = document.activeElement;
      }
      if (!dialog.open) {
        dialog.showModal();
      }
      animateOpen();
    } else if (dialog.open) {
      animateClose(0, () => {
        if (dialog.open) dialog.close();
        restoreFocus();
      });
    }

    return () => {
      cancelAnims();
    };
  }, [animateClose, animateOpen, cancelAnims, inlinePreview, open, restoreFocus]);

  const requestDismiss = useCallback(() => {
    onOpenChange?.(false);
  }, [onOpenChange]);

  const handleDragStart = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (!open || event.button !== 0) return;
    cancelAnims();
    dragStartYRef.current = event.clientY;
    dragOffsetRef.current = 0;
    setDragging(true);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;
    if (!sheet) return;

    const rawDelta = event.clientY - dragStartYRef.current;
    const clampedDelta =
      rawDelta < 0 ? Math.max(-18, Math.round(rawDelta * 0.18)) : Math.round(rawDelta);

    dragOffsetRef.current = clampedDelta;
    sheet.style.transform = `translate3d(0, ${clampedDelta}px, 0)`;

    if (backdrop && clampedDelta > 0) {
      const progress = Math.min(1, clampedDelta / 220);
      backdrop.style.opacity = String(Math.max(0.15, 1 - progress * 0.75));
    }
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (dragStartYRef.current === null) return;
    const dy = dragOffsetRef.current;
    dragStartYRef.current = null;
    dragOffsetRef.current = 0;
    setDragging(false);

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    const sheet = sheetRef.current;
    const backdrop = backdropRef.current;

    if (dy > DISMISS_THRESHOLD_PX) {
      if (inlinePreview) {
        animateClose(dy, () => {
          requestDismiss();
        });
      } else {
        requestDismiss();
      }
      return;
    }

    // Elastic spring back to resting position
    if (prefersReducedMotion()) {
      if (sheet) sheet.style.transform = "";
      if (backdrop) backdrop.style.opacity = "1";
      return;
    }

    if (backdrop) {
      animsRef.current.push(
        animate(backdrop, {
          opacity: 1,
          duration: 180,
          ease: "out(2)",
        }),
      );
    }

    if (sheet) {
      animsRef.current.push(
        animate(sheet, {
          translateY: [dy, 0],
          ease: spring({ stiffness: 460, damping: 26, mass: 0.8 }),
          onComplete: () => {
            sheet.style.transform = "";
          },
        }),
      );
    }
  };

  const sheetMarkup = (
    <>
      <div
        ref={backdropRef}
        className="thesa-bottom-drawer__backdrop"
        aria-hidden="true"
        onClick={requestDismiss}
      />

      <div
        ref={sheetRef}
        className="thesa-bottom-drawer__sheet"
        data-dragging={dragging ? "true" : "false"}
      >
        {effect ? (
          <span className="thesa-bottom-drawer__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div
          className="thesa-bottom-drawer__handle-zone"
          onPointerDown={handleDragStart}
          onPointerMove={handleDragMove}
          onPointerUp={finishDrag}
          onPointerCancel={finishDrag}
        >
          <span className="thesa-bottom-drawer__grabber" aria-hidden="true" />
        </div>

        <div className="thesa-bottom-drawer__header">
          <div className="thesa-bottom-drawer__headings">
            <h2 id={titleId} className="thesa-bottom-drawer__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="thesa-bottom-drawer__description">
                {description}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            className="thesa-bottom-drawer__close"
            aria-label={closeLabel}
            onClick={requestDismiss}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              aria-hidden="true"
            >
              <path d="M3.5 3.5L10.5 10.5" />
              <path d="M10.5 3.5L3.5 10.5" />
            </svg>
          </button>
        </div>

        <div className="thesa-bottom-drawer__body">{children}</div>

        {footer ? <div className="thesa-bottom-drawer__footer">{footer}</div> : null}
      </div>
    </>
  );

  if (inlinePreview) {
    return (
      <div
        ref={(node) => assignRef(ref, node)}
        role="region"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        data-inline="true"
        data-open={open ? "true" : "false"}
        data-state={open ? "open" : "closed"}
        className={cn("thesa-bottom-drawer", "thesa-bottom-drawer--inline", className)}
        {...rest}
      >
        <div className="thesa-bottom-drawer__stage-chrome" aria-hidden="true">
          <span className="thesa-bottom-drawer__stage-notch" />
        </div>
        {sheetMarkup}
      </div>
    );
  }

  return (
    <dialog
      ref={(node) => {
        dialogRef.current = node;
        assignRef(ref, node);
      }}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      data-inline="false"
      data-open={open ? "true" : "false"}
      data-state={open ? "open" : "closed"}
      className={cn("thesa-bottom-drawer", className)}
      onCancel={(event) => {
        event.preventDefault();
        requestDismiss();
      }}
      {...rest}
    >
      {sheetMarkup}
    </dialog>
  );
}

export default BottomDrawer;
