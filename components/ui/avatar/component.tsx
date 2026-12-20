"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type MouseEvent,
  type ReactNode,
} from "react";
import { animate, cubicBezier, stagger } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type AvatarPresence = "online" | "away" | "busy" | "offline";
export type AvatarSize = "sm" | "md" | "lg";

export interface AvatarProps extends Omit<HTMLAttributes<HTMLElement>, "onSelect"> {
  /** Who this is; the accessible name and the source of the initials. */
  name: string;
  /** Image URL. Without it, or when it fails, initials show. */
  src?: string;
  /** Overrides the initials derived from name. */
  initials?: string;
  /** Shown when there is no image, instead of initials. */
  fallback?: ReactNode;
  /** Presence, shown by badge shape and in the accessible name. */
  presence?: AvatarPresence;
  /** Defaults to "md". */
  size?: AvatarSize;
  /** Draws the selection ring. */
  selected?: boolean;
  /** Turns the avatar into a toggle button. */
  onSelectedChange?: (selected: boolean) => void;
  /** Decorative layer around the face; it never receives pointer events. */
  effect?: ReactNode;
}

export interface AvatarGroupProps extends HTMLAttributes<HTMLDivElement> {
  /** Accessible name of the group. */
  label: string;
}

const PRESENCE: Record<AvatarPresence, { label: string; path: string }> = {
  online: { label: "online", path: "M4.5 8.5 7 11l4.5-5.5" },
  away: { label: "away", path: "M8 4.5V8l2.5 1.75" },
  busy: { label: "busy", path: "M4.5 8h7" },
  offline: { label: "offline", path: "M5.5 5.5l5 5m0-5-5 5" },
};

const reducedMotion = (): boolean =>
  typeof window !== "undefined" &&
  (window.matchMedia("(prefers-reduced-motion: reduce)").matches ||
    document.documentElement.dataset.reducedMotion === "true");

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
    press: ms("--motion-press", 75),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

function initialsOf(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const first = words[0]?.[0] ?? "";
  const last = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : "";
  return (first + last).toUpperCase();
}

/**
 * A person or account. The image arrives through a soft mask reveal, a presence badge with its own
 * shape pulses when presence changes, and a selection ring draws closed around the face. Pass
 * `onSelectedChange` to make it a toggle button, and `effect` to add a layer such as `<OrbitHalo />`.
 */
