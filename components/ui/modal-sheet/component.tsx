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
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const MOBILE_QUERY = "(max-width: 640px)";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isMobileViewport(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia(MOBILE_QUERY).matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

export type ModalSheetSize = "sm" | "md" | "lg";

export interface ModalSheetProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Controls whether the modal sheet is open. */
  open: boolean;
  /** Callback fired when the modal requests dismissal via Escape, close button, or backdrop click. */
  onOpenChange?: (open: boolean) => void;
  /** Primary dialog heading. */
  title: string;
  /** Optional supporting summary copy below the title. */
  description?: string;
  /** Horizontal width preset for the sheet. */
  size?: ModalSheetSize;
  /** Optional action bar rendered inside the recessed bottom bar. */
  footer?: ReactNode;
  /** Body content of the modal sheet. */
  children?: ReactNode;
  /** Renders a self-contained inline preview stage instead of a top-layer modal `<dialog>`. */
  inlinePreview?: boolean;
  /** Accessible label for the close button. */
  closeLabel?: string;
  /** Optional decorative effect layer rendered behind content. */
  effect?: ReactNode;
  /** Forwarded ref to the root `<dialog>` or inline preview container. */
  ref?: Ref<HTMLElement>;
}

export function ModalSheet({
  open,
  onOpenChange,
  title,
  description,
  size = "md",
  footer,
  children,
  inlinePreview = false,
  closeLabel = "Close dialog",
  effect,
  className,
  ref,
  ...rest
}: ModalSheetProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;

  const [mobileLayout, setMobileLayout] = useState(false);

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeIconRef = useRef<SVGSVGElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);
  const closeBtnAnimRef = useRef<JSAnimation | null>(null);
  const closeIconAnimRef = useRef<JSAnimation | null>(null);

  useEffect(() => {
    if (inlinePreview || typeof window === "undefined") {
      setMobileLayout(false);
      return;
    }
    const mq = window.matchMedia(MOBILE_QUERY);
    const sync = () => setMobileLayout(mq.matches);
    sync();
    mq.addEventListener("change", sync);
    return () => mq.removeEventListener("change", sync);
  }, [inlinePreview]);

  const cancelAnims = useCallback(() => {
    for (const anim of animsRef.current) {
      anim.cancel();
    }
    animsRef.current = [];
  }, []);

  const restoreFocus = useCallback(() => {
    const prev = prevFocusRef.current;
    prevFocusRef.current = null;
    if (prev && prev.isConnected) {
      prev.focus();
    }
  }, []);

  const runOpenAnimation = useCallback(() => {
    const backdrop = backdropRef.current;
    const surface = surfaceRef.current;
    const contentParts = [headerRef.current, bodyRef.current, footerRef.current].filter(
      (node): node is HTMLDivElement => node !== null,
    );

    cancelAnims();

    if (prefersReducedMotion()) {
      if (backdrop) backdrop.style.opacity = "1";
      if (surface) {
        surface.style.opacity = "1";
        surface.style.transform = "";
      }
      for (const part of contentParts) {
        part.style.opacity = "1";
        part.style.transform = "";
      }
      return;
    }

    const useMobileSheet = !inlinePreview && isMobileViewport();

    if (backdrop) {
      animsRef.current.push(
        animate(backdrop, {
          opacity: [0, 1],
          duration: 220,
          ease: "out(3)",
        }),
      );
    }

    if (surface) {
      if (useMobileSheet) {
        // Mobile viewport (<= 640px): spring slide-up from bottom
        animsRef.current.push(
          animate(surface, {
            opacity: [0, 1],
            translateY: ["100%", "0%"],
            scale: [0.98, 1],
            ease: spring({ stiffness: 360, damping: 28, mass: 0.92 }),
            onComplete: () => {
              surface.style.transform = "";
            },
          }),
        );
      } else {
        // Desktop viewport: crisp spring scale-in (0.94 -> 1) + gentle rise
        animsRef.current.push(
          animate(surface, {
            opacity: [0, 1],
            scale: [0.94, 1],
            translateY: [10, 0],
            ease: spring({ stiffness: 400, damping: 27, mass: 0.88 }),
            onComplete: () => {
              surface.style.transform = "";
            },
          }),
        );
      }
    }

    if (contentParts.length > 0) {
      animsRef.current.push(
        animate(contentParts, {
          opacity: [0, 1],
          translateY: [8, 0],
          duration: 230,
          delay: stagger(45, { start: 40 }),
          ease: "out(3)",
          onComplete: () => {
            for (const part of contentParts) {
              part.style.transform = "";
            }
          },
        }),
      );
    }
  }, [cancelAnims, inlinePreview]);

  const runCloseAnimation = useCallback(
    (onDone: () => void) => {
      const backdrop = backdropRef.current;
      const surface = surfaceRef.current;
      const useMobileSheet = !inlinePreview && isMobileViewport();

      cancelAnims();

      if (prefersReducedMotion() || !surface) {
        if (backdrop) backdrop.style.opacity = "0";
        if (surface) {
          surface.style.opacity = "0";
          surface.style.transform = useMobileSheet
            ? "translate3d(0px, 100%, 0px)"
            : "translate3d(0px, 8px, 0px) scale(0.95)";
        }
        onDone();
        return;
      }

      if (backdrop) {
        animsRef.current.push(
          animate(backdrop, {
            opacity: 0,
            duration: 150,
            ease: "out(2)",
          }),
        );
      }

      if (useMobileSheet) {
        animsRef.current.push(
          animate(surface, {
            opacity: 0,
            translateY: "100%",
            duration: 165,
            ease: "out(3)",
            onComplete: onDone,
          }),
        );
      } else {
        animsRef.current.push(
          animate(surface, {
            opacity: 0,
            scale: 0.95,
            translateY: 8,
            duration: 145,
            ease: "out(3)",
            onComplete: onDone,
          }),
        );
      }
    },
    [cancelAnims, inlinePreview],
  );

  useEffect(() => {
    if (inlinePreview) {
      if (open) {
        runOpenAnimation();
      } else {
        runCloseAnimation(() => {});
      }
      return;
    }

    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open) {
      if (!dialog.open) {
        prevFocusRef.current =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        dialog.showModal();
      }
      runOpenAnimation();

      const frameId = window.requestAnimationFrame(() => {
        if (dialog.contains(document.activeElement)) return;
        closeBtnRef.current?.focus({ preventScroll: true });
      });
      return () => window.cancelAnimationFrame(frameId);
    }

    if (dialog.open) {
      runCloseAnimation(() => {
        if (dialog.open) dialog.close();
        restoreFocus();
      });
    }
  }, [open, inlinePreview, runOpenAnimation, runCloseAnimation, restoreFocus]);

  useEffect(() => {
    return () => {
      cancelAnims();
      closeBtnAnimRef.current?.cancel();
      closeIconAnimRef.current?.cancel();
    };
  }, [cancelAnims]);

  const animateCloseHover = (hovering: boolean) => {
    if (prefersReducedMotion()) return;
    const icon = closeIconRef.current;
    const btn = closeBtnRef.current;
    if (icon) {
      closeIconAnimRef.current?.cancel();
      closeIconAnimRef.current = animate(icon, {
        rotate: hovering ? 90 : 0,
        ease: spring({ stiffness: 420, damping: 23, mass: 0.7 }),
      });
    }
    if (btn) {
      closeBtnAnimRef.current?.cancel();
      closeBtnAnimRef.current = animate(btn, {
        scale: hovering ? 1.07 : 1,
        ease: spring({ stiffness: 480, damping: 24, mass: 0.7 }),
      });
    }
  };

  const animateClosePress = (pressed: boolean) => {
    if (prefersReducedMotion()) return;
    const btn = closeBtnRef.current;
    if (!btn) return;
    closeBtnAnimRef.current?.cancel();
    closeBtnAnimRef.current = animate(btn, {
      scale: pressed ? 0.88 : 1.04,
      ease: spring({ stiffness: 520, damping: 24, mass: 0.65 }),
    });
  };

  const sheetSurface = (
    <>
      <div
        ref={backdropRef}
        className="thesa-modal-sheet__backdrop"
        aria-hidden="true"
        onClick={() => onOpenChange?.(false)}
      />

      <div
        ref={surfaceRef}
        className={cn("thesa-modal-sheet__surface", `thesa-modal-sheet__surface--${size}`)}
      >
        <span className="thesa-modal-sheet__rim" aria-hidden="true" />
        <span className="thesa-modal-sheet__grabber" aria-hidden="true" />

        {effect ? (
          <span className="thesa-modal-sheet__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div ref={headerRef} className="thesa-modal-sheet__header">
          <div className="thesa-modal-sheet__heading">
            <h2 id={titleId} className="thesa-modal-sheet__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="thesa-modal-sheet__description">
                {description}
              </p>
            ) : null}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="thesa-modal-sheet__close"
            aria-label={closeLabel}
            tabIndex={inlinePreview ? -1 : 0}
            onPointerEnter={() => animateCloseHover(true)}
            onPointerLeave={() => animateCloseHover(false)}
            onPointerDown={() => animateClosePress(true)}
            onPointerUp={() => animateClosePress(false)}
            onPointerCancel={() => animateCloseHover(false)}
            onClick={() => onOpenChange?.(false)}
          >
            <svg
              ref={closeIconRef}
              className="thesa-modal-sheet__close-icon"
              viewBox="0 0 16 16"
              width="14"
              height="14"
              fill="none"
              aria-hidden="true"
            >
              <path
                d="M4.25 4.25L11.75 11.75M11.75 4.25L4.25 11.75"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </button>
        </div>

        {children ? (
          <div ref={bodyRef} className="thesa-modal-sheet__body">
            {children}
          </div>
        ) : null}

        {footer ? (
          <div ref={footerRef} className="thesa-modal-sheet__footer">
            {footer}
          </div>
        ) : null}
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
        data-open={open ? "true" : "false"}
        data-state={open ? "open" : "closed"}
        data-size={size}
        data-layout="dialog"
        data-preview="inline"
        className={cn("thesa-modal-sheet", "thesa-modal-sheet--inline", className)}
        {...rest}
      >
        {sheetSurface}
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
      data-open={open ? "true" : "false"}
      data-state={open ? "open" : "closed"}
      data-size={size}
      data-layout={mobileLayout ? "sheet" : "dialog"}
      className={cn("thesa-modal-sheet", className)}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange?.(false);
      }}
      {...rest}
    >
      {sheetSurface}
    </dialog>
  );
}

export default ModalSheet;
