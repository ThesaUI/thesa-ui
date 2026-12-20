"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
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

export interface ListTileProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "title" | "onClick"> {
  ref?: Ref<HTMLDivElement>;
  title: string;
  description?: string;
  leading?: ReactNode;
  trailing?: ReactNode;
  meta?: string;
  badge?: string;
  selected?: boolean;
  interactive?: boolean;
  onClick?: () => void;
  effect?: ReactNode;
}

export function ListTile({
  ref,
  title,
  description,
  leading,
  trailing,
  meta,
  badge,
  selected = false,
  interactive = true,
  onClick,
  effect,
  className,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  onPointerDown,
  onPointerUp,
  onKeyDown,
  ...rest
}: ListTileProps) {
  const [hovered, setHovered] = useState<boolean>(false);
  const [pressed, setPressed] = useState<boolean>(false);

  const hostRef = useRef<HTMLDivElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);

  const pressAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);

  const mergeRef = useCallback(
    (node: HTMLDivElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && "current" in ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref],
  );

  const sweepSheen = useCallback(() => {
    const sheen = sheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = animate(sheen, {
      translateX: ["-135%", "225%"],
      opacity: [0, 0.72, 0],
      duration: 520,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.transform = "";
        sheen.style.opacity = "0";
      },
    });
  }, []);

  const animateDetent = useCallback((isDown: boolean) => {
    const host = hostRef.current;
    if (!host || prefersReducedMotion()) return;
    pressAnimRef.current?.cancel();
    if (isDown) {
      pressAnimRef.current = animate(host, {
        scale: 0.985,
        duration: 85,
        ease: "out(2)",
      });
    } else {
      pressAnimRef.current = animate(host, {
        scale: 1,
        ease: spring({ stiffness: 520, damping: 26, mass: 0.78 }),
        onComplete: () => {
          host.style.transform = "";
        },
      });
    }
  }, []);

  useEffect(() => {
    return () => {
      pressAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      if (hostRef.current) {
        hostRef.current.style.transform = "";
      }
      if (sheenRef.current) {
        sheenRef.current.style.opacity = "0";
        sheenRef.current.style.transform = "";
      }
    };
  }, []);

  const handlePointerEnter = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (interactive) {
        setHovered(true);
        sweepSheen();
      }
      onPointerEnter?.(event);
    },
    [interactive, onPointerEnter, sweepSheen],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (interactive && hostRef.current) {
        const rect = hostRef.current.getBoundingClientRect();
        const x = Math.round(event.clientX - rect.left);
        const y = Math.round(event.clientY - rect.top);
        hostRef.current.style.setProperty("--lt-mx", `${x}px`);
        hostRef.current.style.setProperty("--lt-my", `${y}px`);
      }
      onPointerMove?.(event);
    },
    [interactive, onPointerMove],
  );

  const handlePointerLeave = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      setHovered(false);
      if (pressed) {
        setPressed(false);
        animateDetent(false);
      }
      onPointerLeave?.(event);
    },
    [animateDetent, onPointerLeave, pressed],
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (interactive && event.button === 0) {
        setPressed(true);
        animateDetent(true);
      }
      onPointerDown?.(event);
    },
    [animateDetent, interactive, onPointerDown],
  );

  const handlePointerUp = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (interactive && pressed) {
        setPressed(false);
        animateDetent(false);
      }
      onPointerUp?.(event);
    },
    [animateDetent, interactive, onPointerUp, pressed],
  );

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      onKeyDown?.(event);
      if (!interactive) return;
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        animateDetent(true);
        window.setTimeout(() => animateDetent(false), 90);
        onClick?.();
      }
    },
    [animateDetent, interactive, onClick, onKeyDown],
  );

  const tileState = pressed ? "pressed" : selected ? "selected" : hovered ? "hovered" : "idle";

  return (
    <div
      ref={mergeRef}
      role={interactive ? "button" : undefined}
      tabIndex={interactive ? 0 : undefined}
      aria-pressed={interactive && selected ? true : undefined}
      data-selected={selected ? "true" : "false"}
      data-interactive={interactive ? "true" : "false"}
      data-pressed={pressed ? "true" : "false"}
      data-state={tileState}
      className={cn("thesa-list-tile", className)}
      onClick={interactive ? onClick : undefined}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onKeyDown={handleKeyDown}
      {...rest}
    >
      {effect ? (
        <span className="thesa-list-tile__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-list-tile__glaze" aria-hidden="true" />
      <span ref={sheenRef} className="thesa-list-tile__sheen" aria-hidden="true" />

      {leading ? (
        <span className="thesa-list-tile__leading" aria-hidden="true">
          {leading}
        </span>
      ) : null}

      <span className="thesa-list-tile__body">
        <span className="thesa-list-tile__title">{title}</span>
        {description ? <span className="thesa-list-tile__description">{description}</span> : null}
      </span>

      <span className="thesa-list-tile__trailing">
        {meta ? <span className="thesa-list-tile__meta">{meta}</span> : null}
        {badge ? <span className="thesa-list-tile__badge">{badge}</span> : null}
        {trailing ? (
          trailing
        ) : interactive ? (
          <svg
            className="thesa-list-tile__chevron"
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            aria-hidden="true"
          >
            <path
              d="M6.25 4L10.25 8L6.25 12"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ) : null}
      </span>
    </div>
  );
}

export default ListTile;
