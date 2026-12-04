"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type MouseEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type DialogState = "closed" | "opening" | "open" | "closing" | "confirmed";

export interface DialogProps {
  /** Accessible name and visible heading. */
  title: string;
  /** Short explanation, linked with aria-describedby. */
  description?: string;
  /** Body content: fields, details. */
  children?: ReactNode;
  /** Label of the built-in trigger button. Omit when you control `open` yourself. */
  trigger?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Adds a primary action. */
  confirmLabel?: string;
  /** Secondary action that closes the dialog. Defaults to "Cancel". */
  cancelLabel?: string;
  /** Runs as soon as the primary action is used. Return false to keep the dialog open. */
  onConfirm?: () => boolean | void;
  /** Whether Escape and a backdrop click close it. Defaults to true. */
  dismissible?: boolean;
  /** Renders the panel in the page flow, without modality or focus movement. For previews. */
  inline?: boolean;
  /** Decorative layer around the panel; it never receives pointer events. */
  effect?: ReactNode;
  /** Merged onto the dialog element. */
  className?: string;
}

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Durations and easing come from the THESA motion tokens on the element. */
function motionTokens(el: Element) {
  const style = getComputedStyle(el);
  const ms = (name: string, fallback: number): number => {
    const raw = style.getPropertyValue(name).trim();
    const value = parseFloat(raw);
    if (!Number.isFinite(value)) return fallback;
    return raw.endsWith("ms") ? value : value * 1000;
  };
  const points = /cubic-bezier\(([^)]+)\)/.exec(style.getPropertyValue("--ease-out"))?.[1]?.split(",").map(Number);
  return {
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * A modal dialog on the native `<dialog>` element. It unfolds from a lit seam, brings its content in
 * one part at a time, folds away on close and acknowledges the primary action. Focus is trapped by the
 * platform and returns to where it came from. Pass `effect`, such as `<DimensionalArrival />`, to put
 * a spatial layer around the panel.
 */
export function Dialog({
  title,
  description,
  children,
  trigger,
  open,
  defaultOpen = false,
  onOpenChange,
  confirmLabel,
  cancelLabel = "Cancel",
  onConfirm,
  dismissible = true,
  inline = false,
  effect,
  className,
}: DialogProps) {
  const [internal, setInternal] = useState(defaultOpen);
  const wanted = open ?? internal;
  const [phase, setPhase] = useState<DialogState>("closed");
  const dialogRef = useRef<HTMLDialogElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const seamRef = useRef<HTMLSpanElement>(null);
  const checkRef = useRef<SVGPathElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const pressedBackdrop = useRef(false);
  const confirmTimer = useRef(0);
  const confirming = useRef(false);
  const titleId = useId();
  const descriptionId = useId();

  const setOpen = useCallback(
    (next: boolean) => {
      if (open === undefined) setInternal(next);
      onOpenChange?.(next);
    },
    [open, onOpenChange],
  );

  // Opening and closing. The dialog is usable the moment it opens; the choreography only decorates it.
  useEffect(() => {
    const dialog = dialogRef.current;
    const panel = panelRef.current;
    if (!dialog || !panel) return;
    const parts = Array.from(panel.querySelectorAll<HTMLElement>("[data-part]"));
    const running: JSAnimation[] = [];
    let timer = 0;
    confirming.current = false;
    window.clearTimeout(confirmTimer.current);

    const finish = (): void => {
      if (dialog.open) {
        if (inline) dialog.removeAttribute("open");
        else dialog.close();
      }
      setPhase("closed");
      const back = triggerRef.current ?? returnRef.current;
      returnRef.current = null;
      if (!inline && back?.isConnected) back.focus();
    };

    if (wanted) {
      if (!dialog.open) {
        if (inline) dialog.setAttribute("open", "");
        else {
          returnRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
          dialog.showModal();
        }
      }
      if (reducedMotion()) {
        setPhase("open");
        return;
      }
      setPhase("opening");
      const t = motionTokens(dialog);
      running.push(
        animate(panel, {
          rotateX: [-42, 0],
          scale: [0.9, 1],
          translateY: [18, 0],
          opacity: { from: 0, to: 1, duration: t.panel },
          duration: t.reveal,
          ease: t.easeOut,
        }),
        animate(parts, {
          opacity: [0, 1],
          translateY: [10, 0],
          duration: t.panel * 1.5,
          delay: stagger(t.panel / 3, { start: t.panel }),
          ease: t.easeOut,
        }),
      );
      if (seamRef.current) {
        running.push(
          animate(seamRef.current, {
            scaleX: [0, 1],
            opacity: [
              { from: 0, to: 1, duration: t.panel },
              { to: 0.35, duration: t.reveal },
            ],
            duration: t.reveal + t.panel,
            ease: t.easeOut,
          }),
        );
      }
      timer = window.setTimeout(() => setPhase("open"), t.reveal + t.panel);
    } else {
      if (!dialog.open) return;
      if (reducedMotion()) {
        finish();
        return;
      }
      setPhase("closing");
      const t = motionTokens(dialog);
      running.push(
        animate(parts, { opacity: 0, translateY: -6, duration: t.panel * 0.6, ease: t.easeOut }),
        animate(panel, {
          rotateX: 34,
          scale: 0.9,
          translateY: 14,
          opacity: 0,
          delay: t.panel * 0.4,
          duration: t.panel,
          ease: t.easeOut,
        }),
      );
      // A timer, not onComplete: closing must finish even when frames are paused.
      timer = window.setTimeout(finish, t.panel * 1.5);
    }
    return () => {
      window.clearTimeout(timer);
      for (const animation of running) animation.revert();
    };
  }, [wanted, inline]);

  // The primary action's acknowledgement: the check draws itself.
  useEffect(() => {
    const dialog = dialogRef.current;
    const check = checkRef.current;
    if (phase !== "confirmed" || !dialog || !check || reducedMotion()) return;
    const t = motionTokens(dialog);
    const drawn = animate(check, { strokeDashoffset: [1, 0], duration: t.reveal, ease: t.easeOut });
    return () => {
      drawn.revert();
    };
  }, [phase]);

  useEffect(() => () => window.clearTimeout(confirmTimer.current), []);

  const confirm = (): void => {
    const dialog = dialogRef.current;
    if (!dialog || confirming.current || phase === "closing") return;
    if (onConfirm?.() === false) return;
    confirming.current = true;
    setPhase("confirmed");
    confirmTimer.current = window.setTimeout(() => setOpen(false), motionTokens(dialog).reveal);
  };

  const onBackdropClick = (event: MouseEvent<HTMLDialogElement>): void => {
    // A drag that started inside the panel and ended outside is not a dismissal.
    if (dismissible && !inline && pressedBackdrop.current && event.target === event.currentTarget) setOpen(false);
  };

  return (
    <>
      {trigger ? (
        <button
          ref={triggerRef}
          type="button"
          className="thesa-dialog-trigger"
          aria-haspopup="dialog"
          onClick={() => setOpen(true)}
        >
          {trigger}
        </button>
      ) : null}
      <dialog
        ref={dialogRef}
        className={cn("thesa-dialog", className)}
        data-state={phase}
        data-open={phase === "closed" || phase === "closing" ? undefined : ""}
        data-inline={inline ? "" : undefined}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onCancel={(event) => {
          event.preventDefault();
          if (dismissible) setOpen(false);
        }}
        onClose={() => {
          // The platform can close it on its own (a repeated Escape); keep React in step.
          if (wanted && !dialogRef.current?.open) setOpen(false);
        }}
        onPointerDown={(event) => {
          pressedBackdrop.current = event.target === event.currentTarget;
        }}
        onClick={onBackdropClick}
      >
        {effect ? (
          <span className="thesa-dialog__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <div ref={panelRef} className="thesa-dialog__panel">
          <span ref={seamRef} className="thesa-dialog__seam" aria-hidden="true" />
          <h2 id={titleId} className="thesa-dialog__title" data-part="">
            {title}
          </h2>
          {description ? (
            <p id={descriptionId} className="thesa-dialog__description" data-part="">
              {description}
            </p>
          ) : null}
          {children ? (
            <div className="thesa-dialog__body" data-part="">
              {children}
            </div>
          ) : null}
          <div className="thesa-dialog__actions" data-part="">
            <button type="button" className="thesa-dialog__cancel" onClick={() => setOpen(false)}>
              {cancelLabel}
            </button>
            {confirmLabel ? (
              <button type="button" className="thesa-dialog__confirm" data-dialog-confirm="" onClick={confirm}>
                <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                  <path ref={checkRef} d="M3 8.5 6.5 12 13 4.5" pathLength={1} />
                </svg>
                {confirmLabel}
              </button>
            ) : null}
          </div>
          <span className="thesa-dialog__sr" aria-live="polite">
            {phase === "confirmed" ? "Done" : ""}
          </span>
        </div>
      </dialog>
    </>
  );
}

export default Dialog;
