"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  type HTMLAttributes,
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

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    (ref as { current: T | null }).current = value;
  }
}

export type SidePanelSide = "right" | "left" | "bottom";

export interface SidePanelProps extends Omit<HTMLAttributes<HTMLElement>, "title"> {
  /** Controls whether the side panel is open. */
  open: boolean;
  /** Callback invoked when the panel requests dismissal. */
  onOpenChange?: (open: boolean) => void;
  /** Viewport edge from which the floating panel glides in. */
  side?: SidePanelSide;
  /** Primary heading displayed in the drawer header. */
  title: string;
  /** Optional supporting copy below the title. */
  description?: string;
  /** Optional action bar rendered inside a soft recessed tonal bar at bottom. */
  footer?: ReactNode;
  /** Scrollable body content of the panel. */
  children?: ReactNode;
  /** Renders a self-contained inline framed stage instead of a top-layer `<dialog>`. */
  inlinePreview?: boolean;
  /** Accessible label for the close button. */
  closeLabel?: string;
  /** Optional decorative effect layer rendered behind content. */
  effect?: ReactNode;
  /** Forwarded ref to the root `<dialog>` or inline preview container. */
  ref?: Ref<HTMLElement>;
}

function getClosedTransform(side: SidePanelSide): string {
  if (side === "left") return "translate3d(-106%, 0, 0)";
  if (side === "bottom") return "translate3d(0, 106%, 0)";
  return "translate3d(106%, 0, 0)";
}

