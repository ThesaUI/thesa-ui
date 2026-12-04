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
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface LinkProps extends AnchorHTMLAttributes<HTMLAnchorElement> {
  /** Real destination. The component never replaces browser navigation. */
  href: string;
  /** "inline" sits in running text with a resting underline; "standalone" is its own target. */
  variant?: "inline" | "standalone";
  /** Which way the destination lies; the trace travels that way. */
  direction?: "forward" | "back";
  /** Opens in a new tab, with an icon and an announced hint. */
  external?: boolean;
  /** Holds the trace drawn without hover or focus. */
  highlighted?: boolean;
  /** Decorative layer behind the text; it never receives pointer events. */
  effect?: ReactNode;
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
    press: ms("--motion-press", 75),
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * A real anchor whose underline behaves like a small moving path. Hover or keyboard focus draws it from
 * the text edge behind a trailing highlight, pressing compresses it, and activation sends it on towards
 * the destination. Navigation, context menu and keyboard behaviour stay native.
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
  const pressRef = useRef<HTMLSpanElement>(null);
  const lineRef = useRef<HTMLSpanElement>(null);
  const glintRef = useRef<HTMLSpanElement>(null);
  const dashRef = useRef<HTMLSpanElement>(null);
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

  // Draw or retract. CSS holds the resting look; inline styles are dropped when a run completes.
  useEffect(() => {
    const host = hostRef.current;
    const line = lineRef.current;
    const glint = glintRef.current;
    if (!host || !line || !glint || wasDrawn.current === drawn) return;
    wasDrawn.current = drawn;
    if (reducedMotion()) return;
    const t = motionTokens(host);
    const running: JSAnimation[] = [
      animate(line, {
        // An interrupted run continues from where it is.
        scaleX: line.style.transform ? (drawn ? 1 : 0) : drawn ? [0, 1] : [1, 0],
        duration: drawn ? t.reveal : t.panel,
        ease: t.easeOut,
        onComplete: () => line.style.removeProperty("transform"),
      }),
    ];
    if (drawn) {
      running.push(
        animate(glint, {
          translateX: [`${-100 * sign}%`, "0%"],
          opacity: [
            { from: 0, to: 1, duration: t.panel },
            { to: 0, duration: t.reveal },
          ],
          duration: t.reveal + t.panel,
          ease: t.easeOut,
        }),
      );
      if (iconRef.current) {
        running.push(
          animate(iconRef.current, { translateX: [-3, 0], translateY: [3, 0], duration: t.reveal, ease: t.easeOut }),
        );
      }
    }
    return () => {
      for (const animation of running) animation.cancel();
    };
  }, [drawn, sign]);

  // Press compresses the trace towards its leading edge.
  useEffect(() => {
    const host = hostRef.current;
    const track = pressRef.current;
    if (!host || !track || reducedMotion() || (!pressed && !wasPressed.current)) return;
    wasPressed.current = pressed;
    const t = motionTokens(host);
    const run = animate(track, { scaleX: pressed ? 0.88 : 1, duration: pressed ? t.press : t.panel, ease: t.easeOut });
    return () => {
      run.cancel();
    };
  }, [pressed]);

  // Activation: the trace leaves for the destination. Navigation never waits for it.
  useEffect(() => {
    const host = hostRef.current;
    const dash = dashRef.current;
    if (!host || !dash || activation === 0) return;
    const t = motionTokens(host);
    setActive(true);
    const timer = window.setTimeout(() => setActive(false), t.reveal * 1.4);
    const run = reducedMotion()
      ? null
      : animate(dash, {
          translateX: ["0%", `${180 * sign}%`],
          opacity: [
            { from: 1, to: 1, duration: t.reveal * 0.6 },
            { to: 0, duration: t.reveal * 0.6 },
          ],
          duration: t.reveal * 1.2,
          ease: t.easeOut,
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
        // Routers call preventDefault and still navigate, so the trace plays either way.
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
      <span className="thesa-link__track" aria-hidden="true">
        <span ref={pressRef} className="thesa-link__press">
          <span ref={lineRef} className="thesa-link__line" />
        </span>
        <span className="thesa-link__clip">
          <span ref={glintRef} className="thesa-link__glint" />
        </span>
        <span ref={dashRef} className="thesa-link__dash" />
      </span>
    </a>
  );
});

export default Link;
