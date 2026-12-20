"use client";

import {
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
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface CodeSnippetProps extends HTMLAttributes<HTMLDivElement> {
  code: string;
  language?: string;
  filename?: string;
  showLineNumbers?: boolean;
  copyable?: boolean;
  copied?: boolean;
  onCopied?: () => void;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

const STAR_VECTORS: ReadonlyArray<{
  id: string;
  dx: number;
  dy: number;
  size: number;
  rotate: number;
  delay: number;
  alt: boolean;
}> = [
  { id: "nw", dx: -15, dy: -13, size: 8, rotate: -135, delay: 25, alt: false },
  { id: "ne", dx: 15, dy: -12, size: 7, rotate: 128, delay: 50, alt: true },
  { id: "se", dx: 16, dy: 11, size: 8, rotate: -118, delay: 70, alt: false },
  { id: "sw", dx: -14, dy: 11, size: 7, rotate: 142, delay: 90, alt: true },
];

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

export function CodeSnippet({
  code,
  language,
  filename,
  showLineNumbers = true,
  copyable = true,
  copied: controlledCopied,
  onCopied,
  effect,
  className,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ref,
  ...rest
}: CodeSnippetProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const glazeRef = useRef<HTMLSpanElement | null>(null);
  const copyBtnRef = useRef<HTMLButtonElement | null>(null);
  const sheetsRef = useRef<SVGGElement | null>(null);
  const checkGroupRef = useRef<SVGGElement | null>(null);
  const checkPathRef = useRef<SVGPathElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const sparksWrapRef = useRef<HTMLSpanElement | null>(null);
  const badgeRef = useRef<HTMLSpanElement | null>(null);

  const glazeAnimRef = useRef<JSAnimation | null>(null);
  const copyAnimsRef = useRef<JSAnimation[]>([]);
  const pressAnimRef = useRef<JSAnimation | null>(null);
  const resetTimerRef = useRef<number | null>(null);
  const hasMountedRef = useRef(false);

  const [hovered, setHovered] = useState(false);
  const [internalCopied, setInternalCopied] = useState(false);

  const isCopied = controlledCopied !== undefined ? controlledCopied : internalCopied;

  const lines = useMemo(() => {
    const normalized = code.replace(/\r\n/g, "\n").replace(/\n$/, "");
    return normalized.split("\n");
  }, [code]);

  const setMergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelCopyAnims = useCallback(() => {
    for (const anim of copyAnimsRef.current) {
      anim.cancel();
    }
    copyAnimsRef.current = [];
  }, []);

  // Subtle cursor-tracked surface glaze on hover
  useEffect(() => {
    const glaze = glazeRef.current;
    if (!glaze) return;

    glazeAnimRef.current?.cancel();
    glazeAnimRef.current = null;

    if (prefersReducedMotion()) {
      glaze.style.opacity = hovered ? "1" : "0";
      return;
    }

    glazeAnimRef.current = animate(glaze, {
      opacity: hovered ? 1 : 0,
      duration: hovered ? 200 : 260,
      ease: "outCubic",
    });

    return () => {
      glazeAnimRef.current?.cancel();
    };
  }, [hovered]);

  // Copy icon cross-morph, createDrawable checkmark, 4-star burst, and floating "Copied" pill
  useEffect(() => {
    const sheets = sheetsRef.current;
    const checkGroup = checkGroupRef.current;
    const checkPath = checkPathRef.current;
    const ring = ringRef.current;
    const sparksWrap = sparksWrapRef.current;
    const badge = badgeRef.current;
    if (!sheets || !checkGroup || !checkPath) return;

    const resetSparks = () => {
      if (!sparksWrap) return;
      const sparks = sparksWrap.querySelectorAll<SVGSVGElement>(".thesa-code-snippet__spark");
      sparks.forEach((sparkEl) => {
        sparkEl.style.opacity = "0";
        sparkEl.style.transform = "translate3d(0px, 0px, 0px) scale(0.35)";
      });
    };

    const applyStatic = (copiedState: boolean) => {
      sheets.style.opacity = copiedState ? "0" : "1";
      sheets.style.transform = copiedState ? "scale(0.6) rotate(-18deg)" : "";
      checkGroup.style.opacity = copiedState ? "1" : "0";
      checkGroup.style.transform = copiedState ? "" : "scale(0.65) rotate(14deg)";
      checkPath.style.opacity = copiedState ? "1" : "0";
      if (ring) {
        ring.style.opacity = "0";
        ring.style.transform = "";
      }
      resetSparks();
      if (badge) {
        badge.style.opacity = copiedState ? "1" : "0";
        badge.style.transform = copiedState ? "" : "translate3d(0px, 8px, 0px) scale(0.88)";
      }
    };

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      applyStatic(isCopied);
      return;
    }

    cancelCopyAnims();

    if (prefersReducedMotion()) {
      applyStatic(isCopied);
      return;
    }

    const drawable = createDrawable(checkPath);

    if (isCopied) {
      copyAnimsRef.current.push(
        animate(sheets, {
          scale: 0.55,
          rotate: -18,
          opacity: 0,
          duration: 150,
          ease: "inQuad",
        }),
      );

      checkPath.style.opacity = "1";
      copyAnimsRef.current.push(
        animate(checkGroup, {
          scale: [0.62, 1],
          rotate: [14, 0],
          opacity: [0, 1],
          delay: 30,
          ease: spring({ stiffness: 520, damping: 18, mass: 0.68 }),
          onComplete: () => {
            checkGroup.style.transform = "";
          },
        }),
        animate(drawable, {
          draw: ["0 0", "0 1"],
          duration: 280,
          delay: 45,
          ease: "outCubic",
        }),
      );

      if (ring) {
        copyAnimsRef.current.push(
          animate(ring, {
            scale: [0.6, 1.55],
            opacity: [0.62, 0],
            duration: 420,
            delay: 30,
            ease: "outExpo",
          }),
        );
      }

      if (sparksWrap) {
        const sparks = sparksWrap.querySelectorAll<SVGSVGElement>(".thesa-code-snippet__spark");
        sparks.forEach((sparkEl, idx) => {
          const vec = STAR_VECTORS[idx];
          if (!vec) return;
          copyAnimsRef.current.push(
            animate(sparkEl, {
              translateX: [0, vec.dx],
              translateY: [0, vec.dy],
              scale: [0.35, 1.25, 0],
              rotate: [0, vec.rotate],
              opacity: [0, 1, 1, 0],
              duration: 500,
              delay: vec.delay,
              ease: "outCubic",
            }),
          );
        });
      }

      if (badge) {
        copyAnimsRef.current.push(
          animate(badge, {
            translateY: [10, 0],
            scale: [0.86, 1.03, 1],
            opacity: [0, 1],
            ease: spring({ stiffness: 460, damping: 20, mass: 0.72 }),
            onComplete: () => {
              badge.style.transform = "";
            },
          }),
        );
      }
    } else {
      resetSparks();
      copyAnimsRef.current.push(
        animate(checkGroup, {
          scale: 0.62,
          rotate: 12,
          opacity: 0,
          duration: 140,
          ease: "inQuad",
        }),
        animate(sheets, {
          scale: [0.65, 1],
          rotate: [-14, 0],
          opacity: [0, 1],
          delay: 35,
          ease: spring({ stiffness: 460, damping: 22, mass: 0.74 }),
          onComplete: () => {
            sheets.style.transform = "";
          },
        }),
      );

      if (badge) {
        copyAnimsRef.current.push(
          animate(badge, {
            translateY: 8,
            scale: 0.88,
            opacity: 0,
            duration: 140,
            ease: "outQuad",
          }),
        );
      }
    }

    return () => {
      cancelCopyAnims();
    };
  }, [isCopied, cancelCopyAnims]);

  useEffect(() => {
    return () => {
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      glazeAnimRef.current?.cancel();
      pressAnimRef.current?.cancel();
      cancelCopyAnims();
    };
  }, [cancelCopyAnims]);

  const updateGlazeCoords = (clientX: number, clientY: number) => {
    const host = hostRef.current;
    if (!host) return;
    const rect = host.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;
    const xPct = Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100));
    const yPct = Math.max(0, Math.min(100, ((clientY - rect.top) / rect.height) * 100));
    host.style.setProperty("--code-glaze-x", `${xPct.toFixed(1)}%`);
    host.style.setProperty("--code-glaze-y", `${yPct.toFixed(1)}%`);
  };

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    setHovered(true);
    updateGlazeCoords(event.clientX, event.clientY);
    onPointerEnter?.(event);
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    updateGlazeCoords(event.clientX, event.clientY);
    onPointerMove?.(event);
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    setHovered(false);
    onPointerLeave?.(event);
  };

  const handleCopyPressDown = () => {
    const btn = copyBtnRef.current;
    if (!btn || prefersReducedMotion()) return;
    pressAnimRef.current?.cancel();
    pressAnimRef.current = animate(btn, {
      scale: 0.95,
      duration: 75,
      ease: "outQuad",
    });
  };

  const handleCopyPressUp = () => {
    const btn = copyBtnRef.current;
    if (!btn || prefersReducedMotion()) return;
    pressAnimRef.current?.cancel();
    pressAnimRef.current = animate(btn, {
      scale: 1,
      ease: spring({ stiffness: 520, damping: 24, mass: 0.78 }),
      onComplete: () => {
        btn.style.transform = "";
      },
    });
  };

  const handleCopyClick = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(code).catch(() => {});
    }
    if (controlledCopied === undefined) {
      setInternalCopied(true);
      if (resetTimerRef.current !== null) {
        window.clearTimeout(resetTimerRef.current);
      }
      resetTimerRef.current = window.setTimeout(() => {
        setInternalCopied(false);
        resetTimerRef.current = null;
      }, 1900);
    }
    onCopied?.();
  };

  const showHeader = Boolean(filename || language || copyable);

  return (
    <div
      ref={setMergedRef}
      data-state={isCopied ? "copied" : hovered ? "hover" : "idle"}
      data-copied={isCopied ? "true" : "false"}
      data-language={language}
      className={cn("thesa-code-snippet", className)}
      onPointerEnter={handlePointerEnter}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-code-snippet__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-code-snippet__glaze-clip" aria-hidden="true">
        <span ref={glazeRef} className="thesa-code-snippet__glaze" />
      </span>

      {showHeader ? (
        <div className="thesa-code-snippet__header">
          <div className="thesa-code-snippet__meta">
            {filename ? <span className="thesa-code-snippet__filename">{filename}</span> : null}
            {language ? <span className="thesa-code-snippet__lang">{language}</span> : null}
          </div>

          {copyable ? (
            <button
              ref={copyBtnRef}
              type="button"
              className="thesa-code-snippet__copy"
              data-copied={isCopied ? "true" : "false"}
              aria-label={isCopied ? "Code copied" : "Copy code snippet"}
              onClick={handleCopyClick}
              onPointerDown={handleCopyPressDown}
              onPointerUp={handleCopyPressUp}
              onPointerCancel={handleCopyPressUp}
            >
              <span className="thesa-code-snippet__badge-anchor" aria-hidden="true">
                <span ref={badgeRef} className="thesa-code-snippet__badge">
                  <span className="thesa-code-snippet__badge-dot" />
                  <span>Copied</span>
                </span>
              </span>

              <span className="thesa-code-snippet__icon-wrap" aria-hidden="true">
                <span ref={sparksWrapRef} className="thesa-code-snippet__sparks">
                  {STAR_VECTORS.map((vec) => (
                    <svg
                      key={vec.id}
                      width={vec.size}
                      height={vec.size}
                      viewBox="0 0 12 12"
                      fill="none"
                      className={cn(
                        "thesa-code-snippet__spark",
                        vec.alt && "thesa-code-snippet__spark--alt",
                      )}
                    >
                      <path
                        d="M6 0.6L7.35 4.65L11.4 6L7.35 7.35L6 11.4L4.65 7.35L0.6 6L4.65 4.65L6 0.6Z"
                        fill="currentColor"
                      />
                    </svg>
                  ))}
                </span>

                <svg
                  width="15"
                  height="15"
                  viewBox="0 0 16 16"
                  fill="none"
                  className="thesa-code-snippet__svg"
                >
                  <circle
                    ref={ringRef}
                    cx="8"
                    cy="8"
                    r="6"
                    stroke="currentColor"
                    strokeWidth="1.2"
                    className="thesa-code-snippet__ring"
                  />
                  <g ref={sheetsRef} className="thesa-code-snippet__sheets">
                    <rect
                      x="5.25"
                      y="5.25"
                      width="7.5"
                      height="8.5"
                      rx="1.75"
                      stroke="currentColor"
                      strokeWidth="1.35"
                    />
                    <path
                      d="M10.5 5.25V3.75C10.5 2.92 9.83 2.25 9 2.25H4.25C3.42 2.25 2.75 2.92 2.75 3.75V9.5C2.75 10.33 3.42 11 4.25 11H5.25"
                      stroke="currentColor"
                      strokeWidth="1.35"
                      strokeLinecap="round"
                    />
                  </g>
                  <g ref={checkGroupRef} className="thesa-code-snippet__check-group">
                    <path
                      ref={checkPathRef}
                      d="M3.75 8.35L6.7 11.25L12.4 5.1"
                      stroke="currentColor"
                      strokeWidth="1.65"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </g>
                </svg>
              </span>

              <span className="thesa-code-snippet__copy-label">
                {isCopied ? "Copied" : "Copy"}
              </span>
            </button>
          ) : null}
        </div>
      ) : null}

      <div className="thesa-code-snippet__well">
        <pre className="thesa-code-snippet__pre">
          <code className="thesa-code-snippet__code">
            {lines.map((line, idx) => (
              <span key={idx} className="thesa-code-snippet__line">
                {showLineNumbers ? (
                  <span className="thesa-code-snippet__gutter" aria-hidden="true">
                    {idx + 1}
                  </span>
                ) : null}
                <span className="thesa-code-snippet__text">{line || " "}</span>
              </span>
            ))}
          </code>
        </pre>
      </div>

      <span className="thesa-code-snippet__sr" role="status" aria-live="polite">
        {isCopied ? "Snippet copied to clipboard" : ""}
      </span>
    </div>
  );
}

export default CodeSnippet;
