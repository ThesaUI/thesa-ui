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

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(target: Ref<T> | undefined, node: T | null): void {
  if (!target) return;
  if (typeof target === "function") {
    target(node);
  } else {
    (target as { current: T | null }).current = node;
  }
}

const SPARK_VECTORS: ReadonlyArray<readonly [number, number]> = [
  [-19, -17],
  [19, -16],
  [18, 18],
  [-18, 17],
];

const SPARK_SIZES: readonly number[] = [9, 8, 8.5, 7.5];

export type StepStatus = "upcoming" | "current" | "complete" | "error";

export interface StepTrackItem {
  id: string;
  title: string;
  description?: string;
  status?: StepStatus;
}

export interface StepTrackProps extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  /** Ordered sequence of workflow steps. */
  steps: ReadonlyArray<StepTrackItem>;
  /** 0-indexed active step used to derive status when an item omits explicit status. */
  activeStep?: number;
  /** Layout axis of the track. */
  orientation?: "horizontal" | "vertical";
  /** Optional handler making step nodes interactive buttons. */
  onStepSelect?: (index: number) => void;
  /** Accessible label for the progress navigation landmark. */
  ariaLabel?: string;
  /** Optional decorative effect layer rendered behind content. */
  effect?: ReactNode;
  /** Forwarded ref to the root `<nav>` element. */
  ref?: Ref<HTMLElement>;
}

function resolveStatus(
  item: StepTrackItem,
  index: number,
  activeStep: number,
): StepStatus {
  if (item.status) return item.status;
  if (index < activeStep) return "complete";
  if (index === activeStep) return "current";
  return "upcoming";
}

