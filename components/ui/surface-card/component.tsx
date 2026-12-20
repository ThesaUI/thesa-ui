"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type SurfaceCardVariant = "default" | "elevated" | "interactive" | "recessed";

export interface SurfaceCardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: SurfaceCardVariant;
  eyebrow?: string;
  index?: string;
  title?: string;
  description?: string;
  header?: ReactNode;
  footer?: ReactNode;
  active?: boolean;
  effect?: ReactNode;
  children?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SurfaceCard({
  variant = "default",
  eyebrow,
  index,
  title,
  description,
  header,
  footer,
  active = false,
  effect,
  children,
  className,
  onClick,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onFocus,
  onBlur,
  onKeyDown,
  role,
  tabIndex,
  ref,
  ...rest
}: SurfaceCardProps) {
  const isInteractive = variant === "interactive" || Boolean(onClick);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);

  const engaged = active || hovered || focused;

  const rootRef = useRef<HTMLDivElement | null>(null);
  const glazeRef = useRef<HTMLSpanElement | null>(null);
  const borderShimmerRef = useRef<HTMLSpanElement | null>(null);
  const glazeAnimRef = useRef<JSAnimation | null>(null);
  const borderAnimRef = useRef<JSAnimation | null>(null);
  const liftAnimRef = useRef<JSAnimation | null>(null);
  const keyPressTimerRef = useRef<number | null>(null);

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref]
  );

  // Smooth cursor-tracking radial spotlight glow + perimeter luminous border shimmer via Anime.js
  useEffect(() => {
    const glaze = glazeRef.current;
    const borderShimmer = borderShimmerRef.current;

    glazeAnimRef.current?.cancel();
    glazeAnimRef.current = null;
    borderAnimRef.current?.cancel();
    borderAnimRef.current = null;

    if (prefersReducedMotion()) {
      if (glaze) glaze.style.opacity = engaged ? "1" : "0";
      if (borderShimmer) borderShimmer.style.opacity = engaged ? "1" : "0";
      return;
    }

    if (glaze) {
      glazeAnimRef.current = animate(glaze, {
        opacity: engaged ? 1 : 0,
        duration: engaged ? 210 : 260,
        ease: engaged ? "out(3)" : "out(2)",
      });
    }

    if (borderShimmer) {
      borderAnimRef.current = animate(borderShimmer, {
        opacity: engaged ? 1 : 0,
        duration: engaged ? 200 : 280,
        ease: engaged ? "out(3)" : "out(2)",
      });
    }

    return () => {
      glazeAnimRef.current?.cancel();
      borderAnimRef.current?.cancel();
    };
  }, [engaged]);

  // Subtle hover lift (-2px) & tactile spring press detent (0.985) on interactive/clickable cards
  useEffect(() => {
    const node = rootRef.current;
    if (!node || !isInteractive) return;

    liftAnimRef.current?.cancel();
    liftAnimRef.current = null;

    if (prefersReducedMotion()) {
      node.style.transform = "";
      return;
    }

    if (pressed) {
      liftAnimRef.current = animate(node, {
        scale: 0.985,
        translateY: 0,
        duration: 85,
        ease: "out(3)",
      });
    } else if (engaged) {
      liftAnimRef.current = animate(node, {
        scale: 1,
        translateY: -2,
        ease: spring({ stiffness: 430, damping: 26, mass: 0.78 }),
      });
    } else {
      liftAnimRef.current = animate(node, {
        scale: 1,
        translateY: 0,
        ease: spring({ stiffness: 390, damping: 28, mass: 0.84 }),
        onComplete: () => {
          node.style.transform = "";
        },
      });
    }

    return () => {
      liftAnimRef.current?.cancel();
    };
  }, [pressed, engaged, isInteractive]);

  useEffect(() => {
    return () => {
      if (keyPressTimerRef.current !== null) {
        window.clearTimeout(keyPressTimerRef.current);
        keyPressTimerRef.current = null;
      }
      glazeAnimRef.current?.cancel();
      borderAnimRef.current?.cancel();
      liftAnimRef.current?.cancel();
    };
  }, []);

  const updatePointerGlaze = (clientX: number, clientY: number) => {
    const node = rootRef.current;
    if (!node) return;

    const rect = node.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));

    node.style.setProperty("--glaze-x", `${xPct.toFixed(1)}%`);
    node.style.setProperty("--glaze-y", `${yPct.toFixed(1)}%`);
  };

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") {
      updatePointerGlaze(event.clientX, event.clientY);
      setHovered(true);
    }
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    if (event.pointerType === "touch") return;
    updatePointerGlaze(event.clientX, event.clientY);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    setHovered(false);
    setPressed(false);
  };

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    onPointerDown?.(event);
    if (isInteractive) {
      setPressed(true);
    }
  };

  const handlePointerUp = (event: PointerEvent<HTMLDivElement>) => {
    onPointerUp?.(event);
    if (pressed) {
      setPressed(false);
    }
  };

  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    onFocus?.(event);
    setFocused(true);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    onBlur?.(event);
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setFocused(false);
      setPressed(false);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    onKeyDown?.(event);
    if (
      isInteractive &&
      event.target === event.currentTarget &&
      (event.key === "Enter" || event.key === " ")
    ) {
      event.preventDefault();
      setPressed(true);
      if (keyPressTimerRef.current !== null) {
        window.clearTimeout(keyPressTimerRef.current);
      }
      keyPressTimerRef.current = window.setTimeout(() => {
        keyPressTimerRef.current = null;
        setPressed(false);
      }, 95);
      event.currentTarget.click();
    }
  };

  const hasMetaHeader = Boolean(header || eyebrow || index || title || description);

  return (
    <div
      ref={assignRef}
      className={cn("thesa-surface-card", className)}
      data-variant={variant}
      data-interactive={isInteractive ? "true" : "false"}
      data-active={active ? "true" : "false"}
      data-state={pressed ? "pressed" : engaged ? "active" : "idle"}
      role={isInteractive ? (role ?? "button") : role}
      tabIndex={isInteractive ? (tabIndex ?? 0) : tabIndex}
      onClick={onClick}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onFocus={handleFocus}
      onBlur={handleBlur}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {effect ? (
        <span className="thesa-surface-card__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span ref={glazeRef} className="thesa-surface-card__glaze" aria-hidden="true" />
      <span
        ref={borderShimmerRef}
        className="thesa-surface-card__border-shimmer"
        aria-hidden="true"
      />

      <div className="thesa-surface-card__inner">
        {hasMetaHeader ? (
          <div className="thesa-surface-card__header">
            {header ? (
              header
            ) : (
              <>
                {eyebrow || index ? (
                  <div className="thesa-surface-card__meta">
                    {eyebrow ? (
                      <span className="thesa-surface-card__eyebrow">{eyebrow}</span>
                    ) : (
                      <span />
                    )}
                    {index ? (
                      <span className="thesa-surface-card__index">{index}</span>
                    ) : null}
                  </div>
                ) : null}
                {title ? <h3 className="thesa-surface-card__title">{title}</h3> : null}
                {description ? (
                  <p className="thesa-surface-card__description">{description}</p>
                ) : null}
              </>
            )}
          </div>
        ) : null}

        {children ? (
          <div
            className={cn(
              "thesa-surface-card__body",
              hasMetaHeader && "thesa-surface-card__body--well"
            )}
          >
            {children}
          </div>
        ) : null}

        {footer ? <div className="thesa-surface-card__footer">{footer}</div> : null}
      </div>
    </div>
  );
}

export default SurfaceCard;
