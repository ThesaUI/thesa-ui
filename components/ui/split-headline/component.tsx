"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  type ReactNode,
} from "react";
import { animate, spring, stagger as animeStagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface SplitHeadlineProps {
  /** The headline copy. Split into lines on newlines and revealed word by word. */
  text: string;
  className?: string;
  /** Seconds between each word's reveal. Defaults to 0.08. */
  stagger?: number;
  /** The rendered host element. Defaults to "h2". */
  as?: "h1" | "h2" | "h3" | "p";
  /** Decorative layer behind the headline; it never receives pointer events. */
  effect?: ReactNode;
}

const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

/**
 * Split Headline: a sculpted monochrome display headline with a 3D perspective tilt-up word reveal
 * (rotateX + translateY + opacity with Anime.js spring physics) and an interactive hover wave
 * ripple across individual words with a luminous specular sweep. Reduced motion and SSR render
 * static visible text immediately.
 */
export function SplitHeadline({
  text,
  className,
  stagger = 0.08,
  as = "h2",
  effect,
}: SplitHeadlineProps) {
  const hostRef = useRef<HTMLHeadingElement & HTMLParagraphElement>(null);
  const waveAnimsRef = useRef<JSAnimation[]>([]);
  const waveTimersRef = useRef<number[]>([]);
  const revealedRef = useRef(false);
  const Tag = as;
  const lines = text.split("\n");

  const clearWave = useCallback((): void => {
    for (const anim of waveAnimsRef.current) {
      anim.cancel();
    }
    waveAnimsRef.current = [];
    for (const id of waveTimersRef.current) {
      window.clearTimeout(id);
    }
    waveTimersRef.current = [];
  }, []);

  useIsoLayoutEffect(() => {
    const host = hostRef.current;
    if (!host || reducedMotion()) {
      revealedRef.current = true;
      return;
    }
    const words = Array.from(host.querySelectorAll<HTMLElement>("[data-split-word]"));
    if (words.length === 0) return;

    revealedRef.current = false;
    clearWave();

    const anim = animate(words, {
      opacity: [0, 1],
      translateY: ["0.68em", "0em"],
      rotateX: [-68, 0],
      ease: spring({ stiffness: 310, damping: 23, mass: 0.86 }),
      delay: animeStagger(Math.max(0, stagger) * 1000),
      onComplete: () => {
        revealedRef.current = true;
        for (const word of words) {
          word.style.removeProperty("opacity");
          word.style.removeProperty("transform");
          word.style.willChange = "auto";
        }
      },
    });

    return () => {
      clearWave();
      anim.revert();
    };
  }, [text, stagger, clearWave]);

  const handleWordEnter = useCallback(
    (originIndex: number): void => {
      const host = hostRef.current;
      if (!host || !revealedRef.current || reducedMotion()) return;
      const words = Array.from(host.querySelectorAll<HTMLElement>("[data-split-word]"));
      if (words.length === 0) return;

      clearWave();

      words.forEach((word, idx) => {
        const dist = Math.abs(idx - originIndex);
        if (dist > 3) return;

        const falloff = 1 / (1 + dist * 0.72);
        const liftPx = -6.5 * falloff;
        const tiltDeg = 11 * falloff;
        const peakScale = 1 + 0.032 * falloff;
        const delayMs = dist * 44;

        // Luminous specular highlight sweep triggered in wave order.
        const startTimer = window.setTimeout(() => {
          word.dataset.wave = "active";
          const endTimer = window.setTimeout(() => {
            if (word.dataset.wave === "active") {
              delete word.dataset.wave;
            }
          }, 560);
          waveTimersRef.current.push(endTimer);
        }, delayMs);
        waveTimersRef.current.push(startTimer);

        waveAnimsRef.current.push(
          animate(word, {
            translateY: [
              { to: liftPx, ease: spring({ stiffness: 520, damping: 22, mass: 0.65 }) },
              { to: 0, ease: spring({ stiffness: 340, damping: 22, mass: 0.8 }) },
            ],
            rotateX: [
              { to: tiltDeg, duration: 150, ease: "outCubic" },
              { to: 0, ease: spring({ stiffness: 320, damping: 22, mass: 0.8 }) },
            ],
            scale: [
              { to: peakScale, duration: 150, ease: "outCubic" },
              { to: 1, ease: spring({ stiffness: 320, damping: 22, mass: 0.8 }) },
            ],
            delay: delayMs,
            onComplete: () => {
              word.style.removeProperty("transform");
            },
          }),
        );
      });
    },
    [clearWave],
  );

  let runningIndex = 0;

  return (
    <Tag ref={hostRef} className={cn("split-headline", className)} aria-label={text}>
      {effect ? (
        <span className="split-headline__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      {lines.map((line, lineIndex) => {
        const words = line.split(" ").filter((word) => word.length > 0);
        return (
          <span key={lineIndex} className="split-headline__line" aria-hidden="true">
            {words.map((word, i) => {
              const globalIndex = runningIndex;
              runningIndex += 1;
              return (
                <Fragment key={`${lineIndex}-${i}`}>
                  {i > 0 ? " " : null}
                  <span className="split-headline__mask">
                    <span
                      className="split-headline__word"
                      data-split-word=""
                      onPointerEnter={() => handleWordEnter(globalIndex)}
                    >
                      {word}
                    </span>
                  </span>
                </Fragment>
              );
            })}
          </span>
        );
      })}
    </Tag>
  );
}

export default SplitHeadline;
