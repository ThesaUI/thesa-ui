"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** "interactive" adds the tilt, edge light and press response. Defaults to "default", a still surface. */
  variant?: "default" | "interactive";
  /** Decorative layer around the surface; it never receives pointer events. */
  effect?: ReactNode;
}

/** Degrees at the very edge of the card; small enough that text stays easy to read. */
const MAX_TILT = 3.5;
const CONTROLS = "a, button, input, select, textarea, label, summary, [tabindex]";

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const clamp = (v: number): number => Math.max(-1, Math.min(1, v));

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

/** Where the middle of the corner nearest to (x, y), y down, sits on the outline: 0..100 clockwise. */
function cornerAt(host: HTMLElement, x: number, y: number): number {
  const w = host.offsetWidth;
  const h = host.offsetHeight;
  const r = Math.min(parseFloat(getComputedStyle(host).borderTopLeftRadius) || 0, w / 2, h / 2);
  const top = w - 2 * r;
  const side = h - 2 * r;
  const arc = (Math.PI / 2) * r;
  const total = 2 * top + 2 * side + 4 * arc || 1;
  let d: number;
  if (y < 0) d = x >= 0 ? top + arc / 2 : 2 * top + 2 * side + 3.5 * arc;
  else d = x >= 0 ? top + side + 1.5 * arc : 2 * top + side + 2.5 * arc;
  return (d / total) * 100;
}