export function SidePanel({
  open,
  onOpenChange,
  side = "right",
  title,
  description,
  footer,
  children,
  inlinePreview = false,
  closeLabel = "Close panel",
  effect,
  className,
  ref,
  ...rest
}: SidePanelProps) {
  const baseId = useId();
  const titleId = `${baseId}-title`;
  const descId = `${baseId}-desc`;

  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const drawerRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLDivElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const footerRef = useRef<HTMLDivElement | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const closeIconRef = useRef<SVGSVGElement | null>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);
  const closeIconAnimRef = useRef<JSAnimation | null>(null);
  const closeBtnAnimRef = useRef<JSAnimation | null>(null);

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

  const runOpenAnimation = useCallback(() => {
    const backdrop = backdropRef.current;
    const drawer = drawerRef.current;
    const contentNodes = [headerRef.current, bodyRef.current, footerRef.current].filter(
      (node): node is HTMLDivElement => node !== null,
    );

    cancelAnims();

    if (prefersReducedMotion()) {
      if (backdrop) backdrop.style.opacity = "1";
      if (drawer) {
        drawer.style.transform = "";
        drawer.style.opacity = "1";
      }
      contentNodes.forEach((node) => {
        node.style.opacity = "1";
        node.style.transform = "";
      });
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

    if (drawer) {
      // Fast ease-out slide-in from screen side
      if (side === "bottom") {
        animsRef.current.push(
          animate(drawer, {
            translateX: 0,
            translateY: ["106%", "0%"],
            opacity: [0.35, 1],
            duration: 240,
            ease: "out(4)",
            onComplete: () => {
              drawer.style.transform = "";
            },
          }),
        );
      } else {
        const startX = side === "left" ? "-106%" : "106%";
        animsRef.current.push(
          animate(drawer, {
            translateX: [startX, "0%"],
            translateY: 0,
            opacity: [0.35, 1],
            duration: 240,
            ease: "out(4)",
            onComplete: () => {
              drawer.style.transform = "";
            },
          }),
        );
      }
    }

    if (contentNodes.length > 0) {
      animsRef.current.push(
        animate(contentNodes, {
          translateY: [8, 0],
          opacity: [0, 1],
          delay: stagger(44, { start: 50 }),
          duration: 230,
          ease: "out(3)",
          onComplete: () => {
            contentNodes.forEach((node) => {
              node.style.transform = "";
            });
          },
        }),
      );
    }
  }, [cancelAnims, side]);

  const runCloseAnimation = useCallback(
    (onDone: () => void) => {
      const backdrop = backdropRef.current;
      const drawer = drawerRef.current;

      cancelAnims();

      if (prefersReducedMotion() || !drawer) {
        if (backdrop) backdrop.style.opacity = "0";
        if (drawer) {
          drawer.style.transform = getClosedTransform(side);
          drawer.style.opacity = "0";
        }
        onDone();
        return;
      }

      if (backdrop) {
        animsRef.current.push(
          animate(backdrop, {
            opacity: 0,
            duration: 155,
            ease: "out(3)",
          }),
        );
      }

      if (side === "bottom") {
        animsRef.current.push(
          animate(drawer, {
            translateY: "106%",
            opacity: 0,
            duration: 165,
            ease: "out(3)",
            onComplete: onDone,
          }),
        );
      } else {
        const endX = side === "left" ? "-106%" : "106%";
        animsRef.current.push(
          animate(drawer, {
            translateX: endX,
            opacity: 0,
            duration: 165,
            ease: "out(3)",
            onComplete: onDone,
          }),
        );
      }
    },
    [cancelAnims, side],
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
  }, [open, side, inlinePreview, runOpenAnimation, runCloseAnimation, restoreFocus]);

  useEffect(() => {
    return () => {
      cancelAnims();
      closeIconAnimRef.current?.cancel();
      closeBtnAnimRef.current?.cancel();
    };
  }, [cancelAnims]);

  const animateCloseIcon = (rotateDeg: number, btnScale: number) => {
    if (prefersReducedMotion()) return;
    if (closeIconRef.current) {
      closeIconAnimRef.current?.cancel();
      closeIconAnimRef.current = animate(closeIconRef.current, {
        rotate: rotateDeg,
        ease: spring({ stiffness: 430, damping: 23, mass: 0.7 }),
      });
    }
    if (closeBtnRef.current) {
      closeBtnAnimRef.current?.cancel();
      closeBtnAnimRef.current = animate(closeBtnRef.current, {
        scale: btnScale,
        ease: spring({ stiffness: 500, damping: 24, mass: 0.7 }),
      });
    }
  };

  const panelBody = (
    <>
      <div
        ref={backdropRef}
        className="thesa-side-panel__backdrop"
        aria-hidden="true"
        onClick={() => onOpenChange?.(false)}
      />

      <div
        ref={drawerRef}
        className={cn("thesa-side-panel__drawer", `thesa-side-panel__drawer--${side}`)}
      >
        {effect ? (
          <span className="thesa-side-panel__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}

        <div ref={headerRef} className="thesa-side-panel__header">
          <div className="thesa-side-panel__heading">
            <h2 id={titleId} className="thesa-side-panel__title">
              {title}
            </h2>
            {description ? (
              <p id={descId} className="thesa-side-panel__description">
                {description}
              </p>
            ) : null}
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="thesa-side-panel__close"
            aria-label={closeLabel}
            tabIndex={inlinePreview ? -1 : 0}
            onPointerEnter={() => animateCloseIcon(90, 1.07)}
            onPointerLeave={() => animateCloseIcon(0, 1)}
            onPointerDown={() => animateCloseIcon(90, 0.88)}
            onPointerUp={() => animateCloseIcon(90, 1.05)}
            onPointerCancel={() => animateCloseIcon(0, 1)}
            onClick={() => onOpenChange?.(false)}
          >
            <svg
              ref={closeIconRef}
              className="thesa-side-panel__close-icon"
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
          <div ref={bodyRef} className="thesa-side-panel__body">
            {children}
          </div>
        ) : null}

        {footer ? (
          <div ref={footerRef} className="thesa-side-panel__footer">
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
        data-side={side}
        data-preview="inline"
        className={cn("thesa-side-panel", "thesa-side-panel--inline", className)}
        {...rest}
      >
        {panelBody}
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
      data-side={side}
      className={cn("thesa-side-panel", className)}
      onCancel={(e) => {
        e.preventDefault();
        onOpenChange?.(false);
      }}
      {...rest}
    >
      {panelBody}
    </dialog>
  );
}

export default SidePanel;
