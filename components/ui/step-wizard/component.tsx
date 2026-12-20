"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useId,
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

function assignRef<T>(target: Ref<T> | undefined, node: T | null) {
  if (!target) return;
  if (typeof target === "function") {
    target(node);
  } else {
    target.current = node;
  }
}

export interface StepWizardStep {
  id: string;
  title: string;
  subtitle?: string;
  content: ReactNode;
}

export interface StepWizardProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  steps: ReadonlyArray<StepWizardStep>;
  activeStep?: number;
  defaultStep?: number;
  onStepChange?: (idx: number) => void;
  onComplete?: () => void;
  completeLabel?: string;
  ariaLabel?: string;
  effect?: ReactNode;
}

const MEDALLION_SPARKS: ReadonlyArray<{ x: number; y: number; rot: number; tone: number }> = [
  { x: -16, y: -14, rot: -45, tone: 0 },
  { x: 16, y: -15, rot: 40, tone: 1 },
  { x: -15, y: 14, rot: 35, tone: 2 },
  { x: 17, y: 13, rot: -38, tone: 3 },
];

const COMPLETE_SPARKS: ReadonlyArray<{ x: number; y: number; rot: number; tone: number }> = [
  { x: -30, y: -22, rot: -48, tone: 0 },
  { x: -10, y: -30, rot: 32, tone: 1 },
  { x: 14, y: -28, rot: -34, tone: 2 },
  { x: 32, y: -18, rot: 46, tone: 3 },
  { x: 28, y: 16, rot: -40, tone: 0 },
  { x: -26, y: 18, rot: 38, tone: 1 },
];