export function StepTrack({
  steps,
  activeStep = 0,
  orientation = "horizontal",
  onStepSelect,
  ariaLabel = "Progress steps",
  effect,
  className,
  ref,
  ...rest
}: StepTrackProps) {
  const resolved = useMemo(
    () =>
      steps.map((step, index) => ({
        step,
        index,
        status: resolveStatus(step, index, activeStep),
      })),
    [steps, activeStep],
  );

  const [inView, setInView] = useState(true);
  const [docVisible, setDocVisible] = useState(true);

  const rootRef = useRef<HTMLElement | null>(null);
  const railFillRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const railShimmerRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const nodeRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const haloRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const burstRingRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const burstSparksRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const checkPathRefs = useRef<Map<string, SVGPathElement>>(new Map());
  const prevStatusRef = useRef<Map<string, StepStatus>>(new Map());
  const prevRailFilledRef = useRef<Map<string, boolean>>(new Map());
  const animsRef = useRef<Map<string, JSAnimation>>(new Map());
  const burstAnimsRef = useRef<Map<string, JSAnimation[]>>(new Map());
  const loopAnimsRef = useRef<JSAnimation[]>([]);
  const hoveredStepRef = useRef<Set<string>>(new Set());

  const triggerNodeBurst = useCallback((stepId: string) => {
    if (prefersReducedMotion()) return;

    const existing = burstAnimsRef.current.get(stepId);
    if (existing) {
      for (const a of existing) a.cancel();
    }
    const created: JSAnimation[] = [];

    const ring = burstRingRefs.current.get(stepId);
    if (ring) {
      created.push(
        animate(ring, {
          scale: [0.55, 2.05],
          opacity: [0.95, 0],
          duration: 460,
          ease: "out(3)",
        }),
      );
    }

    const sparksWrap = burstSparksRefs.current.get(stepId);
    if (sparksWrap) {
      const sparkEls = sparksWrap.querySelectorAll<SVGSVGElement>(
        ".thesa-step-track__burst-spark",
      );
      sparkEls.forEach((sparkEl, idx) => {
        const vec = SPARK_VECTORS[idx] ?? [16, -16];
        created.push(
          animate(sparkEl, {
            translateX: [0, vec[0]],
            translateY: [0, vec[1]],
            scale: [0.4, 1.18, 0],
            rotate: [0, idx % 2 === 0 ? -135 : 135],
            opacity: [1, 1, 0],
            duration: 480,
            ease: "out(3)",
          }),
        );
      });
    }

    burstAnimsRef.current.set(stepId, created);
  }, []);

  // Track viewport visibility and document.hidden to pause continuous shimmer/halo loops
  useEffect(() => {
    const node = rootRef.current;
    if (typeof window === "undefined" || !node) return;

    const handleVisibility = () => {
      setDocVisible(!document.hidden);
    };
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

  // Step completion burst + checkmark draw + capsule connector scale fill
  useEffect(() => {
    const reduced = prefersReducedMotion();

    resolved.forEach(({ step, index, status }) => {
      const nodeEl = nodeRefs.current.get(step.id);
      const checkEl = checkPathRefs.current.get(step.id);
      const prevStatus = prevStatusRef.current.get(step.id);

      // Pop medallion, draw 1:1 checkmark, and fire mini starlight burst on complete arrival
      if (status === "complete") {
        if (checkEl) {
          const checkKey = `check:${step.id}`;
          animsRef.current.get(checkKey)?.cancel();

          if (reduced) {
            checkEl.style.strokeDasharray = "";
            checkEl.style.strokeDashoffset = "";
            checkEl.style.opacity = "1";
          } else if (prevStatus !== undefined && prevStatus !== "complete") {
            const drawable = createDrawable(checkEl);
            const anim = animate(drawable, {
              draw: ["0 0", "0 1"],
              duration: 300,
              ease: "outCubic",
            });
            animsRef.current.set(checkKey, anim);
          }
        }

        if (nodeEl && !reduced && prevStatus !== undefined && prevStatus !== "complete") {
          const popKey = `pop:${step.id}`;
          animsRef.current.get(popKey)?.cancel();
          const popAnim = animate(nodeEl, {
            scale: [0.84, 1.12, 1],
            ease: spring({ stiffness: 520, damping: 21, mass: 0.8 }),
          });
          animsRef.current.set(popKey, popAnim);
          triggerNodeBurst(step.id);
        }
      } else if (
        status === "current" &&
        nodeEl &&
        !reduced &&
        prevStatus !== undefined &&
        prevStatus !== "current"
      ) {
        const popKey = `pop:${step.id}`;
        animsRef.current.get(popKey)?.cancel();
        const popAnim = animate(nodeEl, {
          scale: [0.9, 1.04, 1],
          ease: spring({ stiffness: 460, damping: 24, mass: 0.85 }),
        });
        animsRef.current.set(popKey, popAnim);
      }

      prevStatusRef.current.set(step.id, status);

      // Animate rounded capsule connector via scaleX / scaleY
      if (index < resolved.length - 1) {
        const fillEl = railFillRefs.current.get(step.id);
        const filled = status === "complete";
        const prevFilled = prevRailFilledRef.current.get(step.id);

        if (fillEl) {
          const railKey = `rail:${step.id}`;
          animsRef.current.get(railKey)?.cancel();

          if (reduced || prevFilled === undefined) {
            fillEl.style.transform =
              orientation === "horizontal"
                ? `scaleX(${filled ? 1 : 0})`
                : `scaleY(${filled ? 1 : 0})`;
          } else if (prevFilled !== filled) {
            const anim =
              orientation === "horizontal"
                ? animate(fillEl, {
                    scaleX: filled ? [0, 1] : [1, 0],
                    ease: spring({ stiffness: 360, damping: 28, mass: 0.9 }),
                  })
                : animate(fillEl, {
                    scaleY: filled ? [0, 1] : [1, 0],
                    ease: spring({ stiffness: 360, damping: 28, mass: 0.9 }),
                  });
            animsRef.current.set(railKey, anim);
          }
        }
        prevRailFilledRef.current.set(step.id, filled);
      }
    });
  }, [resolved, orientation, triggerNodeBurst]);

  // Continuous luminous shimmer flow on completed rails + living glow halo on active node
  useEffect(() => {
    for (const anim of loopAnimsRef.current) anim.cancel();
    loopAnimsRef.current = [];

    const shouldLoop = inView && docVisible && !prefersReducedMotion();

    resolved.forEach(({ step, index, status }) => {
      const shimmerEl = railShimmerRefs.current.get(step.id);
      if (shimmerEl && index < resolved.length - 1) {
        if (shouldLoop && status === "complete") {
          const shimmerAnim =
            orientation === "horizontal"
              ? animate(shimmerEl, {
                  translateX: ["-140%", "260%"],
                  duration: 2100,
                  delay: index * 240,
                  ease: "inOut(2)",
                  loop: true,
                })
              : animate(shimmerEl, {
                  translateY: ["-140%", "260%"],
                  duration: 2100,
                  delay: index * 240,
                  ease: "inOut(2)",
                  loop: true,
                });
          loopAnimsRef.current.push(shimmerAnim);
        } else {
          shimmerEl.style.transform =
            orientation === "horizontal"
              ? "translate3d(-140%, 0, 0)"
              : "translate3d(0, -140%, 0)";
        }
      }

      const haloEl = haloRefs.current.get(step.id);
      if (haloEl) {
        if (shouldLoop && status === "current") {
          loopAnimsRef.current.push(
            animate(haloEl, {
              scale: [1, 1.28, 1],
              opacity: [0.58, 0.2, 0.58],
              duration: 2400,
              ease: "inOut(2)",
              loop: true,
            }),
          );
        } else {
          haloEl.style.transform = "scale(1)";
          haloEl.style.opacity = status === "current" ? "0.38" : "0";
        }
      }
    });

    return () => {
      for (const anim of loopAnimsRef.current) anim.cancel();
      loopAnimsRef.current = [];
    };
  }, [resolved, orientation, inView, docVisible]);

  useEffect(() => {
    const activeAnims = animsRef.current;
    const activeBursts = burstAnimsRef.current;
    return () => {
      activeAnims.forEach((anim) => anim.cancel());
      activeAnims.clear();
      activeBursts.forEach((list) => {
        for (const anim of list) anim.cancel();
      });
      activeBursts.clear();
      for (const anim of loopAnimsRef.current) anim.cancel();
      loopAnimsRef.current = [];
    };
  }, []);

  const animateNodeInteraction = useCallback(
    (stepId: string, phase: "enter" | "leave" | "down" | "up") => {
      if (prefersReducedMotion()) return;
      const nodeEl = nodeRefs.current.get(stepId);
      if (!nodeEl) return;
      const key = `interact:${stepId}`;
      animsRef.current.get(key)?.cancel();

      let anim: JSAnimation;
      if (phase === "enter") {
        hoveredStepRef.current.add(stepId);
        anim = animate(nodeEl, {
          translateY: -2,
          scale: 1.06,
          ease: spring({ stiffness: 500, damping: 24, mass: 0.8 }),
        });
      } else if (phase === "down") {
        anim = animate(nodeEl, {
          translateY: 0,
          scale: 0.93,
          duration: 70,
          ease: "outQuad",
        });
      } else if (phase === "up") {
        const isHover = hoveredStepRef.current.has(stepId);
        anim = animate(nodeEl, {
          translateY: isHover ? -2 : 0,
          scale: isHover ? 1.06 : 1,
          ease: spring({ stiffness: 540, damping: 24, mass: 0.8 }),
        });
      } else {
        hoveredStepRef.current.delete(stepId);
        anim = animate(nodeEl, {
          translateY: 0,
          scale: 1,
          ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
        });
      }
      animsRef.current.set(key, anim);
    },
    [],
  );

  const handleStepPointerDown = (
    stepId: string,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (event.button === 0) {
      animateNodeInteraction(stepId, "down");
    }
  };

  const allComplete =
    resolved.length > 0 && resolved.every((entry) => entry.status === "complete");
  const hasError = resolved.some((entry) => entry.status === "error");
  const trackState = hasError ? "error" : allComplete ? "complete" : "active";

  return (
    <nav
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      aria-label={ariaLabel}
      data-state={trackState}
      data-orientation={orientation}
      data-active-step={activeStep}
      className={cn(
        "thesa-step-track",
        orientation === "vertical"
          ? "thesa-step-track--vertical"
          : "thesa-step-track--horizontal",
        className,
      )}
      {...rest}
    >
      {effect ? (
        <span className="thesa-step-track__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <ol className="thesa-step-track__list">
        {resolved.map(({ step, index, status }) => {
          const isLast = index === resolved.length - 1;
          const isInteractive = typeof onStepSelect === "function";
          const stepNumber = String(index + 1).padStart(2, "0");

          const nodeBadge = (
            <span className="thesa-step-track__node-wrap" aria-hidden="true">
              {status === "current" ? (
                <span
                  ref={(node) => {
                    if (node) {
                      haloRefs.current.set(step.id, node);
                    } else {
                      haloRefs.current.delete(step.id);
                    }
                  }}
                  className="thesa-step-track__halo"
                />
              ) : null}

              <span className="thesa-step-track__burst">
                <span
                  ref={(node) => {
                    if (node) {
                      burstRingRefs.current.set(step.id, node);
                    } else {
                      burstRingRefs.current.delete(step.id);
                    }
                  }}
                  className="thesa-step-track__burst-ring"
                />
                <span
                  ref={(node) => {
                    if (node) {
                      burstSparksRefs.current.set(step.id, node);
                    } else {
                      burstSparksRefs.current.delete(step.id);
                    }
                  }}
                  className="thesa-step-track__burst-sparks"
                >
                  {SPARK_SIZES.map((sparkSize, sparkIdx) => (
                    <svg
                      key={sparkIdx}
                      className="thesa-step-track__burst-spark"
                      viewBox="0 0 12 12"
                      width={sparkSize}
                      height={sparkSize}
                    >
                      <path
                        d="M6 0.6 L7.3 4.7 L11.4 6 L7.3 7.3 L6 11.4 L4.7 7.3 L0.6 6 L4.7 4.7 Z"
                        fill="currentColor"
                      />
                    </svg>
                  ))}
                </span>
              </span>

              <span
                ref={(node) => {
                  if (node) {
                    nodeRefs.current.set(step.id, node);
                  } else {
                    nodeRefs.current.delete(step.id);
                  }
                }}
                className="thesa-step-track__node"
                data-status={status}
              >
                {status === "complete" ? (
                  <svg
                    className="thesa-step-track__check"
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    fill="none"
                  >
                    <path
                      ref={(node) => {
                        if (node) {
                          checkPathRefs.current.set(step.id, node);
                        } else {
                          checkPathRefs.current.delete(step.id);
                        }
                      }}
                      d="M3.75 8.25L6.75 11.25L12.25 4.75"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : status === "error" ? (
                  <svg
                    className="thesa-step-track__error-icon"
                    viewBox="0 0 16 16"
                    width="14"
                    height="14"
                    fill="none"
                  >
                    <path
                      d="M5 5l6 6M11 5l-6 6"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  <span className="thesa-step-track__index">{stepNumber}</span>
                )}
              </span>
            </span>
          );

          const labelBlock = (
            <span className="thesa-step-track__meta">
              <span className="thesa-step-track__title">{step.title}</span>
              {step.description ? (
                <span className="thesa-step-track__desc">{step.description}</span>
              ) : null}
            </span>
          );

          return (
            <li
              key={step.id}
              className="thesa-step-track__item"
              data-status={status}
              aria-current={status === "current" ? "step" : undefined}
            >
              <div className="thesa-step-track__head">
                {isInteractive ? (
                  <button
                    type="button"
                    className="thesa-step-track__trigger"
                    onClick={() => onStepSelect(index)}
                    onPointerEnter={() => animateNodeInteraction(step.id, "enter")}
                    onPointerLeave={() => animateNodeInteraction(step.id, "leave")}
                    onPointerDown={(e) => handleStepPointerDown(step.id, e)}
                    onPointerUp={() => animateNodeInteraction(step.id, "up")}
                    onPointerCancel={() => animateNodeInteraction(step.id, "leave")}
                    aria-current={status === "current" ? "step" : undefined}
                  >
                    {nodeBadge}
                    {orientation === "vertical" ? labelBlock : null}
                  </button>
                ) : (
                  <div className="thesa-step-track__static">
                    {nodeBadge}
                    {orientation === "vertical" ? labelBlock : null}
                  </div>
                )}

                {!isLast ? (
                  <div className="thesa-step-track__rail" aria-hidden="true">
                    <span
                      ref={(node) => {
                        if (node) {
                          railFillRefs.current.set(step.id, node);
                        } else {
                          railFillRefs.current.delete(step.id);
                        }
                      }}
                      className="thesa-step-track__rail-fill"
                      data-filled={status === "complete" ? "true" : "false"}
                    >
                      <span
                        ref={(node) => {
                          if (node) {
                            railShimmerRefs.current.set(step.id, node);
                          } else {
                            railShimmerRefs.current.delete(step.id);
                          }
                        }}
                        className="thesa-step-track__rail-shimmer"
                      />
                    </span>
                  </div>
                ) : null}
              </div>

              {orientation === "horizontal" ? (
                isInteractive ? (
                  <button
                    type="button"
                    className="thesa-step-track__label-btn"
                    onClick={() => onStepSelect(index)}
                    onPointerEnter={() => animateNodeInteraction(step.id, "enter")}
                    onPointerLeave={() => animateNodeInteraction(step.id, "leave")}
                    onPointerDown={(e) => handleStepPointerDown(step.id, e)}
                    onPointerUp={() => animateNodeInteraction(step.id, "up")}
                    onPointerCancel={() => animateNodeInteraction(step.id, "leave")}
                    tabIndex={-1}
                  >
                    {labelBlock}
                  </button>
                ) : (
                  <div className="thesa-step-track__label-static">{labelBlock}</div>
                )
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default StepTrack;
