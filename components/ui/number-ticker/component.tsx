"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type NumberTickerSize = "sm" | "md" | "lg";
export type NumberTickerTone = "neutral" | "success" | "warning" | "destructive";

export interface NumberTickerProps extends HTMLAttributes<HTMLSpanElement> {
  value: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  locale?: string;
  size?: NumberTickerSize;
  tone?: NumberTickerTone;
  effect?: ReactNode;
  ref?: Ref<HTMLSpanElement>;
}

interface GlyphToken {
  key: string;
  char: string;
  isDigit: boolean;
  digit: number;
  placeIndex: number;
}

const DIGITS: ReadonlyArray<number> = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

function buildTokens(formatted: string): GlyphToken[] {
  const chars = Array.from(formatted);
  const tokens: GlyphToken[] = new Array<GlyphToken>(chars.length);
  let digitRank = 0;
  let sepRank = 0;

  for (let i = chars.length - 1; i >= 0; i -= 1) {
    const ch = chars[i] ?? "";
    const code = ch.charCodeAt(0);
    if (code >= 48 && code <= 57) {
      const digit = code - 48;
      tokens[i] = {
        key: `d-${digitRank}`,
        char: ch,
        isDigit: true,
        digit,
        placeIndex: digitRank,
      };
      digitRank += 1;
    } else {
      tokens[i] = {
        key: `s-${sepRank}-${ch}`,
        char: ch,
        isDigit: false,
        digit: -1,
        placeIndex: -1,
      };
      sepRank += 1;
    }
  }

  return tokens;
}

export function NumberTicker({
  value,
  prefix,
  suffix,
  decimals = 0,
  locale = "en-US",
  size = "md",
  tone = "neutral",
  effect,
  className,
  "aria-label": ariaLabelProp,
  ref,
  ...rest
}: NumberTickerProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const bodyRef = useRef<HTMLSpanElement | null>(null);
  const reelRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const prevDigitsRef = useRef<Map<string, number>>(new Map());
  const prevValueRef = useRef<number>(value);
  const hasMountedRef = useRef(false);
  const animsRef = useRef<JSAnimation[]>([]);
  const pulseAnimRef = useRef<JSAnimation | null>(null);

  const [direction, setDirection] = useState<"idle" | "up" | "down">("idle");

  const safeValue = Number.isFinite(value) ? value : 0;
  const safeDecimals = Math.max(0, Math.min(8, Math.floor(decimals)));

  const formatted = useMemo(() => {
    try {
      return new Intl.NumberFormat(locale, {
        minimumFractionDigits: safeDecimals,
        maximumFractionDigits: safeDecimals,
      }).format(safeValue);
    } catch {
      return safeValue.toFixed(safeDecimals);
    }
  }, [locale, safeDecimals, safeValue]);

  const tokens = useMemo(() => buildTokens(formatted), [formatted]);
  const fullLabel = `${prefix ?? ""}${formatted}${suffix ?? ""}`;

  const setMergedRef = useCallback(
    (node: HTMLSpanElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  useEffect(() => {
    const cancelAnims = () => {
      for (const anim of animsRef.current) {
        anim.cancel();
      }
      animsRef.current = [];
      pulseAnimRef.current?.cancel();
      pulseAnimRef.current = null;
    };

    const nextDigitMap = new Map<string, number>();
    for (const token of tokens) {
      if (token.isDigit) {
        nextDigitMap.set(token.key, token.digit);
      }
    }

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      for (const token of tokens) {
        if (!token.isDigit) continue;
        const reel = reelRefs.current.get(token.key);
        if (reel) {
          reel.style.transform = `translate3d(0px, -${token.digit * 10}%, 0px)`;
        }
      }
      prevDigitsRef.current = nextDigitMap;
      prevValueRef.current = safeValue;
      return;
    }

    cancelAnims();

    const delta = safeValue - prevValueRef.current;
    const reduced = prefersReducedMotion();

    if (reduced) {
      for (const token of tokens) {
        if (!token.isDigit) continue;
        const reel = reelRefs.current.get(token.key);
        if (reel) {
          reel.style.transform = `translate3d(0px, -${token.digit * 10}%, 0px)`;
        }
      }
      if (bodyRef.current) {
        bodyRef.current.style.transform = "";
      }
      setDirection("idle");
      prevDigitsRef.current = nextDigitMap;
      prevValueRef.current = safeValue;
      return;
    }

    if (delta !== 0) {
      setDirection(delta > 0 ? "up" : "down");
    }

    let anyChanged = false;
    for (const token of tokens) {
      if (!token.isDigit) continue;
      const reel = reelRefs.current.get(token.key);
      if (!reel) continue;

      const prevDigit = prevDigitsRef.current.get(token.key);
      const startDigit = prevDigit !== undefined ? prevDigit : 0;

      if (prevDigit === token.digit) {
        reel.style.transform = `translate3d(0px, -${token.digit * 10}%, 0px)`;
        continue;
      }

      anyChanged = true;
      animsRef.current.push(
        animate(reel, {
          translateY: [`-${startDigit * 10}%`, `-${token.digit * 10}%`],
          delay: Math.min(token.placeIndex * 24, 140),
          ease: spring({ stiffness: 330, damping: 24, mass: 0.82 }),
          onComplete: () => {
            reel.style.transform = `translate3d(0px, -${token.digit * 10}%, 0px)`;
          },
        }),
      );
    }

    const body = bodyRef.current;
    if (body && anyChanged && delta !== 0) {
      const peakScale = delta > 0 ? 1.032 : 0.978;
      pulseAnimRef.current = animate(body, {
        scale: [1, peakScale, 1],
        duration: 240,
        ease: "outCubic",
        onComplete: () => {
          body.style.transform = "";
          setDirection("idle");
        },
      });
    }

    prevDigitsRef.current = nextDigitMap;
    prevValueRef.current = safeValue;

    return () => {
      cancelAnims();
    };
  }, [tokens, safeValue]);

  return (
    <span
      ref={setMergedRef}
      aria-label={ariaLabelProp ?? fullLabel}
      data-size={size}
      data-tone={tone}
      data-direction={direction}
      data-state={direction === "idle" ? "idle" : "rolling"}
      className={cn("thesa-number-ticker", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-number-ticker__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span ref={bodyRef} className="thesa-number-ticker__body" aria-hidden="true">
        {prefix ? <span className="thesa-number-ticker__affix">{prefix}</span> : null}

        <span className="thesa-number-ticker__digits">
          {tokens.map((token) =>
            token.isDigit ? (
              <span key={token.key} className="thesa-number-ticker__slot">
                <span
                  ref={(node) => {
                    if (node) {
                      reelRefs.current.set(token.key, node);
                    } else {
                      reelRefs.current.delete(token.key);
                    }
                  }}
                  className="thesa-number-ticker__reel"
                  style={{ transform: `translate3d(0px, -${token.digit * 10}%, 0px)` }}
                >
                  {DIGITS.map((d) => (
                    <span key={d} className="thesa-number-ticker__digit">
                      {d}
                    </span>
                  ))}
                </span>
              </span>
            ) : (
              <span key={token.key} className="thesa-number-ticker__sep">
                {token.char}
              </span>
            ),
          )}
        </span>

        {suffix ? <span className="thesa-number-ticker__affix">{suffix}</span> : null}
      </span>
    </span>
  );
}

export default NumberTicker;
