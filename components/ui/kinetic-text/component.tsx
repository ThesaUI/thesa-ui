"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type KineticTextMode =
  | "blur-rise"
  | "slot-roll"
  | "stagger-words"
  | "shimmer"
  | "wave-chars"
  | "type-reveal"
  | "split-flip";

export type KineticTextTag = "h1" | "h2" | "h3" | "p" | "span";

export interface KineticTextProps extends HTMLAttributes<HTMLElement> {
  text: string;
  mode?: KineticTextMode;
  as?: KineticTextTag;
  triggerKey?: string | number;
  delay?: number;
  hoverShimmer?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLElement>;
}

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

export function KineticText({
  text,
  mode = "blur-rise",
  as = "h2",
  triggerKey = 0,
  delay = 0,
  hoverShimmer = false,
  effect,
  className,
  "aria-label": ariaLabelProp,
  onPointerEnter,
  ref,
  ...rest
}: KineticTextProps) {
  const hostRef = useRef<HTMLElement | null>(null);
  const caretRef = useRef<HTMLSpanElement | null>(null);
  const animsRef = useRef<JSAnimation[]>([]);
  const hoverAnimRef = useRef<JSAnimation | null>(null);
  const [inView, setInView] = useState(true);
  const [animState, setAnimState] = useState<"idle" | "running" | "settled">("settled");
  const [hoverGleaming, setHoverGleaming] = useState(false);

  const words = useMemo(() => {
    const trimmed = text.trim();
    if (!trimmed) return [];
    return trimmed.split(/\s+/);
  }, [text]);

  const isCharMode = mode === "wave-chars" || mode === "type-reveal";

  const setMergedRef = useCallback(
    (node: HTMLElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  // Pause continuous shimmer when scrolled offscreen
  useEffect(() => {
    const node = hostRef.current;
    if (!node || typeof IntersectionObserver === "undefined") return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { threshold: 0.05 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  // Choreography for all 7 kinetic modes
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    const cancelAll = () => {
      for (const anim of animsRef.current) {
        anim.cancel();
      }
      animsRef.current = [];
    };

    const wordNodes = Array.from(
      host.querySelectorAll<HTMLSpanElement>(".thesa-kinetic-text__word"),
    );
    const charNodes = Array.from(
      host.querySelectorAll<HTMLSpanElement>(".thesa-kinetic-text__char"),
    );
    const caret = caretRef.current;

    const resetStatic = () => {
      for (const node of wordNodes) {
        node.style.opacity = "1";
        node.style.transform = "";
      }
      for (const node of charNodes) {
        node.style.opacity = "1";
        node.style.transform = "";
      }
      if (caret) {
        caret.style.opacity = "0";
        caret.style.transform = "";
      }
      host.style.removeProperty("--kinetic-shimmer-pos");
    };

    cancelAll();

    if (prefersReducedMotion()) {
      resetStatic();
      setAnimState("settled");
      return;
    }

    if (mode === "shimmer") {
      resetStatic();

      const startShimmer = () => {
        cancelAll();
        if (!inView || document.hidden || prefersReducedMotion()) {
          host.style.setProperty("--kinetic-shimmer-pos", "-38%");
          setAnimState("idle");
          return;
        }

        setAnimState("running");
        const proxy = { pos: -38 };
        host.style.setProperty("--kinetic-shimmer-pos", "-38%");
        animsRef.current.push(
          animate(proxy, {
            pos: [-38, 138],
            duration: 2100,
            delay,
            loop: true,
            loopDelay: 900,
            ease: "inOutSine",
            onUpdate: () => {
              host.style.setProperty("--kinetic-shimmer-pos", `${proxy.pos.toFixed(1)}%`);
            },
          }),
        );
      };

      const handleVisibility = () => {
        if (document.hidden) {
          cancelAll();
          setAnimState("idle");
        } else {
          startShimmer();
        }
      };

      startShimmer();
      document.addEventListener("visibilitychange", handleVisibility);

      return () => {
        document.removeEventListener("visibilitychange", handleVisibility);
        cancelAll();
      };
    }

    if (mode === "wave-chars") {
      if (charNodes.length === 0) {
        setAnimState("settled");
        return;
      }
      setAnimState("running");
      animsRef.current.push(
        animate(charNodes, {
          opacity: [0, 1],
          translateY: [16, 0],
          scale: [0.84, 1],
          delay: stagger(22, { start: delay }),
          ease: spring({ stiffness: 460, damping: 18, mass: 0.68 }),
          onComplete: () => {
            for (const node of charNodes) {
              node.style.transform = "";
              node.style.opacity = "1";
            }
            setAnimState("settled");
          },
        }),
      );
      return () => cancelAll();
    }

    if (mode === "type-reveal") {
      if (charNodes.length === 0) {
        setAnimState("settled");
        return;
      }
      setAnimState("running");
      for (const node of charNodes) {
        node.style.opacity = "0";
        node.style.transform = "";
      }

      const positionCaretAfter = (idx: number) => {
        if (!caret) return;
        const target = charNodes[idx];
        if (!target) return;
        const x = target.offsetLeft + target.offsetWidth + 1;
        const y = target.offsetTop;
        const h = target.offsetHeight || 20;
        caret.style.height = `${Math.max(14, Math.round(h * 0.9))}px`;
        caret.style.transform = `translate3d(${x}px, ${y + Math.round(h * 0.06)}px, 0)`;
      };

      if (caret) {
        const first = charNodes[0];
        if (first) {
          const h = first.offsetHeight || 20;
          caret.style.height = `${Math.max(14, Math.round(h * 0.9))}px`;
          caret.style.transform = `translate3d(${first.offsetLeft}px, ${first.offsetTop + Math.round(h * 0.06)}px, 0)`;
        }
        caret.style.opacity = "1";
      }

      const total = charNodes.length;
      const charMs = Math.max(24, Math.min(44, Math.round(920 / Math.max(1, total))));
      const tracker = { count: 0 };
      let lastRevealed = 0;

      animsRef.current.push(
        animate(tracker, {
          count: [0, total],
          duration: total * charMs,
          delay,
          ease: "linear",
          onUpdate: () => {
            const current = Math.min(total, Math.floor(tracker.count));
            if (current > lastRevealed) {
              for (let i = lastRevealed; i < current; i += 1) {
                const el = charNodes[i];
                if (el) el.style.opacity = "1";
              }
              lastRevealed = current;
              positionCaretAfter(current - 1);
            }
          },
          onComplete: () => {
            for (const node of charNodes) {
              node.style.opacity = "1";
            }
            if (total > 0) positionCaretAfter(total - 1);
            setAnimState("settled");
            if (caret) {
              animsRef.current.push(
                animate(caret, {
                  opacity: [1, 0.2, 1, 0],
                  duration: 720,
                  delay: 140,
                  ease: "inOutSine",
                }),
              );
            }
          },
        }),
      );

      return () => cancelAll();
    }

    if (wordNodes.length === 0) {
      setAnimState("settled");
      return;
    }

    setAnimState("running");

    if (mode === "blur-rise") {
      animsRef.current.push(
        animate(wordNodes, {
          opacity: [0, 1],
          translateY: [12, 0],
          duration: 480,
          delay: stagger(44, { start: delay }),
          ease: "outCubic",
          onComplete: () => {
            for (const node of wordNodes) {
              node.style.transform = "";
              node.style.opacity = "1";
            }
            setAnimState("settled");
          },
        }),
      );
    } else if (mode === "slot-roll") {
      animsRef.current.push(
        animate(wordNodes, {
          opacity: [0, 1],
          translateY: ["112%", "0%"],
          duration: 500,
          delay: stagger(48, { start: delay }),
          ease: "outExpo",
          onComplete: () => {
            for (const node of wordNodes) {
              node.style.transform = "";
              node.style.opacity = "1";
            }
            setAnimState("settled");
          },
        }),
      );
    } else if (mode === "split-flip") {
      animsRef.current.push(
        animate(wordNodes, {
          opacity: [0, 1],
          translateY: ["105%", "0%"],
          rotate: [-4, 0],
          duration: 520,
          delay: stagger(52, { start: delay }),
          ease: "outExpo",
          onComplete: () => {
            for (const node of wordNodes) {
              node.style.transform = "";
              node.style.opacity = "1";
            }
            setAnimState("settled");
          },
        }),
      );
    } else {
      animsRef.current.push(
        animate(wordNodes, {
          opacity: [0, 1],
          translateY: [16, 0],
          scale: [0.9, 1],
          delay: stagger(46, { start: delay }),
          ease: spring({ stiffness: 420, damping: 20, mass: 0.72 }),
          onComplete: () => {
            for (const node of wordNodes) {
              node.style.transform = "";
              node.style.opacity = "1";
            }
            setAnimState("settled");
          },
        }),
      );
    }

    return () => {
      cancelAll();
    };
  }, [mode, text, triggerKey, delay, inView]);

  useEffect(() => {
    return () => {
      hoverAnimRef.current?.cancel();
    };
  }, []);

  const handlePointerEnter = (event: PointerEvent<HTMLElement>) => {
    onPointerEnter?.(event);
    if (!hoverShimmer || mode === "shimmer" || prefersReducedMotion()) return;
    const host = hostRef.current;
    if (!host) return;
    hoverAnimRef.current?.cancel();
    setHoverGleaming(true);
    const proxy = { pos: -38 };
    host.style.setProperty("--kinetic-shimmer-pos", "-38%");
    hoverAnimRef.current = animate(proxy, {
      pos: [-38, 138],
      duration: 920,
      ease: "inOutSine",
      onUpdate: () => {
        host.style.setProperty("--kinetic-shimmer-pos", `${proxy.pos.toFixed(1)}%`);
      },
      onComplete: () => {
        setHoverGleaming(false);
        host.style.removeProperty("--kinetic-shimmer-pos");
      },
    });
  };

  const content = (
    <>
      {effect ? (
        <span className="thesa-kinetic-text__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}
      <span className="thesa-kinetic-text__content" aria-hidden="true">
        {isCharMode
          ? words.map((word, wordIdx) => (
              <Fragment key={`${wordIdx}-${word}`}>
                <span className="thesa-kinetic-text__word-group">
                  {Array.from(word).map((ch, charIdx) => (
                    <span
                      key={`${wordIdx}-${charIdx}-${ch}`}
                      className="thesa-kinetic-text__char"
                    >
                      {ch}
                    </span>
                  ))}
                </span>
                {wordIdx < words.length - 1 ? " " : null}
              </Fragment>
            ))
          : words.map((word, idx) => (
              <Fragment key={`${idx}-${word}`}>
                <span className="thesa-kinetic-text__slot">
                  <span className="thesa-kinetic-text__word">{word}</span>
                </span>
                {idx < words.length - 1 ? " " : null}
              </Fragment>
            ))}
        {mode === "type-reveal" ? (
          <span ref={caretRef} className="thesa-kinetic-text__caret" aria-hidden="true" />
        ) : null}
      </span>
    </>
  );

  const sharedProps = {
    "aria-label": ariaLabelProp ?? text,
    "data-mode": mode,
    "data-tag": as,
    "data-state": animState,
    "data-hover-gleam": hoverGleaming ? "true" : "false",
    className: cn("thesa-kinetic-text", className),
    onPointerEnter: handlePointerEnter,
    ...rest,
  };

  if (as === "h1") {
    return (
      <h1 ref={setMergedRef} {...sharedProps}>
        {content}
      </h1>
    );
  }
  if (as === "h3") {
    return (
      <h3 ref={setMergedRef} {...sharedProps}>
        {content}
      </h3>
    );
  }
  if (as === "p") {
    return (
      <p ref={setMergedRef} {...sharedProps}>
        {content}
      </p>
    );
  }
  if (as === "span") {
    return (
      <span ref={setMergedRef} {...sharedProps}>
        {content}
      </span>
    );
  }

  return (
    <h2 ref={setMergedRef} {...sharedProps}>
      {content}
    </h2>
  );
}

export default KineticText;
