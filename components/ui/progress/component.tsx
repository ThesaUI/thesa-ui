"use client";

import {
  forwardRef,
  useEffect,
  useId,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type ReactNode,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type ProgressState = "indeterminate" | "loading" | "complete" | "error" | "canceled";

export interface ProgressProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  /** Accessible and visible name of the task. */
  label: string;
  /** Real progress from 0 to max. Leave out or pass null when it is unknown. */
  value?: number | null;
  /** Value that means done. Defaults to 100. */
  max?: number;
  /** Track form. Defaults to "linear". */
  shape?: "linear" | "circular";
  /** Stops the task without completing it. Defaults to "active". */
  status?: "active" | "error" | "canceled";
  /** Shows the numeric value or state next to the label. Defaults to true. */
  showValue?: boolean;
  /** Decorative layer rendered behind the track; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
};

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
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * Linear or circular progress for a task whose completion is real: the marker travels to each new value,
 * completion locks the path and pulses once, error and cancel stop it where it is. Without a value it is
 * indeterminate and loops without implying a percentage. Pass `effect` to put a visual layer, such as
 * `<OrbitingProgressField />`, around the track.
 */
export const Progress = forwardRef<HTMLDivElement, ProgressProps>(function Progress(
  { label, value, max = 100, shape = "linear", status = "active", showValue = true, effect, className, ...props },
  ref,
) {
  const id = useId();
  const top = max > 0 ? max : 100;
  const known = typeof value === "number" && Number.isFinite(value);
  const now = known ? Math.min(top, Math.max(0, value)) : 0;
  const ratio = now / top;
  const percent = Math.floor(ratio * 100);
  const state: ProgressState =
    status !== "active" ? status : !known ? "indeterminate" : now >= top ? "complete" : "loading";

  const trackRef = useRef<HTMLDivElement>(null);
  const pulseRef = useRef<HTMLSpanElement>(null);
  const shown = useRef(ratio);
  const lastState = useRef(state);
  // Only the first paint comes from React; afterwards the effect below owns --progress.
  const [initial] = useState(ratio);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const write = (next: number): void => {
      shown.current = next;
      track.style.setProperty("--progress", String(next));
    };
    // A stopped or unknown task never travels.
    if (reducedMotion() || (state !== "loading" && state !== "complete")) {
      write(ratio);
      return;
    }
    const t = motionTokens(track);
    const proxy = { at: shown.current };
    const travel = animate(proxy, {
      at: ratio,
      duration: t.reveal,
      ease: t.easeOut,
      onUpdate: () => write(proxy.at),
      onComplete: () => write(ratio),
    });
    return () => {
      travel.cancel();
    };
  }, [ratio, state]);

  useEffect(() => {
    const track = trackRef.current;
    const changed = lastState.current !== state;
    lastState.current = state;
    if (!track || reducedMotion()) return;
    const t = motionTokens(track);

    if (state === "indeterminate") {
      const proxy = { at: 0 };
      const loop: JSAnimation = animate(proxy, {
        at: 1,
        duration: t.reveal * 3,
        ease: "linear",
        loop: true,
        onUpdate: () => track.style.setProperty("--sweep", String(proxy.at)),
      });
      let visible = true;
      const syncLoop = () => {
        if (visible && !document.hidden) loop.resume();
        else loop.pause();
      };
      const watcher =
        typeof IntersectionObserver === "undefined"
          ? null
          : new IntersectionObserver(([entry]) => {
              visible = Boolean(entry?.isIntersecting);
              syncLoop();
            });
      watcher?.observe(track);
      document.addEventListener("visibilitychange", syncLoop);
      return () => {
        document.removeEventListener("visibilitychange", syncLoop);
        watcher?.disconnect();
        loop.cancel();
        track.style.removeProperty("--sweep");
      };
    }

    if (state === "complete" && changed && pulseRef.current) {
      // The pulse waits for the marker to reach the endpoint.
      const pulse = animate(pulseRef.current, {
        scale: [0.4, 2.8],
        opacity: [0.9, 0],
        delay: t.reveal * 0.7,
        duration: t.reveal,
        ease: t.easeOut,
      });
      return () => {
        pulse.revert();
      };
    }
  }, [state]);

  const word = state === "complete" ? "Done" : state === "error" ? "Failed" : state === "canceled" ? "Canceled" : "";
  const valueText =
    state === "error" || state === "canceled"
      ? known
        ? `${word} at ${percent}%`
        : word
      : known
        ? `${percent}%`
        : "In progress";
  const glyph =
    state === "complete"
      ? "M3.5 8.5 6.5 11.5 12.5 5"
      : state === "error"
        ? "M4.5 4.5l7 7m0-7-7 7"
        : state === "canceled"
          ? "M4 8h8"
          : null;

  return (
    <div {...props} ref={ref} className={cn("thesa-progress", className)} data-shape={shape}>
      <div className="thesa-progress__head">
        <span id={`${id}-label`} className="thesa-progress__label">
          {label}
        </span>
        {showValue ? (
          <span className="thesa-progress__value" aria-hidden="true">
            {known || word ? valueText : "Working"}
          </span>
        ) : null}
      </div>
      <div
        ref={trackRef}
        className="thesa-progress__track"
        role="progressbar"
        aria-labelledby={`${id}-label`}
        aria-valuemin={0}
        aria-valuemax={top}
        aria-valuenow={known ? now : undefined}
        aria-valuetext={valueText}
        data-state={state}
        data-shape={shape}
        data-ratio={known ? ratio : undefined}
        style={{ "--progress": initial } as CSSProperties}
      >
        {effect ? (
          <span className="thesa-progress__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        {shape === "linear" ? (
          <span className="thesa-progress__rail" aria-hidden="true">
            <span className="thesa-progress__fill">
              <span className="thesa-progress__sheen" />
            </span>
          </span>
        ) : (
          <svg className="thesa-progress__ring" viewBox="0 0 120 120" aria-hidden="true" focusable="false">
            <circle className="thesa-progress__ring-track" cx="60" cy="60" r="54" />
            <circle className="thesa-progress__ring-fill" cx="60" cy="60" r="54" pathLength={100} />
          </svg>
        )}
        <span className="thesa-progress__orbit" aria-hidden="true">
          <span className="thesa-progress__marker">
            <span ref={pulseRef} className="thesa-progress__pulse" />
          </span>
        </span>
        {glyph ? (
          <svg className="thesa-progress__glyph" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
            <path d={glyph} />
          </svg>
        ) : null}
      </div>
      <span className="thesa-progress__sr" aria-live="polite">
        {word ? `${label}: ${word}` : ""}
      </span>
    </div>
  );
});

export default Progress;
