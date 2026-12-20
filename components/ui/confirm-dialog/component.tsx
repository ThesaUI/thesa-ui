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
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type ConfirmDialogTone = "neutral" | "warning" | "destructive";

export interface ConfirmDialogProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  open: boolean;
  onOpenChange?: (open: boolean) => void;
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmDialogTone;
  requireText?: string;
  onConfirm?: () => void;
  inlinePreview?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLElement>;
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

function ToneGlyph({ tone }: { tone: ConfirmDialogTone }) {
  const stroke = {
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 1.6,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    className: "thesa-confirm-dialog__draw",
  };

  if (tone === "warning") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 4.5L20 18.5H4Z" {...stroke} />
        <path d="M12 10v4.2" {...stroke} />
        <path d="M12 16.8v0.2" {...stroke} />
      </svg>
    );
  }

  if (tone === "destructive") {
    return (
      <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
        <path d="M12 3.5L19 6.3v5.4c0 4.1-2.8 7.2-7 8.8-4.2-1.6-7-4.7-7-8.8V6.3Z" {...stroke} />
        <path d="M12 8.6v4" {...stroke} />
        <path d="M12 15.3v0.2" {...stroke} />
      </svg>
    );
  }

  return (
    <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" {...stroke} />
      <path d="M12 11v5" {...stroke} />
      <path d="M12 7.9v0.2" {...stroke} />
    </svg>
  );
}