/**
 * A surface that behaves like a small physical object. As `variant="interactive"` it tilts a few
 * degrees towards a mouse or pen, runs an edge light to the nearest corner and compresses when its
 * surface is pressed. Footer items and anything marked `data-card-stagger` arrive one after another
 * the first time the card is seen. The card itself is never a click target: put links and buttons
 * inside it. Touch and reduced motion get a still card.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  {
    variant = "default",
    effect,
    className,
    children,
    onPointerEnter,
    onPointerMove,
    onPointerLeave,
    onPointerDown,
    onPointerUp,
    onPointerCancel,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const lightRef = useRef<SVGSVGElement>(null);
  const pose = useRef({ rx: 0, ry: 0 });
  const lamp = useRef({ at: 0, opacity: 0 });
  const squeeze = useRef({ scale: 1 });
  const tiltRef = useRef<JSAnimation | null>(null);
  const lampRef = useRef<JSAnimation | null>(null);
  const pressRef = useRef<JSAnimation | null>(null);
  const wasPressed = useRef(false);
  const lampTarget = useRef<number | null>(null);
  const [held, setHeld] = useState(false);

  const interactive = variant === "interactive";
  const pressed = held && interactive;

  const setRefs = useCallback(
    (node: HTMLDivElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const writePose = (): void => {
    const host = hostRef.current;
    if (!host) return;
    const { rx, ry } = pose.current;
    // At rest the properties are removed, so text is rasterised flat and sharp.
    if (Math.abs(rx) < 0.01 && Math.abs(ry) < 0.01) {
      host.style.removeProperty("--card-rx");
      host.style.removeProperty("--card-ry");
    } else {
      host.style.setProperty("--card-rx", `${rx.toFixed(3)}deg`);
      host.style.setProperty("--card-ry", `${ry.toFixed(3)}deg`);
    }
  };

  const writeLamp = (): void => {
    const light = lightRef.current;
    if (!light) return;
    light.style.setProperty("--card-light-at", lamp.current.at.toFixed(2));
    light.style.opacity = lamp.current.opacity.toFixed(3);
  };

  const tilt = (rx: number, ry: number, settle = false): void => {
    const host = hostRef.current;
    if (!host) return;
    const t = motionTokens(host);
    tiltRef.current?.cancel();
    tiltRef.current = animate(pose.current, {
      rx,
      ry,
      duration: settle ? t.reveal : t.panel,
      ease: t.easeOut,
      onUpdate: writePose,
      onComplete: writePose,
    });
  };

  /** Runs the edge light the short way round to the corner nearest the point; null puts it out. */
  const light = (point: { x: number; y: number } | null): void => {
    const host = hostRef.current;
    if (!host) return;
    const t = motionTokens(host);
    let at = lamp.current.at;
    if (point) {
      const corner = cornerAt(host, point.x, point.y);
      if (lampTarget.current === corner) return;
      lampTarget.current = corner;
      // Starting from dark, the light enters from a quarter turn behind the corner.
      if (lamp.current.opacity < 0.05) lamp.current.at = corner - 25;
      at = lamp.current.at + ((((corner - lamp.current.at) % 100) + 150) % 100) - 50;
    } else {
      lampTarget.current = null;
    }
    lampRef.current?.cancel();
    lampRef.current = animate(lamp.current, {
      at,
      opacity: point ? 1 : 0,
      duration: t.reveal,
      ease: t.easeOut,
      onUpdate: writeLamp,
    });
  };

  const follow = (event: PointerEvent<HTMLDivElement>): void => {
    if (!interactive || event.pointerType === "touch" || reducedMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const x = clamp(((event.clientX - box.left) / box.width) * 2 - 1);
    const y = clamp(((event.clientY - box.top) / box.height) * 2 - 1);
    tilt(-y * MAX_TILT, x * MAX_TILT);
    light({ x, y });
  };

  // Press: quick compression, elastic return.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion() || (!pressed && !wasPressed.current)) return;
    wasPressed.current = pressed;
    const t = motionTokens(host);
    const write = (): void => host.style.setProperty("--card-scale", squeeze.current.scale.toFixed(4));
    pressRef.current?.cancel();
    pressRef.current = animate(squeeze.current, {
      scale: pressed ? 0.985 : 1,
      ...(pressed ? { duration: t.press, ease: t.easeOut } : { ease: spring({ bounce: 0.45, duration: t.reveal }) }),
      onUpdate: write,
      onComplete: () => {
        if (!pressed) host.style.removeProperty("--card-scale");
      },
    });
  }, [pressed]);

  // One-time arrival of metadata and actions. Without IntersectionObserver they are simply there.
  useLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion() || typeof IntersectionObserver === "undefined") return;
    const items = Array.from(
      host.querySelectorAll<HTMLElement>("[data-card-stagger], .thesa-card__footer > *"),
    ).filter((item) => item.closest(".thesa-card") === host);
    if (!items.length) return;
    const t = motionTokens(host);
    let arrival: JSAnimation | null = null;
    for (const item of items) item.style.opacity = "0";
    const clear = (): void => {
      for (const item of items) {
        item.style.removeProperty("opacity");
        item.style.removeProperty("transform");
      }
    };
    const watcher = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watcher.disconnect();
        arrival = animate(items, {
          opacity: [0, 1],
          translateY: [8, 0],
          delay: stagger(t.press, { start: t.press }),
          duration: t.reveal,
          ease: t.easeOut,
          onComplete: clear,
        });
      },
      { threshold: 0 },
    );
    watcher.observe(host);
    return () => {
      watcher.disconnect();
      arrival?.cancel();
      clear();
    };
  }, []);

  // Switching back to the default variant leaves a flat, dark card.
  useEffect(() => {
    if (interactive) return;
    tiltRef.current?.cancel();
    lampRef.current?.cancel();
    pose.current.rx = 0;
    pose.current.ry = 0;
    lamp.current.opacity = 0;
    lampTarget.current = null;
    writePose();
  }, [interactive]);

  useEffect(
    () => () => {
      tiltRef.current?.cancel();
      lampRef.current?.cancel();
      pressRef.current?.cancel();
    },
    [],
  );

  const release = (): void => setHeld(false);

  return (
    <div
      {...props}
      ref={setRefs}
      className={cn("thesa-card", className)}
      data-variant={variant}
      data-state="idle"
      data-pressed={pressed ? "" : undefined}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        follow(event);
      }}
      onPointerMove={(event) => {
        onPointerMove?.(event);
        follow(event);
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        release();
        if (!interactive || event.pointerType === "touch" || reducedMotion()) return;
        tilt(0, 0, true);
        light(null);
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!interactive || event.button !== 0 || event.pointerType === "touch") return;
        // Pressing a control inside the card belongs to that control, not to the surface.
        const control = (event.target as Element).closest(CONTROLS);
        if (control && control !== event.currentTarget && event.currentTarget.contains(control)) return;
        setHeld(true);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        release();
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        release();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        const target = event.target as HTMLElement;
        if (!interactive || reducedMotion() || !target.matches(":focus-visible")) return;
        // Keyboard users get the light, not the tilt.
        const box = event.currentTarget.getBoundingClientRect();
        const at = target.getBoundingClientRect();
        light({
          x: at.left + at.width / 2 - (box.left + box.width / 2),
          y: at.top + at.height / 2 - (box.top + box.height / 2),
        });
      }}
      onBlur={(event) => {
        onBlur?.(event);
        if (!interactive || event.currentTarget.contains(event.relatedTarget as Node | null)) return;
        if (!reducedMotion() && !event.currentTarget.matches(":hover")) light(null);
      }}
    >
      {effect ? (
        <div className="thesa-card__effect" aria-hidden="true">
          {effect}
        </div>
      ) : null}
      {interactive ? (
        <svg ref={lightRef} className="thesa-card__light" aria-hidden="true" focusable="false">
          <rect className="thesa-card__glow" pathLength={100} />
          <rect className="thesa-card__beam" pathLength={100} />
        </svg>
      ) : null}
      {children}
    </div>
  );
});

export const CardHeader = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardHeader(
  { className, ...props },
  ref,
) {
  return <div {...props} ref={ref} className={cn("thesa-card__header", className)} />;
});

export const CardContent = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardContent(
  { className, ...props },
  ref,
) {
  return <div {...props} ref={ref} className={cn("thesa-card__content", className)} />;
});

export const CardFooter = forwardRef<HTMLDivElement, HTMLAttributes<HTMLDivElement>>(function CardFooter(
  { className, ...props },
  ref,
) {
  return <div {...props} ref={ref} className={cn("thesa-card__footer", className)} />;
});

export default Card;