export const Avatar = forwardRef<HTMLElement, AvatarProps>(function Avatar(
  { name, src, initials, fallback, presence, size = "md", selected, onSelectedChange, effect, className, onClick, ...props },
  ref,
) {
  const hostRef = useRef<HTMLElement | null>(null);
  const imageRef = useRef<HTMLImageElement>(null);
  const veilRef = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<SVGCircleElement>(null);
  const badgeRef = useRef<HTMLSpanElement>(null);
  const pulseRef = useRef<HTMLSpanElement>(null);
  const lastSelected = useRef(selected);
  const [loaded, setLoaded] = useState<{ src: string; ok: boolean } | null>(null);
  const result = src && loaded?.src === src ? loaded.ok : null;
  const state = !src || result === false ? "fallback" : result ? "image" : "loading";

  const setRefs = useCallback(
    (node: HTMLElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  // An image can finish before hydration, when its load event is already gone.
  useEffect(() => {
    const image = imageRef.current;
    if (src && image?.complete) setLoaded({ src, ok: image.naturalWidth > 0 });
  }, [src]);

  // Load: the veil closes to nothing while the picture settles.
  useIsoLayoutEffect(() => {
    const host = hostRef.current;
    const veil = veilRef.current;
    const image = imageRef.current;
    if (state !== "image" || !host || !veil || !image || reducedMotion()) return;
    const t = motionTokens(host);
    const running = [
      animate(veil, { scale: [1, 0], opacity: [1, 0], duration: t.reveal, ease: t.easeOut }),
      animate(image, { scale: [1.16, 1], duration: t.reveal * 1.2, ease: t.easeOut }),
    ];
    return () => {
      for (const animation of running) animation.revert();
    };
  }, [state, src]);

  // Presence: one brief pulse from the badge.
  useIsoLayoutEffect(() => {
    const host = hostRef.current;
    const badge = badgeRef.current;
    const pulse = pulseRef.current;
    if (!presence || !host || !badge || !pulse || reducedMotion()) return;
    const t = motionTokens(host);
    const running = [
      animate(badge, { scale: [0.5, 1], duration: t.reveal, ease: "outBack" }),
      animate(pulse, { scale: [1, 2.4], opacity: [0.7, 0], duration: t.reveal * 1.4, ease: t.easeOut }),
    ];
    return () => {
      for (const animation of running) animation.revert();
    };
  }, [presence]);

  // Selection: the ring closes around the face.
  useIsoLayoutEffect(() => {
    const previous = lastSelected.current;
    lastSelected.current = selected;
    const host = hostRef.current;
    const ring = ringRef.current;
    if (previous === selected || !selected || !host || !ring || reducedMotion()) return;
    const t = motionTokens(host);
    const running = animate(ring, { strokeDasharray: ["0 100", "100 0"], duration: t.reveal, ease: t.easeOut });
    return () => {
      running.revert();
    };
  }, [selected]);

  const content = (
    <>
      {effect ? (
        <span className="thesa-avatar__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span className="thesa-avatar__face" aria-hidden="true">
        <span className="thesa-avatar__initials" data-initials={fallback ? undefined : (initials ?? initialsOf(name))}>
            {fallback}
          </span>
        {src && result !== false ? (
          <img
            key={src}
            ref={imageRef}
            className="thesa-avatar__image"
            src={src}
            alt=""
            onLoad={() => setLoaded({ src, ok: true })}
            onError={() => setLoaded({ src, ok: false })}
          />
        ) : null}
        <span ref={veilRef} className="thesa-avatar__veil" />
      </span>
      <svg className="thesa-avatar__ring" viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle ref={ringRef} cx="50" cy="50" r="48" pathLength={100} />
      </svg>
      {presence ? (
        <span ref={badgeRef} className="thesa-avatar__presence" aria-hidden="true">
          <span ref={pulseRef} className="thesa-avatar__pulse" />
          <svg viewBox="0 0 16 16" focusable="false">
            <path d={PRESENCE[presence].path} />
          </svg>
        </span>
      ) : null}
    </>
  );

  const shared = {
    ...props,
    ref: setRefs,
    className: cn("thesa-avatar", className),
    "data-state": state,
    "data-size": size,
    "data-presence": presence,
    "data-selected": selected ? "" : undefined,
    "aria-label": props["aria-label"] ?? (presence ? `${name}, ${PRESENCE[presence].label}` : name),
  };

  return onSelectedChange ? (
    <button
      {...shared}
      type="button"
      aria-pressed={Boolean(selected)}
      onClick={(event: MouseEvent<HTMLButtonElement>) => {
        onClick?.(event);
        if (!event.defaultPrevented) onSelectedChange(!selected);
      }}
    >
      {content}
    </button>
  ) : (
    <span {...shared} role="img" onClick={onClick}>
      {content}
    </span>
  );
});

/** Overlapping avatars; members that join enter with a short stagger. */
export function AvatarGroup({ label, className, children, ...props }: AvatarGroupProps) {
  const ref = useRef<HTMLDivElement>(null);
  const seen = useRef(new WeakSet<Element>());
  const entrances = useRef<ReturnType<typeof animate>[]>([]);

  useEffect(
    () => () => {
      for (const animation of entrances.current) animation.cancel();
    },
    [],
  );

  useIsoLayoutEffect(() => {
    const host = ref.current;
    if (!host) return;
    const added = Array.from(host.children).filter((child) => !seen.current.has(child)) as HTMLElement[];
    for (const child of added) seen.current.add(child);
    if (!added.length || reducedMotion()) return;
    const t = motionTokens(host);
    const entrance = animate(added, {
      translateX: [12, 0],
      opacity: [0, 1],
      duration: t.reveal,
      delay: stagger(t.press),
      ease: t.easeOut,
      onComplete: () => {
        for (const child of added) {
          child.style.removeProperty("transform");
          child.style.removeProperty("opacity");
        }
      },
    });
    entrances.current.push(entrance);
  });

  return (
    <div {...props} ref={ref} role="group" aria-label={label} className={cn("thesa-avatar-group", className)}>
      {children}
    </div>
  );
}

export default Avatar;
