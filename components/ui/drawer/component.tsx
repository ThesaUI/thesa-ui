"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type DialogHTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type DrawerSide = "left" | "right" | "top" | "bottom";
type Phase = "closed" | "open" | "closing";

export interface DrawerProps extends Omit<DialogHTMLAttributes<HTMLDialogElement>, "open" | "title"> {
  /** Accessible name of the panel, shown as its heading. */
  title: ReactNode;
  /** Supporting text under the heading. */
  description?: ReactNode;
  /** Content of the built-in trigger button. Omit it to drive the drawer with `open` only. */
  trigger?: ReactNode;
  /** Actions pinned to the far end of the panel. */
  footer?: ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Edge the panel slides from. Defaults to "right". */
  side?: DrawerSide;
  /** Becomes a bottom sheet on viewports up to 640px. */
  sheetOnMobile?: boolean;
  /** Modal blocks the page, dims it and locks scrolling. Defaults to true. */
  modal?: boolean;
  /** Moves focus into the panel when it opens. Defaults to true. */
  focusOnOpen?: boolean;
  /** Decorative layer behind the panel; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reducedMotion === "true");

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

const axisOf = (side: DrawerSide) => (side === "left" || side === "right" ? "x" : "y");
const signOf = (side: DrawerSide) => (side === "right" || side === "bottom" ? 1 : -1);
const sizeOf = (el: HTMLElement, side: DrawerSide) => (axisOf(side) === "x" ? el.offsetWidth : el.offsetHeight);
/** Anime.js parameters that move the panel between two distances (px) towards its own edge. */
const slide = (side: DrawerSide, from: number, to: number): Record<string, number[]> => {
  const range = [from * signOf(side), to * signOf(side)];
  return axisOf(side) === "x" ? { translateX: range } : { translateY: range };
};

/**
 * A side or bottom panel on the native `<dialog>`. It slides from its edge, reveals its sections in
 * sequence, can be dragged back to dismiss by its header, closes on Escape and returns focus. Pass
 * `effect` to put a visual layer, such as `<SpatialSlide />`, behind the panel.
 */
export function Drawer({
  title,
  description,
  trigger,
  footer,
  open: openProp,
  defaultOpen = false,
  onOpenChange,
  side = "right",
  sheetOnMobile = false,
  modal = true,
  focusOnOpen = true,
  effect,
  className,
  children,
  onCancel,
  onClose,
  onKeyDown,
  onClick,
  ...props
}: DrawerProps) {
  const [openState, setOpenState] = useState(defaultOpen);
  const open = openProp ?? openState;
  const [phase, setPhase] = useState<Phase>("closed");
  const [narrow, setNarrow] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const returnRef = useRef<HTMLElement | null>(null);
  const running = useRef<JSAnimation[]>([]);
  const drag = useRef<{ id: number; start: number; last: number; time: number; speed: number; offset: number } | null>(null);
  const dragOffset = useRef(0);
  const titleId = useId();
  const descriptionId = useId();
  const resolved: DrawerSide = sheetOnMobile && narrow ? "bottom" : side;
  const sideRef = useRef(resolved);
  sideRef.current = resolved;

  const setOpen = useCallback(
    (next: boolean) => {
      setOpenState(next);
      onOpenChange?.(next);
    },
    [onOpenChange],
  );

  useEffect(() => {
    if (!sheetOnMobile) return;
    const query = window.matchMedia("(max-width: 640px)");
    const sync = (): void => setNarrow(query.matches);
    sync();
    query.addEventListener("change", sync);
    return () => query.removeEventListener("change", sync);
  }, [sheetOnMobile]);

  const stop = (): void => {
    for (const animation of running.current) animation.revert();
    running.current = [];
  };

  const finishClose = (): void => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const active = document.activeElement;
    const hadFocus = dialog.contains(active) || active === document.body;
    if (dialog.open) dialog.close();
    stop();
    dialog.style.removeProperty("transform");
    setPhase("closed");
    const target = triggerRef.current ?? returnRef.current;
    if (hadFocus && focusOnOpen && target?.isConnected) target.focus({ preventScroll: true });
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const from = dragOffset.current;
    dragOffset.current = 0;
    if (open) {
      stop();
      if (!dialog.open) {
        returnRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        if (modal) dialog.showModal();
        // The attribute alone opens a non-modal dialog without stealing focus.
        else dialog.setAttribute("open", "");
        if (focusOnOpen) dialog.focus({ preventScroll: true });
      }
      setPhase("open");
      if (reducedMotion()) return;
      const t = motionTokens(dialog);
      const side = sideRef.current;
      running.current = [
        animate(dialog, {
          ...slide(side, sizeOf(dialog, side), 0),
          duration: t.reveal,
          ease: t.easeOut,
          // No transform is left behind, so text stays crisp.
          onComplete: () => dialog.style.removeProperty("transform"),
        }),
        animate(dialog.querySelectorAll<HTMLElement>("[data-drawer-section]"), {
          opacity: [0, 1],
          translateY: [12, 0],
          delay: stagger(t.panel / 3, { start: t.panel }),
          duration: t.reveal,
          ease: t.easeOut,
        }),
      ];
      return;
    }
    if (!dialog.open) return;
    stop();
    if (reducedMotion()) {
      finishClose();
      return;
    }
    setPhase("closing");
    const t = motionTokens(dialog);
    const side = sideRef.current;
    running.current = [
      animate(dialog.querySelectorAll<HTMLElement>("[data-drawer-section]"), {
        opacity: 0,
        duration: t.panel,
        ease: t.easeOut,
      }),
      animate(dialog, {
        ...slide(side, from, sizeOf(dialog, side)),
        delay: from ? 0 : t.panel / 2,
        duration: t.panel * 1.5,
        ease: t.easeOut,
        onComplete: finishClose,
      }),
    ];
    // finishClose reads refs and the current props only.
  }, [open, modal]);

  useEffect(() => {
    if (!modal || phase === "closed") return;
    const root = document.documentElement;
    const previous = root.style.overflow;
    root.style.overflow = "hidden";
    return () => {
      root.style.overflow = previous;
    };
  }, [modal, phase]);

  useEffect(() => stop, []);

  const point = (event: PointerEvent): number => (axisOf(resolved) === "x" ? event.clientX : event.clientY);

  const onDragStart = (event: PointerEvent<HTMLElement>): void => {
    const dialog = dialogRef.current;
    if (!dialog || !open || event.button !== 0 || (event.target as Element).closest("button, a, input, select, textarea")) {
      return;
    }
    stop();
    dialog.style.removeProperty("transform");
    event.currentTarget.setPointerCapture(event.pointerId);
    const at = point(event);
    drag.current = { id: event.pointerId, start: at, last: at, time: event.timeStamp, speed: 0, offset: 0 };
    dialog.setAttribute("data-dragging", "");
  };

  const onDragMove = (event: PointerEvent): void => {
    const state = drag.current;
    const dialog = dialogRef.current;
    if (!state || !dialog || state.id !== event.pointerId) return;
    const at = point(event);
    const sign = signOf(resolved);
    state.speed = ((at - state.last) * sign) / Math.max(1, event.timeStamp - state.time);
    state.last = at;
    state.time = event.timeStamp;
    state.offset = Math.max(0, (at - state.start) * sign);
    const shift = state.offset * sign;
    dialog.style.transform = axisOf(resolved) === "x" ? `translateX(${shift}px)` : `translateY(${shift}px)`;
  };

  const onDragEnd = (event: PointerEvent): void => {
    const state = drag.current;
    const dialog = dialogRef.current;
    if (!state || !dialog || state.id !== event.pointerId) return;
    drag.current = null;
    dialog.removeAttribute("data-dragging");
    const far = state.offset > sizeOf(dialog, resolved) * 0.35;
    const flick = state.speed > 0.5 && state.offset > 24;
    if (event.type === "pointerup" && (far || flick)) {
      dragOffset.current = state.offset;
      setOpen(false);
      return;
    }
    if (!state.offset) return;
    if (reducedMotion()) {
      dialog.style.removeProperty("transform");
      return;
    }
    const t = motionTokens(dialog);
    running.current = [
      animate(dialog, {
        ...slide(resolved, state.offset, 0),
        duration: t.panel,
        ease: t.easeOut,
        onComplete: () => dialog.style.removeProperty("transform"),
      }),
    ];
  };

  return (
    <>
      {trigger ? (
        <button
          ref={triggerRef}
          type="button"
          className="thesa-drawer-trigger"
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          {trigger}
        </button>
      ) : null}
      <dialog
        {...props}
        ref={dialogRef}
        className={cn("thesa-drawer", className)}
        data-side={resolved}
        data-state={phase}
        data-open={phase === "open" ? "" : undefined}
        data-modal={modal ? "" : undefined}
        tabIndex={-1}
        aria-modal={modal || undefined}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        onCancel={(event) => {
          onCancel?.(event);
          event.preventDefault();
          setOpen(false);
        }}
        onClose={(event) => {
          onClose?.(event);
          // The browser can close a dialog on its own (repeated Escape).
          if (open && !dialogRef.current?.open) {
            setPhase("closed");
            setOpen(false);
          }
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event);
          if (event.key !== "Escape" || event.defaultPrevented) return;
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
        }}
        onClick={(event) => {
          onClick?.(event);
          // A click on the backdrop targets the dialog itself.
          if (modal && event.target === event.currentTarget) setOpen(false);
        }}
      >
        {effect ? (
          <span className="thesa-drawer__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <div className="thesa-drawer__panel">
          <header
            className="thesa-drawer__header"
            data-drawer-section=""
            onPointerDown={onDragStart}
            onPointerMove={onDragMove}
            onPointerUp={onDragEnd}
            onPointerCancel={onDragEnd}
          >
            <span className="thesa-drawer__grip" aria-hidden="true" />
            <h2 id={titleId} className="thesa-drawer__title">
              {title}
            </h2>
            <button type="button" className="thesa-drawer__close" aria-label="Close panel" onClick={() => setOpen(false)}>
              <svg viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                <path d="M4 4l8 8M12 4l-8 8" />
              </svg>
            </button>
            {description ? (
              <p id={descriptionId} className="thesa-drawer__description">
                {description}
              </p>
            ) : null}
          </header>
          <div className="thesa-drawer__body" data-drawer-section="">
            {children}
          </div>
          {footer ? (
            <footer className="thesa-drawer__footer" data-drawer-section="">
              {footer}
            </footer>
          ) : null}
        </div>
      </dialog>
    </>
  );
}

export default Drawer;
