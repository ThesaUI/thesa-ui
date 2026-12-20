"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, createDrawable, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type SparkLineTone = "neutral" | "success" | "warning" | "destructive";

export interface SparkLineProps extends HTMLAttributes<HTMLDivElement> {
  data: ReadonlyArray<number>;
  labels?: ReadonlyArray<string>;
  label?: string;
  unit?: string;
  tone?: SparkLineTone;
  showArea?: boolean;
  height?: number;
  activeIndex?: number;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

interface ChartPoint {
  x: number;
  y: number;
  value: number;
  label: string;
}

const VIEWBOX_WIDTH = 240;
const PAD_X = 12;
const PAD_TOP = 12;
const PAD_BOTTOM = 10;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function formatValue(val: number): string {
  if (!Number.isFinite(val)) return "0";
  if (Number.isInteger(val)) return new Intl.NumberFormat("en-US").format(val);
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(val);
}

function computePoints(
  data: ReadonlyArray<number>,
  labels: ReadonlyArray<string> | undefined,
  svgHeight: number
): ChartPoint[] {
  if (data.length === 0) return [];
  const safeValues = data.map((n) => (Number.isFinite(n) ? n : 0));
  let minVal = safeValues[0] ?? 0;
  let maxVal = safeValues[0] ?? 0;
  for (const v of safeValues) {
    if (v < minVal) minVal = v;
    if (v > maxVal) maxVal = v;
  }
  const range = maxVal - minVal;
  const usableW = VIEWBOX_WIDTH - PAD_X * 2;
  const usableH = Math.max(12, svgHeight - PAD_TOP - PAD_BOTTOM);

  return safeValues.map((val, idx) => {
    const t = safeValues.length === 1 ? 0.5 : idx / (safeValues.length - 1);
    const x = PAD_X + t * usableW;
    const norm = range === 0 ? 0.5 : (val - minVal) / range;
    const y = PAD_TOP + (1 - norm) * usableH;
    const pointLabel = labels?.[idx] ?? `Pt ${idx + 1}`;
    return { x, y, value: val, label: pointLabel };
  });
}

function buildSmoothPath(points: ReadonlyArray<ChartPoint>): string {
  if (points.length === 0) return "";
  const first = points[0];
  if (!first) return "";
  if (points.length === 1) {
    return `M ${first.x.toFixed(2)} ${first.y.toFixed(2)} L ${(first.x + 0.01).toFixed(2)} ${first.y.toFixed(2)}`;
  }

  let d = `M ${first.x.toFixed(2)} ${first.y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)] ?? first;
    const p1 = points[i] ?? first;
    const p2 = points[i + 1] ?? p1;
    const p3 = points[Math.min(points.length - 1, i + 2)] ?? p2;

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

function buildAreaPath(
  points: ReadonlyArray<ChartPoint>,
  linePath: string,
  svgHeight: number
): string {
  if (points.length < 2 || !linePath) return "";
  const first = points[0];
  const last = points[points.length - 1];
  if (!first || !last) return "";
  const baseY = svgHeight - 2;
  return `${linePath} L ${last.x.toFixed(2)} ${baseY.toFixed(2)} L ${first.x.toFixed(2)} ${baseY.toFixed(2)} Z`;
}

export function SparkLine({
  data,
  labels,
  label,
  unit = "",
  tone = "neutral",
  showArea = true,
  height = 72,
  activeIndex: controlledActiveIndex,
  effect,
  className,
  ref,
  ...rest
}: SparkLineProps) {
  const safeHeight = Math.round(Math.max(44, Math.min(180, Number.isFinite(height) ? height : 72)));
  const uid = useId().replace(/:/g, "");
  const gradId = `thesa-spark-area-${uid}`;
  const labelId = useId();

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [stageRect, setStageRect] = useState<{ width: number; height: number }>({
    width: VIEWBOX_WIDTH,
    height: safeHeight,
  });

  const rootRef = useRef<HTMLDivElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const linePathRef = useRef<SVGPathElement | null>(null);
  const areaPathRef = useRef<SVGPathElement | null>(null);
  const auraRef = useRef<HTMLSpanElement | null>(null);
  const cometRef = useRef<HTMLSpanElement | null>(null);
  const tooltipRef = useRef<HTMLDivElement | null>(null);

  const drawAnimRef = useRef<JSAnimation | null>(null);
  const areaAnimRef = useRef<JSAnimation | null>(null);
  const cometAnimRef = useRef<JSAnimation | null>(null);
  const auraAnimRef = useRef<JSAnimation | null>(null);
  const tooltipAnimRef = useRef<JSAnimation | null>(null);
  const prevActiveRef = useRef<number | null>(null);

  const assignRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref]
  );

  const points = useMemo(
    () => computePoints(data, labels, safeHeight),
    [data, labels, safeHeight]
  );

  const linePath = useMemo(() => buildSmoothPath(points), [points]);
  const areaPath = useMemo(
    () => (showArea ? buildAreaPath(points, linePath, safeHeight) : ""),
    [points, linePath, safeHeight, showArea]
  );

  const dataSignature = useMemo(() => data.join(","), [data]);

  const activeIdx = useMemo(() => {
    if (points.length === 0) return null;
    if (hoveredIndex !== null) return Math.min(points.length - 1, Math.max(0, hoveredIndex));
    if (focusedIndex !== null) return Math.min(points.length - 1, Math.max(0, focusedIndex));
    if (controlledActiveIndex !== undefined && controlledActiveIndex >= 0) {
      return Math.min(points.length - 1, Math.max(0, Math.round(controlledActiveIndex)));
    }
    return null;
  }, [points.length, hoveredIndex, focusedIndex, controlledActiveIndex]);

  const isScrubbing = activeIdx !== null;
  const fallbackPoint = points[points.length - 1] ?? null;
  const activePoint = activeIdx !== null ? (points[activeIdx] ?? fallbackPoint) : fallbackPoint;

  // Track rendered stage size for exact integer pixel alignment of comet & tooltip
  useEffect(() => {
    const stage = stageRef.current;
    if (typeof window === "undefined" || !stage) return;

    const measure = () => {
      const rect = stage.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setStageRect({
          width: Math.round(rect.width),
          height: Math.round(rect.height),
        });
      }
    };

    measure();
    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(stage);
    }

    return () => {
      ro?.disconnect();
    };
  }, [safeHeight]);

  // Draw SVG curve cleanly on mount & data change via Anime.js createDrawable
  useEffect(() => {
    const lineEl = linePathRef.current;
    const areaEl = areaPathRef.current;

    drawAnimRef.current?.cancel();
    drawAnimRef.current = null;
    areaAnimRef.current?.cancel();
    areaAnimRef.current = null;

    if (!lineEl || points.length === 0) return;

    const drawables = createDrawable(lineEl, 0, 0);

    if (prefersReducedMotion()) {
      for (const d of drawables) d.setAttribute("draw", "0 1");
      if (areaEl) areaEl.style.opacity = "1";
      return;
    }

    drawAnimRef.current = animate(drawables, {
      draw: ["0 0", "0 1"],
      duration: 620,
      ease: "out(3)",
    });

    if (areaEl) {
      areaAnimRef.current = animate(areaEl, {
        opacity: [0, 1],
        duration: 540,
        delay: 100,
        ease: "out(2)",
      });
    }

    return () => {
      drawAnimRef.current?.cancel();
      areaAnimRef.current?.cancel();
    };
  }, [dataSignature, safeHeight, points.length]);

  // Glide glowing focal comet dot, vertical aura, and floating tooltip pill cleanly in integer px
  useEffect(() => {
    const comet = cometRef.current;
    const aura = auraRef.current;
    const tooltip = tooltipRef.current;

    cometAnimRef.current?.cancel();
    auraAnimRef.current?.cancel();
    tooltipAnimRef.current?.cancel();

    const targetPt = activePoint;
    if (!targetPt || stageRect.width <= 0 || stageRect.height <= 0) return;

    const pxX = Math.round((targetPt.x / VIEWBOX_WIDTH) * stageRect.width);
    const pxY = Math.round((targetPt.y / safeHeight) * stageRect.height);

    const tooltipW = tooltip ? Math.round(tooltip.offsetWidth) : 84;
    const minTipX = 6;
    const maxTipX = Math.max(minTipX, stageRect.width - tooltipW - 6);
    const tipX = Math.round(Math.max(minTipX, Math.min(maxTipX, pxX - tooltipW / 2)));

    const wasScrubbing = prevActiveRef.current !== null;
    prevActiveRef.current = activeIdx;

    if (prefersReducedMotion()) {
      if (comet) {
        comet.style.transform = `translate3d(${pxX}px, ${pxY}px, 0)`;
        comet.style.opacity = "1";
      }
      if (aura) {
        aura.style.transform = `translate3d(${pxX}px, 0, 0)`;
        aura.style.opacity = isScrubbing ? "1" : "0";
      }
      if (tooltip) {
        tooltip.style.transform = `translate3d(${tipX}px, 0, 0)`;
        tooltip.style.opacity = isScrubbing ? "1" : "0";
      }
      return;
    }

    if (comet) {
      if (!wasScrubbing && !isScrubbing) {
        comet.style.transform = `translate3d(${pxX}px, ${pxY}px, 0)`;
        comet.style.opacity = "1";
      } else {
        cometAnimRef.current = animate(comet, {
          translateX: pxX,
          translateY: pxY,
          opacity: 1,
          ease: spring({ stiffness: 480, damping: 30, mass: 0.72 }),
        });
      }
    }

    if (aura) {
      if (!wasScrubbing && isScrubbing) {
        aura.style.transform = `translate3d(${pxX}px, 0, 0)`;
      }
      auraAnimRef.current = animate(aura, {
        translateX: pxX,
        opacity: isScrubbing ? 1 : 0,
        duration: isScrubbing ? 180 : 200,
        ease: "out(3)",
      });
    }

    if (tooltip) {
      if (!wasScrubbing && isScrubbing) {
        tooltip.style.transform = `translate3d(${tipX}px, 4px, 0)`;
      }
      tooltipAnimRef.current = animate(tooltip, {
        translateX: tipX,
        translateY: isScrubbing ? 0 : 4,
        opacity: isScrubbing ? 1 : 0,
        duration: isScrubbing ? 190 : 180,
        ease: "out(3)",
      });
    }

    return () => {
      cometAnimRef.current?.cancel();
      auraAnimRef.current?.cancel();
      tooltipAnimRef.current?.cancel();
    };
  }, [activePoint, activeIdx, isScrubbing, stageRect.width, stageRect.height, safeHeight]);

  useEffect(() => {
    return () => {
      drawAnimRef.current?.cancel();
      areaAnimRef.current?.cancel();
      cometAnimRef.current?.cancel();
      auraAnimRef.current?.cancel();
      tooltipAnimRef.current?.cancel();
    };
  }, []);

  const pickIndexFromClientX = (clientX: number): number | null => {
    const stage = stageRef.current;
    if (!stage || points.length === 0) return null;
    const rect = stage.getBoundingClientRect();
    if (rect.width <= 0) return null;
    const relX = ((clientX - rect.left) / rect.width) * VIEWBOX_WIDTH;
    let bestIdx = 0;
    let bestDist = Infinity;
    for (let i = 0; i < points.length; i++) {
      const pt = points[i];
      if (!pt) continue;
      const dist = Math.abs(pt.x - relX);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = i;
      }
    }
    return bestIdx;
  };

  const handleStagePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const idx = pickIndexFromClientX(event.clientX);
    if (idx !== null) setHoveredIndex(idx);
  };

  const handleStagePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const idx = pickIndexFromClientX(event.clientX);
    if (idx !== null) setHoveredIndex(idx);
  };

  const handleStagePointerLeave = () => {
    setHoveredIndex(null);
  };

  const handleStageFocus = (_event: FocusEvent<HTMLDivElement>) => {
    if (points.length > 0 && focusedIndex === null) {
      setFocusedIndex(points.length - 1);
    }
  };

  const handleStageBlur = () => {
    setFocusedIndex(null);
  };

  const handleStageKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (points.length === 0) return;
    const current = focusedIndex ?? points.length - 1;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      setFocusedIndex(Math.min(points.length - 1, current + 1));
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      setFocusedIndex(Math.max(0, current - 1));
    } else if (event.key === "Home") {
      event.preventDefault();
      setFocusedIndex(0);
    } else if (event.key === "End") {
      event.preventDefault();
      setFocusedIndex(points.length - 1);
    }
  };

  const displayReadout = activePoint
    ? `${formatValue(activePoint.value)}${unit}`
    : `0${unit}`;

  return (
    <div
      ref={assignRef}
      className={cn("thesa-spark-line", className)}
      data-tone={tone}
      data-state={isScrubbing ? "scrubbing" : "idle"}
      {...rest}
    >
      {effect ? (
        <span className="thesa-spark-line__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-spark-line__inner">
        {label ? (
          <div className="thesa-spark-line__header">
            <span id={labelId} className="thesa-spark-line__label">
              {label}
            </span>
            <span className="thesa-spark-line__readout">{displayReadout}</span>
          </div>
        ) : null}

        <div
          ref={stageRef}
          className="thesa-spark-line__stage"
          style={{ aspectRatio: `${VIEWBOX_WIDTH} / ${safeHeight}` }}
          role="slider"
          tabIndex={0}
          aria-labelledby={label ? labelId : undefined}
          aria-label={label ? undefined : "Sparkline trend chart"}
          aria-valuemin={0}
          aria-valuemax={Math.max(0, points.length - 1)}
          aria-valuenow={activeIdx ?? Math.max(0, points.length - 1)}
          aria-valuetext={
            activePoint
              ? `${activePoint.label}: ${formatValue(activePoint.value)}${unit}`
              : "No data"
          }
          onPointerMove={handleStagePointerMove}
          onPointerDown={handleStagePointerDown}
          onPointerLeave={handleStagePointerLeave}
          onFocus={handleStageFocus}
          onBlur={handleStageBlur}
          onKeyDown={handleStageKeyDown}
        >
          <div
            ref={tooltipRef}
            className="thesa-spark-line__tooltip"
            aria-hidden="true"
          >
            {activePoint ? (
              <>
                <span className="thesa-spark-line__tooltip-label">
                  {activePoint.label}
                </span>
                <span className="thesa-spark-line__tooltip-value">
                  {formatValue(activePoint.value)}
                  {unit}
                </span>
              </>
            ) : null}
          </div>

          <span
            ref={auraRef}
            className="thesa-spark-line__aura"
            aria-hidden="true"
          />

          <svg
            className="thesa-spark-line__svg"
            viewBox={`0 0 ${VIEWBOX_WIDTH} ${safeHeight}`}
            fill="none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="currentColor" stopOpacity="0.22" />
                <stop offset="85%" stopColor="currentColor" stopOpacity="0.02" />
                <stop offset="100%" stopColor="currentColor" stopOpacity="0" />
              </linearGradient>
            </defs>

            {showArea && areaPath ? (
              <path
                ref={areaPathRef}
                className="thesa-spark-line__area"
                d={areaPath}
                fill={`url(#${gradId})`}
              />
            ) : null}

            {linePath ? (
              <path
                ref={linePathRef}
                className="thesa-spark-line__path"
                d={linePath}
                stroke="currentColor"
                strokeWidth="2.25"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
          </svg>

          <span
            ref={cometRef}
            className="thesa-spark-line__comet"
            data-scrubbing={isScrubbing ? "true" : "false"}
            aria-hidden="true"
          >
            <span className="thesa-spark-line__comet-halo" />
            <span className="thesa-spark-line__comet-core" />
          </span>
        </div>
      </div>
    </div>
  );
}

export default SparkLine;
