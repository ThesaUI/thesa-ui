"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type AnchorHTMLAttributes,
  type ReactNode,
} from "react";
import { animate, cubicBezier, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Real destination. The component never replaces browser navigation. */
  href: string;
  /** "inline" sits in running text as a sculpted tonal highlight pill; "standalone" is its own pill target. */
  variant?: "inline" | "standalone";
  /** Which way the destination lies; the diagonal sheen and icon motion travel that way. */
  direction?: "forward" | "back";
  /** Opens in a new tab, with a directional spring icon and an announced hint. */
  external?: boolean;
  /** Holds the highlighted pill state without hover or focus. */
  highlighted?: boolean;
  /** Decorative layer behind the text; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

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
    press: ms("--motion-press", 75),
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * A real anchor rendered as a sculpted luminous highlight pill — inline or standalone — with a silky
 * diagonal sheen sweep on hover, a crisp directional spring icon, and tactile press compression.
 * Navigation, context menu and keyboard behaviour stay native.
 */
export const Link = forwardRef<HTMLAnchorElement, LinkProps>(function Link(
  {
    variant = "inline",
    direction = "forward",
    external = false,
    highlighted = false,
    effect,
    className,
    children,
    target,
    rel,
    onClick,
    onPointerEnter,
    onPointerLeave,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onKeyDown,
    onKeyUp,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const hostRef = useRef<HTMLAnchorElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement>(null);
  const iconRef = useRef<SVGSVGElement>(null);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [activation, setActivation] = useState(0);
  const [active, setActive] = useState(false);

  const drawn = hovered || focused || highlighted;
  const wasDrawn = useRef(false);
  const wasPressed = useRef(false);
  const sign = direction === "back" ? -1 : 1;

  const setRefs = useCallback(
    (node: HTMLAnchorElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Silky diagonal sheen sweep and directional spring icon on hover/focus.
  useEffect(() => {
    const host = hostRef.current;
    const sheen = sheenRef.current;
    if (!host || !sheen || wasDrawn.current === drawn) return;
    wasDrawn.current = drawn;
    if (reducedMotion()) return;
    const t = motionTokens(host);
    const running: JSAnimation[] = [];

    if (drawn) {
      running.push(
        animate(sheen, {
          translateX: [`${-115 * sign}%`, `${115 * sign}%`],
          opacity: [
            { from: 0, to: 1, duration: t.panel * 0.7 },
            { to: 0, duration: t.reveal * 0.9 },
          ],
          duration: t.reveal * 1.15,
          ease: t.easeOut,
          onComplete: () => {
            sheen.style.removeProperty("transform");
            sheen.style.removeProperty("opacity");
          },
        }),
      );
      if (iconRef.current) {
        running.push(
          animate(iconRef.current, {
            translateX: [0, sign * 2],
            translateY: [0, -2],
            ease: spring({ stiffness: 460, damping: 22, mass: 0.76 }),
          }),
        );
      }
    } else if (iconRef.current) {
      const icon = iconRef.current;
      running.push(
        animate(icon, {
          translateX: 0,
          translateY: 0,
          ease: spring({ stiffness: 420, damping: 26, mass: 0.8 }),
          onComplete: () => icon.style.removeProperty("transform"),
        }),
      );
    }

    return () => {
      for (const animation of running) animation.cancel();
    };
  }, [drawn, sign]);

  // Tactile press compression with spring release.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion() || (!pressed && !wasPressed.current)) return;
    wasPressed.current = pressed;
    const t = motionTokens(host);
    const run = animate(host, {
      scale: pressed ? 0.965 : 1,
      ...(pressed ? { duration: t.press, ease: t.easeOut } : { ease: spring({ stiffness: 480, damping: 26, mass: 0.78 }) }),
      onComplete: () => {
        if (!pressed) host.style.removeProperty("transform");
      },
    });
    return () => {
      run.cancel();
    };
  }, [pressed]);

  // Activation: brisk luminous sheen pulse towards the destination. Navigation never waits for it.
  useEffect(() => {
    const host = hostRef.current;
    const sheen = sheenRef.current;
    if (!host || !sheen || activation === 0) return;
    const t = motionTokens(host);
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), t.reveal);
    const run = reducedMotion()
      ? null
      : animate(sheen, {
          translateX: [`${-110 * sign}%`, `${120 * sign}%`],
          opacity: [
            { from: 0.25, to: 1, duration: t.press * 1.4 },
            { to: 0, duration: t.panel * 1.6 },
          ],
          duration: t.panel * 2.2,
          ease: t.easeOut,
          onComplete: () => {
            sheen.style.removeProperty("transform");
            sheen.style.removeProperty("opacity");
          },
        });
    return () => {
      window.clearTimeout(timer);
      run?.revert();
    };
  }, [activation, sign]);

  return (
    <a
      {...props}
      ref={setRefs}
      target={target ?? (external ? "_blank" : undefined)}
      rel={rel ?? (external ? "noopener noreferrer" : undefined)}
      className={cn("thesa-link", className)}
      data-variant={variant}
      data-direction={direction}
      data-external={external ? "" : undefined}
      data-state={active ? "active" : "idle"}
      data-hover={drawn ? "" : undefined}
      data-pressed={pressed ? "" : undefined}
      onClick={(event) => {
        onClick?.(event);
        // Routers call preventDefault and still navigate, so the sheen pulse plays either way.
        setActivation((n) => n + 1);
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (event.pointerType !== "touch") setHovered(true);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        setHovered(false);
        setPressed(false);
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (event.button === 0) setPressed(true);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        setPressed(false);
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        setPressed(false);
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        // Links activate on Enter only; Space scrolls the page.
        if (event.key === "Enter" && !event.repeat) setPressed(true);
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event);
        setPressed(false);
      }}
      onFocus={(event) => {
        onFocus?.(event);
        setFocused(event.currentTarget.matches(":focus-visible"));
      }}
      onBlur={(event) => {
        onBlur?.(event);
        setFocused(false);
        setPressed(false);
      }}
    >
      {effect ? (
        <span className="thesa-link__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span className="thesa-link__sheen-clip" aria-hidden="true">
        <span ref={sheenRef} className="thesa-link__sheen" />
      </span>
      <span className="thesa-link__content">
        {children}
        {external ? (
          <>
            <svg ref={iconRef} className="thesa-link__icon" viewBox="0 0 12 12" aria-hidden="true" focusable="false">
              <path d="M3 9 9 3M4 3h5v5" />
            </svg>
            <span className="thesa-link__sr"> (opens in a new tab)</span>
          </>
        ) : null}
      </span>
    </a>
  );
});

export default Link;
