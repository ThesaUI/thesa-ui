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

const reducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reducedMotion === "true");
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;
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

/**
 * A surface that behaves like a small physical object. As `variant="interactive"` it tilts a few
 * degrees towards a mouse or pen, sweeps a soft cursor-reactive specular sheen, and compresses when
 * its surface is pressed. Footer items and anything marked `data-card-stagger` arrive one after
 * another the first time the card is seen. The card itself is never a click target: put links and
 * buttons inside it. Touch and reduced motion get a still card.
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
  const pose = useRef({ rx: 0, ry: 0 });
  const squeeze = useRef({ scale: 1 });
  const tiltRef = useRef<JSAnimation | null>(null);
  const pressRef = useRef<JSAnimation | null>(null);
  const wasPressed = useRef(false);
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

  const follow = (event: PointerEvent<HTMLDivElement>): void => {
    if (!interactive || event.pointerType === "touch" || reducedMotion()) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const rx = (event.clientX - box.left) / box.width;
    const ry = (event.clientY - box.top) / box.height;
    const host = hostRef.current;
    if (host) {
      host.style.setProperty("--card-sheen-x", `${(Math.max(0, Math.min(1, rx)) * 100).toFixed(1)}%`);
      host.style.setProperty("--card-sheen-y", `${(Math.max(0, Math.min(1, ry)) * 100).toFixed(1)}%`);
      host.dataset.sheen = "active";
    }
    const x = clamp(rx * 2 - 1);
    const y = clamp(ry * 2 - 1);
    tilt(-y * MAX_TILT, x * MAX_TILT);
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
  useIsoLayoutEffect(() => {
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

  // Switching back to the default variant leaves a flat, still card.
  useEffect(() => {
    if (interactive) return;
    tiltRef.current?.cancel();
    pose.current.rx = 0;
    pose.current.ry = 0;
    if (hostRef.current) delete hostRef.current.dataset.sheen;
    writePose();
  }, [interactive]);

  useEffect(
    () => () => {
      tiltRef.current?.cancel();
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
        if (hostRef.current) delete hostRef.current.dataset.sheen;
        if (!interactive || event.pointerType === "touch" || reducedMotion()) return;
        tilt(0, 0, true);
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
      onFocus={onFocus}
      onBlur={onBlur}
    >
      {effect ? (
        <div className="thesa-card__effect" aria-hidden="true">
          {effect}
        </div>
      ) : null}
      <span className="thesa-card__sheen" aria-hidden="true" />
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
