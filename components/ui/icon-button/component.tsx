"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
import { animate, spring, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type IconName = "close" | "settings" | "favourite" | "share" | "more";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children" | "aria-label"> {
  /** Accessible name. Required, because the button shows only an icon. */
  label: string;
  /** Built-in mechanical glyph. */
  icon: IconName;
  /** Controlled toggle state. Passing it (or defaultPressed) makes this a toggle button. */
  pressed?: boolean;
  /** Initial toggle state when uncontrolled. */
  defaultPressed?: boolean;
  onPressedChange?: (pressed: boolean) => void;
  /** Decorative layer around the button; it never receives pointer events. */
  effect?: ReactNode;
}

type Offset = readonly [x: number, y: number, rotate: number];

/** Each glyph is a list of parts. `offset` is where a part drifts on hover before it settles back. */
const GLYPHS: Record<IconName, readonly { offset: Offset; shape: ReactNode }[]> = {
  close: [
    { offset: [0, 0, 14], shape: <path d="M6.5 6.5 17.5 17.5" /> },
    { offset: [0, 0, -14], shape: <path d="M17.5 6.5 6.5 17.5" /> },
  ],
  settings: [
    {
      offset: [2, 0, 0],
      shape: (
        <>
          <path d="M4 8h16" />
          <circle cx="9" cy="8" r="2.6" />
        </>
      ),
    },
    {
      offset: [-2, 0, 0],
      shape: (
        <>
          <path d="M4 16h16" />
          <circle cx="15" cy="16" r="2.6" />
        </>
      ),
    },
  ],
  favourite: [
    { offset: [-1.6, 0, -6], shape: <path d="M12 19.5 5.2 12.8a4.3 4.3 0 0 1 6.1-6.1l.7.7" /> },
    { offset: [1.6, 0, 6], shape: <path d="M12 19.5l6.8-6.7a4.3 4.3 0 0 0-6.1-6.1l-.7.7" /> },
  ],
  share: [
    { offset: [-1.8, 0, 0], shape: <circle cx="6.5" cy="12" r="2.6" /> },
    { offset: [1.4, -1.4, 0], shape: <circle cx="17" cy="6.5" r="2.6" /> },
    { offset: [1.4, 1.4, 0], shape: <circle cx="17" cy="17.5" r="2.6" /> },
    { offset: [0, 0, 0], shape: <path d="m8.9 10.8 5.7-3M8.9 13.2l5.7 3" /> },
  ],
  more: [
    { offset: [-2, 0, 0], shape: <circle cx="5.5" cy="12" r="1.5" /> },
    { offset: [0, -2, 0], shape: <circle cx="12" cy="12" r="1.5" /> },
    { offset: [2, 0, 0], shape: <circle cx="18.5" cy="12" r="1.5" /> },
  ],
};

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
 * An icon button whose glyph is a small mechanism: parts drift and settle on hover, the shell pushes in
 * on press, and a toggle moves the parts into a second meaningful arrangement. Pass `effect`, such as
 * `<GlyphMechanism />`, to put a visual layer around it.
 */
