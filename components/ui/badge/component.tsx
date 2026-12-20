"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type BadgeStatus = "neutral" | "success" | "warning" | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  /** Meaning of the badge; shown by color, glyph shape and screen reader text. Defaults to "neutral". */
  status?: BadgeStatus;
  /** Optional number shown after the label in a tabular slot. */
  count?: number;
  /** Decorative layer around the badge; it never receives pointer events. */
  effect?: ReactNode;
}

const GLYPHS: Record<BadgeStatus, { label: string; path: string }> = {
  neutral: { label: "", path: "M8 4.5a3.5 3.5 0 1 1 0 7 3.5 3.5 0 0 1 0-7Z" },
  success: { label: "Success: ", path: "M3 8.5 6.5 12 13 4.5" },
  warning: { label: "Warning: ", path: "M8 2.5 14 13H2L8 2.5ZM8 6.5v2.75M8 11.25v.01" },
  danger: { label: "Error: ", path: "M4 4l8 8M12 4l-8 8" },
};

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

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
 * A compact label that behaves like a small stamped object. It stamps into place with a short elastic
 * settle, a status change wipes the old material off to reveal the new one, and a new count rolls in
 * inside its own slot, which is at least three characters wide so neighbours do not move. Status is
 * carried by glyph shape and screen reader text as well as color. Pass `effect` to add a layer such
 * as `<MaterialStamp />`.
 */
export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { status = "neutral", count, effect, className, children, ...props },
  ref,
) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const wipeRef = useRef<HTMLSpanElement>(null);
  const glyphRef = useRef<SVGSVGElement>(null);
  const valueRef = useRef<HTMLSpanElement>(null);
  const ghostRef = useRef<HTMLSpanElement>(null);
  const lastStatus = useRef(status);
  const lastCount = useRef(count);

  const setRefs = useCallback(
    (node: HTMLSpanElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // Stamp in: restrained tactile settle.
  useIsoLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion()) return;
    const t = motionTokens(host);
    const stamp = animate(host, {
      scale: { from: 1.08, to: 1, ease: t.easeOut },
      rotate: { from: -2, to: 0, ease: t.easeOut },
      opacity: { from: 0, to: 1, duration: t.panel, ease: t.easeOut },
      duration: t.panel * 1.8,
      onComplete: () => {
        host.style.removeProperty("transform");
        host.style.removeProperty("opacity");
      },
    });
    return () => {
      stamp.revert();
    };
  }, []);

  // Status change: the previous material slides off and the new glyph settles in.
  useIsoLayoutEffect(() => {
    const previous = lastStatus.current;
    lastStatus.current = status;
    const host = hostRef.current;
    const wipe = wipeRef.current;
    if (previous === status || !host || !wipe || reducedMotion()) return;
    const t = motionTokens(host);
    wipe.dataset.from = previous;
    const running: JSAnimation[] = [
      animate(wipe, {
        translateX: ["0%", "115%"],
        opacity: [1, 1],
        duration: t.reveal * 0.85,
        ease: t.easeOut,
        onComplete: () => wipe.removeAttribute("style"),
      }),
    ];
    if (glyphRef.current) {
      running.push(
        animate(glyphRef.current, { scale: [1.3, 1], opacity: [0, 1], duration: t.panel * 1.6, ease: t.easeOut }),
      );
    }
    return () => {
      for (const animation of running) animation.revert();
    };
  }, [status]);

  // Count change: the old value leaves and the new one arrives, in the direction of the change.
  useIsoLayoutEffect(() => {
    const previous = lastCount.current;
    lastCount.current = count;
    const host = hostRef.current;
    const value = valueRef.current;
    const ghost = ghostRef.current;
    if (previous === count || previous === undefined || count === undefined) return;
    if (!host || !value || !ghost || reducedMotion()) return;
    const t = motionTokens(host);
    const direction = count > previous ? 1 : -1;
    ghost.textContent = String(previous);
    const running = [
      animate(value, {
        translateY: [`${direction * 1.4}em`, "0em"],
        opacity: [0, 1],
        duration: t.panel * 1.5,
        ease: t.easeOut,
      }),
      animate(ghost, {
        translateY: ["0em", `${-direction * 1.4}em`],
        opacity: [1, 0],
        duration: t.panel * 1.5,
        ease: t.easeOut,
      }),
    ];
    return () => {
      for (const animation of running) animation.revert();
      ghost.textContent = "";
    };
  }, [count]);

  const glyph = GLYPHS[status];

  return (
    <span {...props} ref={setRefs} className={cn("thesa-badge", className)} data-state={status} data-count={count}>
      {effect ? (
        <span className="thesa-badge__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span className="thesa-badge__material" aria-hidden="true">
        <span ref={wipeRef} className="thesa-badge__wipe" />
      </span>
      <svg ref={glyphRef} className="thesa-badge__glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
        <path d={glyph.path} />
      </svg>
      <span className="thesa-badge__label">
        {glyph.label ? <span className="thesa-badge__sr">{glyph.label}</span> : null}
        {children}
      </span>
      {count === undefined ? null : (
        <>
          {" "}
          <span className="thesa-badge__count" style={{ minWidth: `${Math.max(3, String(count).length)}ch` }}>
            <span ref={valueRef} className="thesa-badge__value">
              {count}
            </span>
            <span ref={ghostRef} className="thesa-badge__ghost" aria-hidden="true" />
          </span>
        </>
      )}
    </span>
  );
});

export default Badge;