export function ConfirmDialog({
  open,
  onOpenChange,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "neutral",
  requireText,
  onConfirm,
  inlinePreview = false,
  effect,
  className,
  ref,
  ...rest
}: ConfirmDialogProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;
  const [typed, setTyped] = useState("");

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const cancelRef = useRef<HTMLButtonElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);
  const haloAnimRef = useRef<JSAnimation | null>(null);
  const mountedRef = useRef(false);

  const gated = requireText !== undefined && requireText.length > 0;
  const canConfirm = !gated || typed.trim() === requireText;

  const cancelAnims = useCallback(() => {
    for (const a of animsRef.current) a.cancel();
    animsRef.current = [];
  }, []);

  const runOpen = useCallback(() => {
    cancelAnims();
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    const medallion = medallionRef.current;

    if (prefersReducedMotion()) {
      if (panel) {
        panel.style.opacity = "1";
        panel.style.transform = "";
      }
      if (backdrop) backdrop.style.opacity = "1";
      return;
    }

    const sheet = window.matchMedia("(max-width: 640px)").matches;

    if (backdrop) {
      animsRef.current.push(animate(backdrop, { opacity: [0, 1], duration: 220, ease: "out(2)" }));
    }

    if (panel) {
      const clear = () => {
        panel.style.transform = "";
      };
      animsRef.current.push(
        sheet
          ? animate(panel, {
              opacity: [0, 1],
              translateY: [36, 0],
              duration: 280,
              ease: "out(4)",
              onComplete: clear,
            })
          : animate(panel, {
              opacity: [0, 1],
              scale: [0.94, 1],
              translateY: [10, 0],
              ease: spring({ stiffness: 380, damping: 26, mass: 0.9 }),
              onComplete: clear,
            }),
      );

      const strokes = panel.querySelectorAll<SVGGeometryElement>(".thesa-confirm-dialog__draw");
      if (strokes.length > 0) {
        const drawables = createDrawable(Array.from(strokes));
        animsRef.current.push(
          animate(drawables, { draw: ["0 0", "0 1"], duration: 420, delay: 180, ease: "out(3)" }),
        );
      }
    }

    if (medallion) {
      animsRef.current.push(
        animate(medallion, {
          scale: [0.6, 1],
          opacity: [0, 1],
          delay: 90,
          ease: spring({ stiffness: 420, damping: 18, mass: 0.8 }),
          onComplete: () => {
            medallion.style.transform = "";
          },
        }),
      );
    }
  }, [cancelAnims]);

  const runClose = useCallback(
    (done?: () => void) => {
      cancelAnims();
      const panel = panelRef.current;
      const backdrop = backdropRef.current;

      if (prefersReducedMotion() || !panel) {
        if (panel) panel.style.opacity = "0";
        if (backdrop) backdrop.style.opacity = "0";
        done?.();
        return;
      }

      if (backdrop) {
        animsRef.current.push(animate(backdrop, { opacity: 0, duration: 160, ease: "out(2)" }));
      }
      animsRef.current.push(
        animate(panel, {
          opacity: 0,
          scale: 0.97,
          duration: 150,
          ease: "out(2)",
          onComplete: () => {
            panel.style.transform = "";
            done?.();
          },
        }),
      );
    },
    [cancelAnims],
  );

  useEffect(() => {
    const dialog = dialogRef.current;

    if (open) {
      setTyped("");
      if (!inlinePreview && dialog && !dialog.open) {
        prevFocusRef.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
        dialog.showModal();
      }
      runOpen();

      if (!inlinePreview) {
        const frame = window.requestAnimationFrame(() => {
          cancelRef.current?.focus({ preventScroll: true });
        });
        mountedRef.current = true;
        return () => window.cancelAnimationFrame(frame);
      }
      mountedRef.current = true;
      return;
    }

    if (!mountedRef.current) {
      mountedRef.current = true;
      return;
    }

    if (!inlinePreview && dialog?.open) {
      runClose(() => {
        if (dialog.open) dialog.close();
        prevFocusRef.current?.focus({ preventScroll: true });
      });
    } else if (inlinePreview) {
      runClose();
    }
  }, [open, inlinePreview, runOpen, runClose]);

  // Breathing halo behind the medallion while open (pauses when hidden)
  useEffect(() => {
    haloAnimRef.current?.cancel();
    haloAnimRef.current = null;
    const halo = haloRef.current;
    if (!open || !halo || prefersReducedMotion()) return;

    const loop = animate(halo, {
      scale: [0.94, 1.14],
      opacity: [0.46, 0.86],
      duration: 1900,
      ease: "inOut(2)",
      loop: true,
      alternate: true,
    });
    haloAnimRef.current = loop;

    const onVisibility = () => {
      if (document.hidden) loop.pause();
      else loop.resume();
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      loop.cancel();
      haloAnimRef.current = null;
    };
  }, [open]);

  useEffect(() => {
    return () => {
      cancelAnims();
      haloAnimRef.current?.cancel();
    };
  }, [cancelAnims]);

  const handleConfirm = () => {
    if (!canConfirm) return;
    onConfirm?.();
    onOpenChange?.(false);
  };

  const body = (
    <>
      <div
        ref={backdropRef}
        className="thesa-confirm-dialog__backdrop"
        aria-hidden="true"
        onPointerDown={() => onOpenChange?.(false)}
      />

      <div ref={panelRef} className="thesa-confirm-dialog__panel">
        {effect ? (
          <span className="thesa-confirm-dialog__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div className="thesa-confirm-dialog__head">
          <span className="thesa-confirm-dialog__medallion-wrap" aria-hidden="true">
            <span ref={haloRef} className="thesa-confirm-dialog__halo" />
            <span ref={medallionRef} className="thesa-confirm-dialog__medallion">
              <ToneGlyph tone={tone} />
            </span>
          </span>
          <div className="thesa-confirm-dialog__copy">
            <h2 id={titleId} className="thesa-confirm-dialog__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="thesa-confirm-dialog__description">
                {description}
              </p>
            ) : null}
          </div>
        </div>

        {gated ? (
          <label className="thesa-confirm-dialog__gate">
            <span className="thesa-confirm-dialog__gate-label">
              Type <strong>{requireText}</strong> to confirm
            </span>
            <input
              className="thesa-confirm-dialog__input"
              value={typed}
              onChange={(event) => setTyped(event.target.value)}
              autoComplete="off"
              spellCheck={false}
              tabIndex={inlinePreview ? -1 : 0}
            />
          </label>
        ) : null}

        <div className="thesa-confirm-dialog__tray">
          <button
            ref={cancelRef}
            type="button"
            className="thesa-confirm-dialog__btn thesa-confirm-dialog__btn--cancel"
            tabIndex={inlinePreview ? -1 : 0}
            onClick={() => onOpenChange?.(false)}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            className="thesa-confirm-dialog__btn thesa-confirm-dialog__btn--confirm"
            disabled={!canConfirm}
            tabIndex={inlinePreview ? -1 : 0}
            onClick={handleConfirm}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </>
  );

  const state = open ? "open" : "closed";

  if (inlinePreview) {
    return (
      <div
        ref={(node) => assignRef(ref, node)}
        role="alertdialog"
        aria-labelledby={titleId}
        aria-describedby={description ? descId : undefined}
        data-state={state}
        data-tone={tone}
        data-preview="inline"
        className={cn("thesa-confirm-dialog", "thesa-confirm-dialog--inline", className)}
        {...rest}
      >
        {body}
      </div>
    );
  }

  return (
    <dialog
      ref={(node) => {
        dialogRef.current = node;
        assignRef(ref, node);
      }}
      role="alertdialog"
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      data-state={state}
      data-tone={tone}
      className={cn("thesa-confirm-dialog", className)}
      onCancel={(event) => {
        event.preventDefault();
        onOpenChange?.(false);
      }}
      {...rest}
    >
      {body}
    </dialog>
  );
}

export default ConfirmDialog;
