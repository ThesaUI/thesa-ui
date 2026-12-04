"use client";

import {
  forwardRef,
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type TextareaHTMLAttributes,
} from "react";
import { animate, cubicBezier, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type TextareaState = "idle" | "error" | "success";
export type TextareaResize = "auto" | "vertical" | "none";

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  /** Visible label, tied to the textarea. */
  label: ReactNode;
  /** Assistive text under the field. */
  hint?: ReactNode;
  /** Error message. It replaces the hint and marks the textarea invalid. */
  error?: ReactNode;
  /** Success message. Ignored while there is an error. */
  success?: ReactNode;
  /** "auto" grows with the text up to maxRows; "vertical" is the native handle. */
  resize?: TextareaResize;
  /** Tallest size under resize="auto", in rows. */
  maxRows?: number;
  /** Shows the character count. On by default when maxLength is set. */
  showCount?: boolean;
  /** Decorative layer behind the field; it never receives pointer events. */
  effect?: ReactNode;
}

const reducedMotion = (): boolean => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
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
    panel: ms("--motion-panel", 180),
    reveal: ms("--motion-reveal", 500),
    easeOut: points?.length === 4 ? cubicBezier(points[0], points[1], points[2], points[3]) : ("outQuart" as const),
  };
}

/**
 * A native textarea on a sheet. Focus draws the perimeter, auto-resize applies the new height at once
 * and eases only the sheet behind the text, and a small arc follows the character limit. The value is
 * never rewritten, so selection and IME composition stay native. Pass `effect` to put a visual layer,
 * such as `<ExpandingCanvas />`, behind the field.
 */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  {
    label,
    hint,
    error,
    success,
    resize = "auto",
    maxRows = 8,
    showCount,
    effect,
    id,
    rows = 3,
    maxLength,
    className,
    required,
    disabled,
    readOnly,
    onFocus,
    onBlur,
    onInput,
    "aria-describedby": describedBy,
    ...props
  },
  ref,
) {
  const autoId = useId();
  const areaId = id ?? autoId;
  const messageId = `${areaId}-message`;
  const countId = `${areaId}-count`;
  const areaRef = useRef<HTMLTextAreaElement | null>(null);
  const fieldRef = useRef<HTMLDivElement>(null);
  const surfaceRef = useRef<HTMLSpanElement>(null);
  const traceRef = useRef<SVGRectElement>(null);
  const arcRef = useRef<SVGCircleElement>(null);
  const messageRef = useRef<HTMLSpanElement>(null);
  const drawRef = useRef<JSAnimation | null>(null);
  const growRef = useRef<JSAnimation | null>(null);
  const heightRef = useRef(0);
  const shareRef = useRef<number | null>(null);
  const [focused, setFocused] = useState(false);
  const [length, setLength] = useState(() => String(props.value ?? props.defaultValue ?? "").length);

  const state: TextareaState = error ? "error" : success ? "success" : "idle";
  const lastState = useRef<TextareaState>(state);
  const message = error || success || hint;
  const counted = showCount ?? maxLength !== undefined;
  const share = maxLength ? Math.min(1, length / maxLength) : 0;
  const left = maxLength === undefined ? 0 : maxLength - length;
  const limit =
    maxLength === undefined ? undefined : left <= 0 ? "full" : left <= Math.ceil(maxLength * 0.1) ? "near" : undefined;

  const setRefs = useCallback(
    (node: HTMLTextAreaElement | null) => {
      areaRef.current = node;
      if (typeof ref === "function") ref(node);
      else if (ref) ref.current = node;
    },
    [ref],
  );

  /** Applies the height at once; only the sheet behind the text eases from the old size. */
  const fit = useCallback((): void => {
    const area = areaRef.current;
    const field = fieldRef.current;
    if (!area || !field) return;
    if (resize === "auto") {
      const style = getComputedStyle(area);
      const line = parseFloat(style.lineHeight) || 22;
      const padding = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
      area.style.height = "auto";
      const max = line * Math.max(rows, maxRows) + padding;
      area.style.overflowY = area.scrollHeight > max + 1 ? "auto" : "hidden";
      area.style.height = `${Math.min(area.scrollHeight, max)}px`;
    }
    const next = field.offsetHeight;
    const previous = heightRef.current;
    heightRef.current = next;
    const surface = surfaceRef.current;
    if (resize !== "auto" || !previous || !next || previous === next || !surface || reducedMotion()) return;
    const t = motionTokens(field);
    growRef.current?.revert();
    growRef.current = animate(surface, { scaleY: [previous / next, 1], duration: t.panel, ease: t.easeOut });
  }, [resize, rows, maxRows]);

  // Controlled and programmatic values never fire an input event.
  useIsoLayoutEffect(() => {
    setLength(areaRef.current?.value.length ?? 0);
    fit();
  });

  // A width change rewraps the text.
  useEffect(() => {
    const area = areaRef.current;
    if (!area || typeof ResizeObserver === "undefined") return;
    let width = area.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (area.offsetWidth === width) return;
      width = area.offsetWidth;
      fit();
    });
    observer.observe(area);
    return () => observer.disconnect();
  }, [fit]);

  // The arc moves from the previous share to the new one.
  useEffect(() => {
    const arc = arcRef.current;
    const previous = shareRef.current;
    shareRef.current = share;
    if (!arc || previous === null || previous === share || reducedMotion()) return;
    const t = motionTokens(arc);
    const running = animate(arc, {
      strokeDashoffset: [100 - previous * 100, 100 - share * 100],
      duration: t.panel,
      ease: t.easeOut,
      onComplete: (self) => void self.cancel(),
    });
    return () => void running.cancel();
  }, [share]);

  // Error shake and message entrance play on a state change only.
  useEffect(() => {
    const field = fieldRef.current;
    const changed = lastState.current !== state;
    lastState.current = state;
    if (!changed || !field || reducedMotion()) return;
    const t = motionTokens(field);
    const running: JSAnimation[] = [];
    if (messageRef.current) {
      running.push(
        animate(messageRef.current, { translateY: ["-0.4em", "0em"], opacity: [0, 1], duration: t.panel, ease: t.easeOut }),
      );
    }
    if (state === "error") {
      running.push(animate(field, { translateX: [0, -7, 6, -4, 2, -1, 0], duration: t.reveal, ease: "linear" }));
    }
    return () => {
      for (const animation of running) animation.revert();
    };
  }, [state]);

  useEffect(
    () => () => {
      drawRef.current?.revert();
      growRef.current?.revert();
    },
    [],
  );

  const draw = (): void => {
    const field = fieldRef.current;
    const trace = traceRef.current;
    if (!field || !trace || reducedMotion()) return;
    const t = motionTokens(field);
    drawRef.current?.revert();
    drawRef.current = animate(trace, {
      strokeDasharray: ["0 100", "100 0"],
      duration: t.reveal,
      ease: t.easeOut,
      onComplete: (self) => void self.revert(),
    });
  };

  return (
    <div className={cn("thesa-textarea", className)} data-state={state}>
      <div
        ref={fieldRef}
        className="thesa-textarea__field"
        data-state={state}
        data-focused={focused ? "" : undefined}
        data-filled={length > 0 ? "" : undefined}
        data-disabled={disabled ? "" : undefined}
        data-readonly={readOnly ? "" : undefined}
        data-limit={limit}
        data-resize={resize}
      >
        {effect ? (
          <span className="thesa-textarea__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <span ref={surfaceRef} className="thesa-textarea__surface" aria-hidden="true">
          <svg className="thesa-textarea__trace" focusable="false">
            <rect ref={traceRef} pathLength={100} />
          </svg>
        </span>
        <label className="thesa-textarea__label" htmlFor={areaId}>
          {label}
          {required ? <span aria-hidden="true"> *</span> : null}
        </label>
        <textarea
          {...props}
          ref={setRefs}
          id={areaId}
          rows={rows}
          maxLength={maxLength}
          className="thesa-textarea__control"
          required={required}
          disabled={disabled}
          readOnly={readOnly}
          aria-invalid={error ? true : props["aria-invalid"]}
          aria-describedby={cn(describedBy, message ? messageId : undefined, counted ? countId : undefined) || undefined}
          onFocus={(event) => {
            onFocus?.(event);
            setFocused(true);
            draw();
          }}
          onBlur={(event) => {
            onBlur?.(event);
            setFocused(false);
            drawRef.current?.revert();
          }}
          onInput={(event) => {
            onInput?.(event);
            setLength(event.currentTarget.value.length);
            fit();
          }}
        />
      </div>
      <div className="thesa-textarea__footer">
        <p className="thesa-textarea__message" id={messageId} aria-live="polite">
          <span ref={messageRef}>{message}</span>
        </p>
        {counted ? (
          <p className="thesa-textarea__count" id={countId} data-limit={limit}>
            <span>
              {maxLength === undefined
                ? `${length} characters`
                : limit === "full"
                  ? "Limit reached"
                  : limit === "near"
                    ? `${left} left`
                    : `${length} / ${maxLength}`}
            </span>
            {maxLength === undefined ? null : (
              <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
                <circle className="thesa-textarea__ring" cx="10" cy="10" r="8" />
                <circle
                  ref={arcRef}
                  className="thesa-textarea__arc"
                  cx="10"
                  cy="10"
                  r="8"
                  pathLength={100}
                  style={{ strokeDashoffset: 100 - share * 100 }}
                />
              </svg>
            )}
          </p>
        ) : null}
        {/* Announces the limit only when it is approached, not on every keystroke. */}
        <span className="thesa-textarea__sr" aria-live="polite">
          {limit === "full" ? "Character limit reached." : limit === "near" ? "Close to the character limit." : ""}
        </span>
      </div>
    </div>
  );
});

export default Textarea;
