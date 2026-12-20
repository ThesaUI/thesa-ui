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

export type BarMeterTone = "neutral" | "success" | "warning" | "destructive";
export type BarMeterOrientation = "horizontal" | "vertical";
export type BarMeterVariant = "starlight" | "prism" | "shimmer" | "solid";

export interface BarMeterItem {
  id: string;
  label: string;
  value: number;
  max?: number;
  tone?: BarMeterTone;
}

export interface BarMeterProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  items: ReadonlyArray<BarMeterItem>;
  orientation?: BarMeterOrientation;
  variant?: BarMeterVariant;
  unit?: string;
  activeId?: string;
  onSelect?: (id: string) => void;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

interface StarParticle {
  id: string;
  x: number;
  y: number;
  size: number;
  kind: "star" | "dot";
  opacity: number;
}

const STAR_PARTICLES: readonly StarParticle[] = [
  { id: "s1", x: 8, y: 34, size: 6, kind: "star", opacity: 0.94 },
  { id: "s2", x: 19, y: 68, size: 2.2, kind: "dot", opacity: 0.8 },
  { id: "s3", x: 33, y: 28, size: 5, kind: "star", opacity: 0.88 },
  { id: "s4", x: 47, y: 66, size: 2.5, kind: "dot", opacity: 0.84 },
  { id: "s5", x: 61, y: 38, size: 6.5, kind: "star", opacity: 0.96 },
  { id: "s6", x: 76, y: 26, size: 2.2, kind: "dot", opacity: 0.78 },
  { id: "s7", x: 89, y: 60, size: 5.5, kind: "star", opacity: 0.92 },
];

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return "0";
  if (Number.isInteger(n)) return new Intl.NumberFormat("en-US").format(n);
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(n);
}