export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  {
    label,
    icon,
    pressed,
    defaultPressed,
    onPressedChange,
    effect,
    type = "button",
    className,
    disabled,
    onClick,
    onPointerDown,
    onPointerUp,
    onPointerEnter,
    onPointerLeave,
    onPointerCancel,
    onKeyDown,
    onKeyUp,
    onFocus,
    onBlur,
    ...props
  },
  ref,
) {
  const hostRef = useRef<HTMLButtonElement | null>(null);
  const glyphRef = useRef<SVGSVGElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const partsRef = useRef<JSAnimation[]>([]);
  const scaleRef = useRef<JSAnimation | null>(null);
  const ringAnim = useRef<JSAnimation | null>(null);
  const wasHeld = useRef(false);
  const [held, setHeld] = useState(false);
  const [own, setOwn] = useState(defaultPressed ?? false);

  const toggle = pressed !== undefined || defaultPressed !== undefined;
  const on = toggle && (pressed ?? own);
  const down = held && !disabled;
  const lastOn = useRef(on);

  const setRefs = useCallback(
    (node: HTMLButtonElement | null) => {
      hostRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  const stopParts = (): void => {
    for (const animation of partsRef.current) animation.revert();
    partsRef.current = [];
  };

  /** Parts separate by a few pixels or degrees, then settle. */
  const shift = (): void => {
    const host = hostRef.current;
    if (!host || disabled || reducedMotion()) return;
    const t = motionTokens(host);
    stopParts();
    const parts = glyphRef.current?.querySelectorAll<SVGGElement>("[data-part]") ?? [];
    parts.forEach((part, i) => {
      const [x, y, rotate] = GLYPHS[icon][i]?.offset ?? [0, 0, 0];
      partsRef.current.push(
        animate(part, {
          translateX: [{ to: x, duration: t.panel }, { to: 0, duration: t.reveal }],
          translateY: [{ to: y, duration: t.panel }, { to: 0, duration: t.reveal }],
          rotate: [{ to: rotate, duration: t.panel }, { to: 0, duration: t.reveal }],
          ease: t.easeOut,
        }),
      );
    });
  };

  // Press: quick inward movement and an elastic release.
  useEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion() || (!down && !wasHeld.current)) return;
    wasHeld.current = down;
    const t = motionTokens(host);
    scaleRef.current?.cancel();
    scaleRef.current = down
      ? animate(host, { scale: 0.88, duration: t.press, ease: t.easeOut })
      : animate(host, {
          scale: 1,
          ease: spring({ bounce: 0.55, duration: t.reveal }),
          onComplete: () => host.style.removeProperty("transform"),
        });
  }, [down]);

  // Toggle: the whole glyph kicks while CSS moves the parts to the other arrangement.
  useEffect(() => {
    const host = hostRef.current;
    const glyph = glyphRef.current;
    const changed = lastOn.current !== on;
    lastOn.current = on;
    if (!changed || !host || !glyph || reducedMotion()) return;
    const t = motionTokens(host);
    const kick = animate(glyph, {
      rotate: [on ? -24 : 24, 0],
      scale: [0.7, 1],
      ease: spring({ bounce: 0.5, duration: t.reveal }),
    });
    return () => {
      kick.revert();
    };
  }, [on]);

  useEffect(
    () => () => {
      stopParts();
      scaleRef.current?.cancel();
      ringAnim.current?.cancel();
    },
    [],
  );

  const release = (): void => setHeld(false);

  return (
    <button
      {...props}
      ref={setRefs}
      type={type}
      className={cn("thesa-icon-button", className)}
      data-icon={icon}
      data-state={on ? "on" : "off"}
      data-pressed={down ? "" : undefined}
      disabled={disabled}
      aria-label={label}
      aria-pressed={toggle ? on : undefined}
      onClick={(event) => {
        onClick?.(event);
        if (!toggle || event.defaultPrevented) return;
        if (pressed === undefined) setOwn(!on);
        onPressedChange?.(!on);
      }}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (!disabled && event.button === 0) setHeld(true);
      }}
      onPointerUp={(event) => {
        onPointerUp?.(event);
        release();
      }}
      onPointerEnter={(event) => {
        onPointerEnter?.(event);
        if (event.pointerType !== "touch") shift();
      }}
      onPointerLeave={(event) => {
        onPointerLeave?.(event);
        release();
      }}
      onPointerCancel={(event) => {
        onPointerCancel?.(event);
        release();
      }}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (!disabled && !event.repeat && (event.key === " " || event.key === "Enter")) setHeld(true);
      }}
      onKeyUp={(event) => {
        onKeyUp?.(event);
        release();
      }}
      onFocus={(event) => {
        onFocus?.(event);
        const host = event.currentTarget;
        if (!host.matches(":focus-visible")) return;
        shift();
        if (!ringRef.current || reducedMotion()) return;
        const t = motionTokens(host);
        ringAnim.current?.cancel();
        ringAnim.current = animate(ringRef.current, { scale: [1.4, 1], duration: t.reveal, ease: t.easeOut });
      }}
      onBlur={(event) => {
        onBlur?.(event);
        release();
      }}
    >
      {effect ? (
        <span className="thesa-icon-button__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span ref={ringRef} className="thesa-icon-button__ring" aria-hidden="true" />
      <span className="thesa-icon-button__face" aria-hidden="true" />
      <svg ref={glyphRef} className="thesa-icon-button__glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        {GLYPHS[icon].map((part, i) => (
          <g key={`${icon}-${i}`} data-part="">
            <g className="thesa-icon-button__piece">{part.shape}</g>
          </g>
        ))}
      </svg>
    </button>
  );
});

export default IconButton;
