"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type SplitPaneDirection = "horizontal" | "vertical";

export interface SplitPaneProps
  extends Omit<HTMLAttributes<HTMLDivElement>, "defaultValue"> {
  ref?: Ref<HTMLDivElement>;
  direction?: SplitPaneDirection;
  defaultSplit?: number;
  minSplit?: number;
  maxSplit?: number;
  value?: number;
  onSplitChange?: (pct: number) => void;
  first: ReactNode;
  second: ReactNode;
  effect?: ReactNode;
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function SplitPane({
  ref,
  direction = "horizontal",
  defaultSplit = 50,
  minSplit = 25,
  maxSplit = 75,
  value,
  onSplitChange,
  first,
  second,
  effect,
  className,
  ...rest
}: SplitPaneProps) {
  const isControlled = value !== undefined;
  const safeMin = Math.max(10, Math.min(minSplit, maxSplit));
  const safeMax = Math.min(90, Math.max(minSplit, maxSplit));

  const [internalSplit, setInternalSplit] = useState<number>(() =>
    clamp(defaultSplit, safeMin, safeMax),
  );
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isHandleHovered, setIsHandleHovered] = useState<boolean>(false);

  const currentSplit = clamp(isControlled ? value : internalSplit, safeMin, safeMax);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const pillAnimRef = useRef<JSAnimation | null>(null);
  const dragPointerIdRef = useRef<number | null>(null);

  const mergeRef = useCallback(
    (node: HTMLDivElement | null) => {
      containerRef.current = node;
      if (typeof ref === "function") {
        ref(node);
      } else if (ref && "current" in ref) {
        (ref as { current: HTMLDivElement | null }).current = node;
      }
    },
    [ref],
  );

  const commitSplit = useCallback(
    (nextPct: number) => {
      const clamped = Math.round(clamp(nextPct, safeMin, safeMax) * 2) / 2;
      if (!isControlled) {
        setInternalSplit(clamped);
      }
      onSplitChange?.(clamped);
    },
    [isControlled, onSplitChange, safeMax, safeMin],
  );

  const pulseHandle = useCallback(() => {
    const pill = pillRef.current;
    if (!pill || prefersReducedMotion()) return;
    pillAnimRef.current?.cancel();
    pillAnimRef.current = animate(pill, {
      scale: [1, 1.12, 1],
      ease: spring({ stiffness: 500, damping: 24, mass: 0.75 }),
      onComplete: () => {
        pill.style.transform = "";
      },
    });
  }, []);

  useEffect(() => {
    return () => {
      pillAnimRef.current?.cancel();
      if (pillRef.current) {
        pillRef.current.style.transform = "";
      }
    };
  }, []);

  const updateFromPointer = useCallback(
    (clientX: number, clientY: number) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      if (direction === "horizontal") {
        if (rect.width <= 0) return;
        const pct = ((clientX - rect.left) / rect.width) * 100;
        commitSplit(pct);
      } else {
        if (rect.height <= 0) return;
        const pct = ((clientY - rect.top) / rect.height) * 100;
        commitSplit(pct);
      }
    },
    [commitSplit, direction],
  );

  const handlePointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (event.button !== 0) return;
      event.preventDefault();
      dragPointerIdRef.current = event.pointerId;
      setIsDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
      updateFromPointer(event.clientX, event.clientY);
    },
    [updateFromPointer],
  );

  const handlePointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (dragPointerIdRef.current !== event.pointerId) return;
      updateFromPointer(event.clientX, event.clientY);
    },
    [updateFromPointer],
  );

  const endDrag = useCallback((event: PointerEvent<HTMLDivElement>) => {
    if (dragPointerIdRef.current !== event.pointerId) return;
    dragPointerIdRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  const handleDoubleClick = useCallback(() => {
    commitSplit(defaultSplit);
    pulseHandle();
  }, [commitSplit, defaultSplit, pulseHandle]);

  const handleKeyDown = useCallback(
    (event: KeyboardEvent<HTMLDivElement>) => {
      const step = event.shiftKey ? 10 : 2;
      if (direction === "horizontal") {
        if (event.key === "ArrowLeft") {
          event.preventDefault();
          commitSplit(currentSplit - step);
        } else if (event.key === "ArrowRight") {
          event.preventDefault();
          commitSplit(currentSplit + step);
        }
      } else {
        if (event.key === "ArrowUp") {
          event.preventDefault();
          commitSplit(currentSplit - step);
        } else if (event.key === "ArrowDown") {
          event.preventDefault();
          commitSplit(currentSplit + step);
        }
      }

      if (event.key === "Home") {
        event.preventDefault();
        commitSplit(safeMin);
      } else if (event.key === "End") {
        event.preventDefault();
        commitSplit(safeMax);
      } else if (event.key === "Enter") {
        event.preventDefault();
        commitSplit(defaultSplit);
        pulseHandle();
      }
    },
    [commitSplit, currentSplit, defaultSplit, direction, pulseHandle, safeMax, safeMin],
  );

  const separatorOrientation = direction === "horizontal" ? "vertical" : "horizontal";
  const splitState = isDragging ? "dragging" : isHandleHovered ? "hovered" : "idle";

  return (
    <div
      ref={mergeRef}
      data-direction={direction}
      data-state={splitState}
      data-dragging={isDragging ? "true" : "false"}
      className={cn("thesa-split-pane", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-split-pane__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div
        className="thesa-split-pane__panel thesa-split-pane__panel--first"
        style={{ flexBasis: `calc(${currentSplit}% - 9px)` }}
      >
        {first}
      </div>

      <div
        role="separator"
        tabIndex={0}
        aria-orientation={separatorOrientation}
        aria-label="Resize panels"
        aria-valuenow={Math.round(currentSplit)}
        aria-valuemin={safeMin}
        aria-valuemax={safeMax}
        className="thesa-split-pane__gutter"
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onPointerEnter={() => setIsHandleHovered(true)}
        onPointerLeave={() => setIsHandleHovered(false)}
        onDoubleClick={handleDoubleClick}
        onKeyDown={handleKeyDown}
      >
        <span ref={pillRef} className="thesa-split-pane__handle" aria-hidden="true">
          <span className="thesa-split-pane__grip-dot" />
          <span className="thesa-split-pane__grip-dot" />
          <span className="thesa-split-pane__grip-dot" />
        </span>
      </div>

      <div
        className="thesa-split-pane__panel thesa-split-pane__panel--second"
        style={{ flexBasis: `calc(${100 - currentSplit}% - 9px)` }}
      >
        {second}
      </div>
    </div>
  );
}

export default SplitPane;