export function BarMeter({
  items,
  orientation = "horizontal",
  variant = "shimmer",
  unit = "",
  activeId,
  onSelect,
  effect,
  className,
  ref,
  ...rest
}: BarMeterProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Map<string, HTMLElement>>(new Map());
  const clipRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const innerRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const tipRailRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const sheenRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const readoutRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  const prevRatiosRef = useRef<Map<string, number>>(new Map());
  const barAnimsRef = useRef<JSAnimation[]>([]);
  const loopAnimsRef = useRef<JSAnimation[]>([]);
  const liftAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const sheenAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const readoutAnimsRef = useRef<Map<string, JSAnimation>>(new Map());

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref],
  );

  const computedItems = useMemo(() => {
    let globalMax = 0;
    for (const item of items) {
      const safeVal = Number.isFinite(item.value) ? Math.max(0, item.value) : 0;
      if (safeVal > globalMax) globalMax = safeVal;
    }
    const fallbackMax = globalMax > 0 ? globalMax : 100;

    return items.map((item) => {
      const safeVal = Number.isFinite(item.value) ? Math.max(0, item.value) : 0;
      const safeMax =
        item.max !== undefined && Number.isFinite(item.max) && item.max > 0
          ? item.max
          : fallbackMax;
      const ratio = Math.min(1, Math.max(0, safeVal / safeMax));
      return {
        ...item,
        safeVal,
        safeMax,
        ratio,
        tone: item.tone ?? "neutral",
      };
    });
  }, [items]);

  const ratiosSignature = useMemo(
    () => computedItems.map((i) => `${i.id}:${i.ratio.toFixed(4)}`).join("|"),
    [computedItems],
  );

  const applyInverseClip = useCallback(
    (id: string, p: number, dir: BarMeterOrientation) => {
      const safeP = Math.min(1, Math.max(0, p));
      const clip = clipRefs.current.get(id);
      const inner = innerRefs.current.get(id);
      const tipRail = tipRailRefs.current.get(id);
      if (!clip || !inner) return;

      if (dir === "horizontal") {
        const offsetPct = (safeP - 1) * 100;
        const offsetStr = `translate3d(${offsetPct.toFixed(2)}%, 0, 0)`;
        clip.style.transform = offsetStr;
        inner.style.transform = `translate3d(${(-offsetPct).toFixed(2)}%, 0, 0)`;
        if (tipRail) {
          tipRail.style.transform = offsetStr;
          tipRail.style.opacity = safeP > 0.03 ? "1" : "0";
        }
      } else {
        const offsetPct = (1 - safeP) * 100;
        const offsetStr = `translate3d(0, ${offsetPct.toFixed(2)}%, 0)`;
        clip.style.transform = offsetStr;
        inner.style.transform = `translate3d(0, ${(-offsetPct).toFixed(2)}%, 0)`;
        if (tipRail) {
          tipRail.style.transform = offsetStr;
          tipRail.style.opacity = safeP > 0.03 ? "1" : "0";
        }
      }
    },
    [],
  );

  const triggerBarEngage = useCallback(
    (id: string) => {
      if (prefersReducedMotion()) return;

      const sheen = sheenRefs.current.get(id);
      if (sheen) {
        sheenAnimsRef.current.get(id)?.cancel();
        const sheenAnim =
          orientation === "horizontal"
            ? animate(sheen, {
                translateX: ["-120%", "260%"],
                opacity: [0, 0.95, 0],
                duration: 540,
                ease: "out(2)",
                onComplete: () => {
                  sheen.style.transform = "";
                  sheen.style.opacity = "0";
                },
              })
            : animate(sheen, {
                translateY: ["140%", "-240%"],
                opacity: [0, 0.95, 0],
                duration: 540,
                ease: "out(2)",
                onComplete: () => {
                  sheen.style.transform = "";
                  sheen.style.opacity = "0";
                },
              });
        sheenAnimsRef.current.set(id, sheenAnim);
      }

      const readout = readoutRefs.current.get(id);
      if (readout) {
        readoutAnimsRef.current.get(id)?.cancel();
        const popAnim = animate(readout, {
          translateY: [0, -2.5, 0],
          scale: [1, 1.06, 1],
          ease: spring({ stiffness: 480, damping: 20, mass: 0.72 }),
          onComplete: () => {
            readout.style.transform = "";
          },
        });
        readoutAnimsRef.current.set(id, popAnim);
      }
    },
    [orientation],
  );

  // Track viewport & document visibility to pause continuous loops offscreen/hidden
  useEffect(() => {
    const node = rootRef.current;
    if (typeof window === "undefined" || !node) return;

    const handleVisibility = () => setDocVisible(!document.hidden);
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        (entries) => {
          const first = entries[0];
          if (first) setInView(first.isIntersecting);
        },
        { threshold: 0.05 },
      );
      observer.observe(node);
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      observer?.disconnect();
    };
  }, []);

  // Continuous ambient loops for prism gradient, starlight dust stream, and shimmer sweep
  useEffect(() => {
    for (const a of loopAnimsRef.current) a.cancel();
    loopAnimsRef.current = [];

    const root = rootRef.current;
    if (!root || variant === "solid" || !inView || !docVisible || prefersReducedMotion()) {
      return;
    }

    if (variant === "prism" || variant === "starlight") {
      const flows = root.querySelectorAll<HTMLElement>(".thesa-bar-meter__gradient-flow");
      if (flows.length > 0) {
        loopAnimsRef.current.push(
          animate(
            flows,
            orientation === "horizontal"
              ? {
                  translateX: ["0%", "-50%"],
                  duration: variant === "prism" ? 3200 : 4200,
                  loop: true,
                  ease: "linear",
                }
              : {
                  translateY: ["0%", "-50%"],
                  duration: variant === "prism" ? 3200 : 4200,
                  loop: true,
                  ease: "linear",
                },
          ),
        );
      }
    }

    if (variant === "starlight") {
      const streams = root.querySelectorAll<HTMLElement>(".thesa-bar-meter__star-stream");
      if (streams.length > 0) {
        loopAnimsRef.current.push(
          animate(
            streams,
            orientation === "horizontal"
              ? {
                  translateX: ["0%", "-50%"],
                  duration: 2800,
                  loop: true,
                  ease: "linear",
                }
              : {
                  translateY: ["-50%", "0%"],
                  duration: 2800,
                  loop: true,
                  ease: "linear",
                },
          ),
        );
      }
    }

    if (variant === "shimmer" || variant === "starlight") {
      const shines = root.querySelectorAll<HTMLElement>(".thesa-bar-meter__ambient-shine");
      shines.forEach((shineEl, idx) => {
        loopAnimsRef.current.push(
          animate(
            shineEl,
            orientation === "horizontal"
              ? {
                  translateX: ["-140%", "460%"],
                  duration: 2100,
                  delay: idx * 240,
                  loop: true,
                  loopDelay: 1200,
                  ease: "inOutSine",
                }
              : {
                  translateY: ["460%", "-140%"],
                  duration: 2100,
                  delay: idx * 240,
                  loop: true,
                  loopDelay: 1200,
                  ease: "inOutSine",
                },
          ),
        );
      });
    }

    return () => {
      for (const a of loopAnimsRef.current) a.cancel();
      loopAnimsRef.current = [];
    };
  }, [variant, orientation, inView, docVisible, ratiosSignature]);

  // Staggered inverse-clip spring glide on mount, data change, or orientation change
  useEffect(() => {
    for (const a of barAnimsRef.current) a.cancel();
    barAnimsRef.current = [];

    if (prefersReducedMotion()) {
      for (const item of computedItems) {
        applyInverseClip(item.id, item.ratio, orientation);
        prevRatiosRef.current.set(item.id, item.ratio);
      }
      return;
    }

    computedItems.forEach((item, idx) => {
      const startP = prevRatiosRef.current.get(item.id) ?? 0;
      const targetP = item.ratio;
      applyInverseClip(item.id, startP, orientation);

      const tracker = { p: startP };
      const anim = animate(tracker, {
        p: targetP,
        delay: idx * 55,
        ease: spring({ stiffness: 300, damping: 24, mass: 0.85 }),
        onUpdate: () => {
          applyInverseClip(item.id, tracker.p, orientation);
        },
        onComplete: () => {
          applyInverseClip(item.id, targetP, orientation);
          prevRatiosRef.current.set(item.id, targetP);
        },
      });
      barAnimsRef.current.push(anim);
    });

    return () => {
      for (const a of barAnimsRef.current) a.cancel();
      barAnimsRef.current = [];
    };
  }, [ratiosSignature, orientation, computedItems, applyInverseClip]);

  // Subtle row lift + shimmer sheen + readout pop when activeId changes
  useEffect(() => {
    if (activeId) {
      triggerBarEngage(activeId);
    }
  }, [activeId, triggerBarEngage]);

  // Subtle lift animation on hovered/active rows
  useEffect(() => {
    for (const item of computedItems) {
      const row = rowRefs.current.get(item.id);
      if (!row) continue;

      const engaged = hoveredId === item.id || activeId === item.id;
      liftAnimsRef.current.get(item.id)?.cancel();

      if (prefersReducedMotion()) {
        row.style.transform = "";
        continue;
      }

      if (engaged) {
        const anim = animate(row, {
          translateY: -2,
          ease: spring({ stiffness: 440, damping: 26, mass: 0.78 }),
        });
        liftAnimsRef.current.set(item.id, anim);
      } else {
        const anim = animate(row, {
          translateY: 0,
          ease: spring({ stiffness: 400, damping: 28, mass: 0.82 }),
          onComplete: () => {
            row.style.transform = "";
          },
        });
        liftAnimsRef.current.set(item.id, anim);
      }
    }
  }, [hoveredId, activeId, computedItems]);

  // Cleanup all animations on unmount
  useEffect(() => {
    return () => {
      for (const a of barAnimsRef.current) a.cancel();
      for (const a of loopAnimsRef.current) a.cancel();
      for (const a of liftAnimsRef.current.values()) a.cancel();
      for (const a of sheenAnimsRef.current.values()) a.cancel();
      for (const a of readoutAnimsRef.current.values()) a.cancel();
    };
  }, []);

  const isInteractive = Boolean(onSelect);
  const showGradientFlow = variant === "prism" || variant === "starlight";
  const showStarField = variant === "starlight";
  const showAmbientShine = variant === "shimmer" || variant === "starlight";

  return (
    <div
      ref={assignRef}
      className={cn("thesa-bar-meter", className)}
      data-orientation={orientation}
      data-variant={variant}
      data-interactive={isInteractive ? "true" : "false"}
      role="list"
      {...rest}
    >
      {effect ? (
        <span className="thesa-bar-meter__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-bar-meter__list">
        {computedItems.map((item) => {
          const isSelected = activeId === item.id;
          const isHovered = hoveredId === item.id;
          const isEngaged = isSelected || isHovered;
          const formatted = `${formatNumber(item.safeVal)}${unit}`;

          const initialClipTransform =
            orientation === "horizontal"
              ? `translate3d(${((item.ratio - 1) * 100).toFixed(2)}%, 0, 0)`
              : `translate3d(0, ${((1 - item.ratio) * 100).toFixed(2)}%, 0)`;
          const initialInnerTransform =
            orientation === "horizontal"
              ? `translate3d(${((1 - item.ratio) * 100).toFixed(2)}%, 0, 0)`
              : `translate3d(0, ${((item.ratio - 1) * 100).toFixed(2)}%, 0)`;

          const content = (
            <>
              <div className="thesa-bar-meter__meta">
                <span className="thesa-bar-meter__label">{item.label}</span>
                <span
                  ref={(node) => {
                    if (node) readoutRefs.current.set(item.id, node);
                    else readoutRefs.current.delete(item.id);
                  }}
                  className="thesa-bar-meter__readout"
                >
                  {formatted}
                </span>
              </div>

              <div className="thesa-bar-meter__track" aria-hidden="true">
                <span className="thesa-bar-meter__groove">
                  <span
                    ref={(node) => {
                      if (node) clipRefs.current.set(item.id, node);
                      else clipRefs.current.delete(item.id);
                    }}
                    className="thesa-bar-meter__fill-clip"
                    style={{ transform: initialClipTransform }}
                  >
                    <span
                      ref={(node) => {
                        if (node) innerRefs.current.set(item.id, node);
                        else innerRefs.current.delete(item.id);
                      }}
                      className="thesa-bar-meter__fill-inner"
                      style={{ transform: initialInnerTransform }}
                    >
                      <span className="thesa-bar-meter__fill-base" />

                      {showGradientFlow ? (
                        <span className="thesa-bar-meter__gradient-flow" />
                      ) : null}

                      {showStarField ? (
                        <span className="thesa-bar-meter__star-field">
                          <span className="thesa-bar-meter__star-stream">
                            {[0, 1].map((tileIdx) => (
                              <span key={tileIdx} className="thesa-bar-meter__star-tile">
                                {STAR_PARTICLES.map((p) =>
                                  p.kind === "star" ? (
                                    <svg
                                      key={`${tileIdx}-${p.id}`}
                                      className="thesa-bar-meter__star-glyph"
                                      width={p.size}
                                      height={p.size}
                                      viewBox="0 0 12 12"
                                      fill="none"
                                      style={{
                                        left: `${orientation === "horizontal" ? p.x : p.y}%`,
                                        top: `${orientation === "horizontal" ? p.y : p.x}%`,
                                        opacity: p.opacity,
                                      }}
                                    >
                                      <path
                                        d="M6 0.5L7.3 4.7L11.5 6L7.3 7.3L6 11.5L4.7 7.3L0.5 6L4.7 4.7Z"
                                        fill="currentColor"
                                      />
                                    </svg>
                                  ) : (
                                    <span
                                      key={`${tileIdx}-${p.id}`}
                                      className="thesa-bar-meter__star-dot"
                                      style={{
                                        left: `${orientation === "horizontal" ? p.x : p.y}%`,
                                        top: `${orientation === "horizontal" ? p.y : p.x}%`,
                                        width: `${p.size}px`,
                                        height: `${p.size}px`,
                                        opacity: p.opacity,
                                      }}
                                    />
                                  ),
                                )}
                              </span>
                            ))}
                          </span>
                        </span>
                      ) : null}

                      {showAmbientShine ? (
                        <span className="thesa-bar-meter__ambient-shine" />
                      ) : null}

                      <span
                        ref={(node) => {
                          if (node) sheenRefs.current.set(item.id, node);
                          else sheenRefs.current.delete(item.id);
                        }}
                        className="thesa-bar-meter__sheen"
                      />
                    </span>
                  </span>
                </span>

                {/* Unclipped leading-edge glowing comet dot synchronized 1:1 with fill edge */}
                <span className="thesa-bar-meter__tip-stage">
                  <span
                    ref={(node) => {
                      if (node) tipRailRefs.current.set(item.id, node);
                      else tipRailRefs.current.delete(item.id);
                    }}
                    className="thesa-bar-meter__tip-rail"
                    style={{
                      transform: initialClipTransform,
                      opacity: item.ratio > 0.03 ? 1 : 0,
                    }}
                  >
                    <span className="thesa-bar-meter__tip-anchor">
                      <span className="thesa-bar-meter__tip-aura" />
                      <span className="thesa-bar-meter__tip-dot" />
                    </span>
                  </span>
                </span>
              </div>
            </>
          );

          const commonHandlers = {
            onPointerEnter: () => {
              setHoveredId(item.id);
              triggerBarEngage(item.id);
            },
            onPointerLeave: () => {
              setHoveredId((prev) => (prev === item.id ? null : prev));
            },
          };

          if (isInteractive) {
            return (
              <div key={item.id} role="listitem" className="thesa-bar-meter__slot">
                <button
                  ref={(node) => {
                    if (node) rowRefs.current.set(item.id, node);
                    else rowRefs.current.delete(item.id);
                  }}
                  type="button"
                  className="thesa-bar-meter__item"
                  data-tone={item.tone}
                  data-selected={isSelected ? "true" : "false"}
                  data-state={isEngaged ? "active" : "idle"}
                  aria-pressed={isSelected}
                  onClick={() => onSelect?.(item.id)}
                  {...commonHandlers}
                >
                  {content}
                </button>
              </div>
            );
          }

          return (
            <div key={item.id} role="listitem" className="thesa-bar-meter__slot">
              <div
                ref={(node) => {
                  if (node) rowRefs.current.set(item.id, node);
                  else rowRefs.current.delete(item.id);
                }}
                className="thesa-bar-meter__item"
                data-tone={item.tone}
                data-selected={isSelected ? "true" : "false"}
                data-state={isEngaged ? "active" : "idle"}
                {...commonHandlers}
              >
                {content}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export default BarMeter;