export function StepWizard({
  ref,
  steps,
  activeStep,
  defaultStep = 0,
  onStepChange,
  onComplete,
  completeLabel = "Complete",
  ariaLabel,
  effect,
  className,
  id,
  "aria-label": nativeAriaLabel,
  ...rest
}: StepWizardProps) {
  const generatedId = useId();
  const wizardId = id ?? generatedId;

  const maxIndex = Math.max(0, steps.length - 1);
  const clamp = useCallback(
    (idx: number) => Math.max(0, Math.min(maxIndex, idx)),
    [maxIndex],
  );

  const isControlled = activeStep !== undefined;
  const [internalStep, setInternalStep] = useState<number>(() => clamp(defaultStep));
  const currentStep = clamp(isControlled ? activeStep : internalStep);
  const [completed, setCompleted] = useState<boolean>(false);
  const [inView, setInView] = useState<boolean>(true);
  const [docVisible, setDocVisible] = useState<boolean>(true);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const checkPathRefs = useRef<Array<SVGPathElement | null>>([]);
  const medallionRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const medallionSparkRefs = useRef<Map<number, Array<SVGSVGElement | null>>>(new Map());
  const connectorFillRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const connectorSheenRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const sparkRefs = useRef<Array<SVGSVGElement | null>>([]);
  const backBtnRef = useRef<HTMLButtonElement | null>(null);
  const nextBtnRef = useRef<HTMLButtonElement | null>(null);
  const ctaSheenRef = useRef<HTMLSpanElement | null>(null);

  const stageAnimRef = useRef<JSAnimation | null>(null);
  const checkAnimsRef = useRef<JSAnimation[]>([]);
  const connectorAnimsRef = useRef<JSAnimation[]>([]);
  const sheenLoopAnimsRef = useRef<JSAnimation[]>([]);
  const sparkAnimsRef = useRef<JSAnimation[]>([]);
  const ctaSheenAnimRef = useRef<JSAnimation | null>(null);
  const btnAnimsRef = useRef<Map<string, JSAnimation>>(new Map());

  const prevStepRef = useRef<number>(currentStep);

  // Track viewport visibility and document visibility for ambient connector shimmer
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

  // Animate capsule connector fills when currentStep or completed changes
  useEffect(() => {
    for (const a of connectorAnimsRef.current) a.cancel();
    connectorAnimsRef.current = [];

    const reduced = prefersReducedMotion();
    const count = Math.max(0, steps.length - 1);

    for (let i = 0; i < count; i += 1) {
      const fill = connectorFillRefs.current[i];
      if (!fill) continue;
      const isFilled = completed || i < currentStep;
      const targetX = isFilled ? "0%" : "-100%";

      if (reduced) {
        fill.style.transform = `translate3d(${targetX}, 0, 0)`;
      } else {
        connectorAnimsRef.current.push(
          animate(fill, {
            translateX: targetX,
            ease: spring({ stiffness: 360, damping: 28, mass: 0.85 }),
          }),
        );
      }
    }
  }, [currentStep, completed, steps.length]);

  // Ambient flowing luminous shimmer along filled capsule connectors (pauses offscreen/hidden/reduced-motion)
  useEffect(() => {
    for (const a of sheenLoopAnimsRef.current) a.cancel();
    sheenLoopAnimsRef.current = [];

    if (!inView || !docVisible || prefersReducedMotion()) {
      for (const sheen of connectorSheenRefs.current) {
        if (sheen) {
          sheen.style.opacity = "0";
          sheen.style.transform = "";
        }
      }
      return;
    }

    const count = Math.max(0, steps.length - 1);
    for (let i = 0; i < count; i += 1) {
      const sheen = connectorSheenRefs.current[i];
      if (!sheen) continue;
      const isFilled = completed || i < currentStep;
      if (!isFilled) {
        sheen.style.opacity = "0";
        sheen.style.transform = "";
        continue;
      }

      sheenLoopAnimsRef.current.push(
        animate(sheen, {
          translateX: ["-140%", "260%"],
          opacity: [0, 0.95, 0],
          duration: 1650,
          delay: i * 240,
          loop: true,
          ease: "inOut(2)",
        }),
      );
    }

    return () => {
      for (const a of sheenLoopAnimsRef.current) a.cancel();
      sheenLoopAnimsRef.current = [];
    };
  }, [currentStep, completed, steps.length, inView, docVisible]);

  const animateCompletedMedallion = useCallback((idx: number) => {
    if (prefersReducedMotion()) return;
    const medallion = medallionRefs.current[idx];
    if (medallion) {
      checkAnimsRef.current.push(
        animate(medallion, {
          scale: [0.72, 1.18, 1],
          ease: spring({ stiffness: 480, damping: 20, mass: 0.72 }),
          onComplete: () => {
            medallion.style.transform = "";
          },
        }),
      );
    }

    // 4-star starlight arrival burst around completed medallion
    const sparks = medallionSparkRefs.current.get(idx) ?? [];
    sparks.forEach((sparkEl, sIdx) => {
      const vec = MEDALLION_SPARKS[sIdx];
      if (!sparkEl || !vec) return;
      checkAnimsRef.current.push(
        animate(sparkEl, {
          translateX: [0, vec.x],
          translateY: [0, vec.y],
          scale: [0.25, 1.15, 0],
          rotate: [0, vec.rot],
          opacity: [0, 1, 0],
          duration: 500,
          delay: sIdx * 24,
          ease: "out(3)",
          onComplete: () => {
            sparkEl.style.transform = "";
            sparkEl.style.opacity = "0";
          },
        }),
      );
    });

    // Crisp 1:1 createDrawable checkmark stroke draw
    window.requestAnimationFrame(() => {
      const checkPath = checkPathRefs.current[idx];
      if (!checkPath) return;
      const drawables = createDrawable(checkPath, 0, 0);
      checkAnimsRef.current.push(
        animate(drawables, {
          draw: "0 1",
          duration: 300,
          ease: "out(3)",
        }),
      );
    });
  }, []);

  // Directional stage slide + completion medallion burst when step advances
  useEffect(() => {
    const prev = prevStepRef.current;
    prevStepRef.current = currentStep;
    const didChange = prev !== currentStep;
    const direction = currentStep >= prev ? 1 : -1;

    stageAnimRef.current?.cancel();
    for (const a of checkAnimsRef.current) a.cancel();
    checkAnimsRef.current = [];

    if (!didChange || prefersReducedMotion()) {
      if (stageRef.current) {
        stageRef.current.style.transform = "";
        stageRef.current.style.opacity = "1";
      }
      return;
    }

    const stage = stageRef.current;
    if (stage) {
      stageAnimRef.current = animate(stage, {
        translateX: [direction * 22, 0],
        opacity: [0, 1],
        ease: spring({ stiffness: 400, damping: 29, mass: 0.84 }),
        onComplete: () => {
          stage.style.transform = "";
        },
      });
    }

    if (direction > 0) {
      animateCompletedMedallion(currentStep - 1);
    }
  }, [currentStep, animateCompletedMedallion]);

  useEffect(() => {
    const btnMap = btnAnimsRef.current;
    return () => {
      stageAnimRef.current?.cancel();
      for (const a of checkAnimsRef.current) a.cancel();
      for (const a of connectorAnimsRef.current) a.cancel();
      for (const a of sheenLoopAnimsRef.current) a.cancel();
      for (const a of sparkAnimsRef.current) a.cancel();
      ctaSheenAnimRef.current?.cancel();
      btnMap.forEach((anim) => anim.cancel());
      btnMap.clear();
    };
  }, []);

  const fireStarlight = useCallback(() => {
    if (prefersReducedMotion()) return;
    for (const a of sparkAnimsRef.current) a.cancel();
    sparkAnimsRef.current = [];

    sparkRefs.current.forEach((spark, idx) => {
      const vec = COMPLETE_SPARKS[idx];
      if (!spark || !vec) return;
      sparkAnimsRef.current.push(
        animate(spark, {
          translateX: [0, vec.x],
          translateY: [0, vec.y],
          scale: [0.3, 1.25, 0],
          rotate: [0, vec.rot],
          opacity: [0, 1, 0],
          duration: 600,
          delay: idx * 28,
          ease: "out(3)",
          onComplete: () => {
            spark.style.transform = "";
            spark.style.opacity = "0";
          },
        }),
      );
    });
  }, []);

  const sweepCtaSheen = useCallback(() => {
    const sheen = ctaSheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    ctaSheenAnimRef.current?.cancel();
    ctaSheenAnimRef.current = animate(sheen, {
      translateX: ["-140%", "230%"],
      opacity: [0, 0.9, 0],
      duration: 540,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.transform = "";
        sheen.style.opacity = "0";
      },
    });
  }, []);

  const goToStep = useCallback(
    (nextIdx: number) => {
      const clamped = clamp(nextIdx);
      setCompleted(false);
      if (!isControlled) {
        setInternalStep(clamped);
      }
      if (clamped !== currentStep) {
        onStepChange?.(clamped);
      }
    },
    [clamp, currentStep, isControlled, onStepChange],
  );

  const handleComplete = useCallback(() => {
    setCompleted(true);
    animateCompletedMedallion(maxIndex);
    fireStarlight();
    onComplete?.();
  }, [animateCompletedMedallion, fireStarlight, maxIndex, onComplete]);

  const animateButtonPress = useCallback(
    (key: "back" | "next", el: HTMLButtonElement | null, pressed: boolean) => {
      if (!el || prefersReducedMotion()) return;
      btnAnimsRef.current.get(key)?.cancel();
      const anim = pressed
        ? animate(el, {
            scale: 0.97,
            duration: 70,
            ease: "outQuad",
          })
        : animate(el, {
            scale: 1,
            ease: spring({ stiffness: 520, damping: 24, mass: 0.78 }),
            onComplete: () => {
              el.style.transform = "";
            },
          });
      btnAnimsRef.current.set(key, anim);
    },
    [],
  );

  const handleBtnPointerDown = (
    key: "back" | "next",
    el: HTMLButtonElement | null,
    disabled: boolean,
    event: PointerEvent<HTMLButtonElement>,
  ) => {
    if (!disabled && event.button === 0) {
      animateButtonPress(key, el, true);
    }
  };

  const activeData = steps[currentStep];
  const isFirst = currentStep === 0;
  const isLast = currentStep === maxIndex;

  return (
    <div
      ref={(node) => {
        rootRef.current = node;
        assignRef(ref, node);
      }}
      id={wizardId}
      role="region"
      aria-label={ariaLabel ?? nativeAriaLabel ?? "Multi-step workflow"}
      className={cn("thesa-step-wizard", className)}
      data-state={completed ? "completed" : "active"}
      data-step={currentStep}
      data-completed={completed ? "true" : "false"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-step-wizard__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-step-wizard__card">
        <div
          className="thesa-step-wizard__stepper"
          role="tablist"
          aria-label="Workflow steps"
        >
          {steps.map((step, idx) => {
            const isActive = idx === currentStep;
            const isDone = completed || idx < currentStep;
            const hasConnector = idx < steps.length - 1;
            const connectorFilled = completed || idx < currentStep;

            return (
              <Fragment key={step.id}>
                <button
                  type="button"
                  role="tab"
                  id={`${wizardId}-tab-${step.id}`}
                  aria-selected={isActive}
                  aria-controls={`${wizardId}-panel`}
                  className="thesa-step-wizard__tab"
                  data-active={isActive ? "true" : "false"}
                  data-done={isDone ? "true" : "false"}
                  onClick={() => goToStep(idx)}
                >
                  <span className="thesa-step-wizard__medallion-wrap">
                    <span className="thesa-step-wizard__medallion-sparks" aria-hidden="true">
                      {MEDALLION_SPARKS.map((vec, sIdx) => (
                        <svg
                          key={sIdx}
                          ref={(node) => {
                            const list = medallionSparkRefs.current.get(idx) ?? [];
                            list[sIdx] = node;
                            medallionSparkRefs.current.set(idx, list);
                          }}
                          className="thesa-step-wizard__star"
                          data-tone={vec.tone}
                          width="9"
                          height="9"
                          viewBox="0 0 10 10"
                          fill="none"
                        >
                          <path
                            d="M5 0.5L6.1 3.9L9.5 5L6.1 6.1L5 9.5L3.9 6.1L0.5 5L3.9 3.9L5 0.5Z"
                            fill="currentColor"
                          />
                        </svg>
                      ))}
                    </span>

                    <span
                      ref={(node) => {
                        medallionRefs.current[idx] = node;
                      }}
                      className="thesa-step-wizard__medallion"
                      data-active={isActive ? "true" : "false"}
                      data-done={isDone ? "true" : "false"}
                      aria-hidden="true"
                    >
                      {isDone ? (
                        <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
                          <path
                            ref={(node) => {
                              checkPathRefs.current[idx] = node;
                            }}
                            d="M2.5 6.2L4.9 8.6L9.5 3.6"
                            stroke="currentColor"
                            strokeWidth="1.75"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      ) : (
                        <span>{idx + 1}</span>
                      )}
                    </span>
                  </span>

                  <span className="thesa-step-wizard__tab-title">{step.title}</span>
                </button>

                {hasConnector ? (
                  <span
                    className="thesa-step-wizard__connector"
                    data-filled={connectorFilled ? "true" : "false"}
                    aria-hidden="true"
                  >
                    <span
                      ref={(node) => {
                        connectorFillRefs.current[idx] = node;
                      }}
                      className="thesa-step-wizard__connector-fill"
                    >
                      <span
                        ref={(node) => {
                          connectorSheenRefs.current[idx] = node;
                        }}
                        className="thesa-step-wizard__connector-sheen"
                      />
                    </span>
                  </span>
                ) : null}
              </Fragment>
            );
          })}
        </div>

        <div
          id={`${wizardId}-panel`}
          role="tabpanel"
          aria-labelledby={activeData ? `${wizardId}-tab-${activeData.id}` : undefined}
          className="thesa-step-wizard__stage-shell"
        >
          <div ref={stageRef} className="thesa-step-wizard__stage">
            {activeData ? (
              <>
                <div className="thesa-step-wizard__heading">
                  <div className="thesa-step-wizard__step-meta">
                    Step {currentStep + 1} of {steps.length}
                  </div>
                  <h3 className="thesa-step-wizard__title">{activeData.title}</h3>
                  {activeData.subtitle ? (
                    <p className="thesa-step-wizard__subtitle">{activeData.subtitle}</p>
                  ) : null}
                </div>
                <div className="thesa-step-wizard__content">{activeData.content}</div>
              </>
            ) : null}
          </div>
        </div>

        <div className="thesa-step-wizard__footer">
          <button
            ref={backBtnRef}
            type="button"
            className="thesa-step-wizard__btn thesa-step-wizard__btn--ghost"
            disabled={isFirst}
            onClick={() => goToStep(currentStep - 1)}
            onPointerDown={(e) => handleBtnPointerDown("back", backBtnRef.current, isFirst, e)}
            onPointerUp={() => animateButtonPress("back", backBtnRef.current, false)}
            onPointerLeave={() => animateButtonPress("back", backBtnRef.current, false)}
            onPointerCancel={() => animateButtonPress("back", backBtnRef.current, false)}
          >
            Back
          </button>

          <div className="thesa-step-wizard__primary-wrap">
            <span className="thesa-step-wizard__sparks" aria-hidden="true">
              {COMPLETE_SPARKS.map((vec, idx) => (
                <svg
                  key={idx}
                  ref={(node) => {
                    sparkRefs.current[idx] = node;
                  }}
                  className="thesa-step-wizard__star"
                  data-tone={vec.tone}
                  width="11"
                  height="11"
                  viewBox="0 0 10 10"
                  fill="none"
                >
                  <path
                    d="M5 0.5L6.1 3.9L9.5 5L6.1 6.1L5 9.5L3.9 6.1L0.5 5L3.9 3.9L5 0.5Z"
                    fill="currentColor"
                  />
                </svg>
              ))}
            </span>

            <button
              ref={nextBtnRef}
              type="button"
              className="thesa-step-wizard__btn thesa-step-wizard__btn--primary"
              data-complete={isLast ? "true" : "false"}
              onClick={() => {
                if (isLast) {
                  handleComplete();
                } else {
                  goToStep(currentStep + 1);
                }
              }}
              onPointerEnter={sweepCtaSheen}
              onPointerDown={(e) => handleBtnPointerDown("next", nextBtnRef.current, false, e)}
              onPointerUp={() => animateButtonPress("next", nextBtnRef.current, false)}
              onPointerLeave={() => animateButtonPress("next", nextBtnRef.current, false)}
              onPointerCancel={() => animateButtonPress("next", nextBtnRef.current, false)}
            >
              <span className="thesa-step-wizard__btn-sheen-clip" aria-hidden="true">
                <span ref={ctaSheenRef} className="thesa-step-wizard__btn-sheen" />
              </span>
              <span className="thesa-step-wizard__btn-label">
                {isLast ? (completed ? "Done" : completeLabel) : "Continue"}
              </span>
              {!isLast ? (
                <svg
                  className="thesa-step-wizard__btn-arrow"
                  width="14"
                  height="14"
                  viewBox="0 0 14 14"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5.25 3.5L8.75 7L5.25 10.5"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ) : null}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default StepWizard;
