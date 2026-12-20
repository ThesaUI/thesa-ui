"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type PointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type ScrollWellOrientation = "vertical" | "horizontal";

export interface ScrollWellProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  height?: number;
  orientation?: ScrollWellOrientation;
  effect?: ReactNode;
  children: ReactNode;
}

const MIN_THUMB_PX = 28;
const TRACK_INSET_PX = 6;

export function ScrollWell({
  ref,
  height = 220,
  orientation = "vertical",
  effect,
  children,
  className,
  style,
  "aria-label": ariaLabel,
  ...rest
}: ScrollWellProps) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const thumbRef = useRef<HTMLDivElement | null>(null);

  const [hasOverflow, setHasOverflow] = useState<boolean>(false);
  const [fadeStart, setFadeStart] = useState<boolean>(false);
  const [fadeEnd, setFadeEnd] = useState<boolean>(false);
  const [isHovered, setIsHovered] = useState<boolean>(false);
  const [isScrolling, setIsScrolling] = useState<boolean>(false);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  const dragStateRef = useRef<{
    pointerId: number;
    startClient: number;
    startScroll: number;
    maxScroll: number;
    maxThumbOffset: number;
  } | null>(null);

  const hideTimerRef = useRef<number | null>(null);
  const thumbFadeAnimRef = useRef<JSAnimation | null>(null);
  const thumbMetricsRef = useRef<{
    thumbSize: number;
    thumbOffset: number;
    maxScroll: number;
    maxThumbOffset: number;
  }>({
    thumbSize: MIN_THUMB_PX,
    thumbOffset: 0,
    maxScroll: 0,
    maxThumbOffset: 0,
  });

  const syncMetrics = useCallback(() => {
    const viewport = viewportRef.current;
    const thumb = thumbRef.current;
    if (!viewport) return;

    const isVertical = orientation === "vertical";
    const clientSize = isVertical ? viewport.clientHeight : viewport.clientWidth;
    const scrollSize = isVertical ? viewport.scrollHeight : viewport.scrollWidth;
    const scrollPos = isVertical ? viewport.scrollTop : viewport.scrollLeft;

    const maxScroll = Math.max(0, scrollSize - clientSize);
    const overflow = maxScroll > 2;

    setHasOverflow(overflow);
    setFadeStart(overflow && scrollPos > 3);
    setFadeEnd(overflow && maxScroll - scrollPos > 3);

    const trackLength = Math.max(0, clientSize - TRACK_INSET_PX * 2);
    if (!overflow || trackLength <= 0) {
      thumbMetricsRef.current = {
        thumbSize: 0,
        thumbOffset: 0,
        maxScroll: 0,
        maxThumbOffset: 0,
      };
      if (thumb) {
        thumb.style.transform = "translate3d(0px, 0px, 0)";
      }
      return;
    }

    const rawThumbSize = Math.round((clientSize / scrollSize) * trackLength);
    const thumbSize = Math.max(MIN_THUMB_PX, Math.min(trackLength, rawThumbSize));
    const maxThumbOffset = Math.max(0, trackLength - thumbSize);
    const progress = maxScroll > 0 ? scrollPos / maxScroll : 0;
    const thumbOffset = Math.round(progress * maxThumbOffset);

    thumbMetricsRef.current = {
      thumbSize,
      thumbOffset,
      maxScroll,
      maxThumbOffset,
    };

    if (thumb) {
      if (isVertical) {
        thumb.style.height = `${thumbSize}px`;
        thumb.style.width = "";
        thumb.style.transform = `translate3d(0px, ${thumbOffset}px, 0)`;
      } else {
        thumb.style.width = `${thumbSize}px`;
        thumb.style.height = "";
        thumb.style.transform = `translate3d(${thumbOffset}px, 0px, 0)`;
      }
    }
  }, [orientation]);

  useEffect(() => {
    const viewport = viewportRef.current;
    const content = contentRef.current;
    if (!viewport) return;

    syncMetrics();

    const handleScroll = () => {
      syncMetrics();
      setIsScrolling(true);
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
      }
      hideTimerRef.current = window.setTimeout(() => {
        setIsScrolling(false);
        hideTimerRef.current = null;
      }, 900);
    };

    viewport.addEventListener("scroll", handleScroll, { passive: true });

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(() => {
        syncMetrics();
      });
      ro.observe(viewport);
      if (content) ro.observe(content);
    }

    return () => {
      viewport.removeEventListener("scroll", handleScroll);
      ro?.disconnect();
      if (hideTimerRef.current !== null) {
        window.clearTimeout(hideTimerRef.current);
        hideTimerRef.current = null;
      }
    };
  }, [syncMetrics]);

  const thumbVisible = hasOverflow && (isHovered || isScrolling || isDragging);

  useEffect(() => {
    const thumb = thumbRef.current;
    if (!thumb) return;

    thumbFadeAnimRef.current?.cancel();
    const targetOpacity = thumbVisible ? 1 : 0;

    if (prefersReducedMotion()) {
      thumb.style.opacity = String(targetOpacity);
      return;
    }

    thumbFadeAnimRef.current = animate(thumb, {
      opacity: targetOpacity,
      duration: thumbVisible ? 150 : 280,
      ease: "out(2)",
    });

    return () => {
      thumbFadeAnimRef.current?.cancel();
    };
  }, [thumbVisible]);

  const handleThumbPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const viewport = viewportRef.current;
      if (!viewport || event.button !== 0) return;

      event.preventDefault();
      event.stopPropagation();

      const isVertical = orientation === "vertical";
      const { maxScroll, maxThumbOffset } = thumbMetricsRef.current;
      if (maxScroll <= 0 || maxThumbOffset <= 0) return;

      dragStateRef.current = {
        pointerId: event.pointerId,
        startClient: isVertical ? event.clientY : event.clientX,
        startScroll: isVertical ? viewport.scrollTop : viewport.scrollLeft,
        maxScroll,
        maxThumbOffset,
      };
      setIsDragging(true);
      event.currentTarget.setPointerCapture(event.pointerId);
    },
    [orientation],
  );

  const handleThumbPointerMove = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const drag = dragStateRef.current;
      const viewport = viewportRef.current;
      if (!drag || !viewport || drag.pointerId !== event.pointerId) return;

      const isVertical = orientation === "vertical";
      const currentClient = isVertical ? event.clientY : event.clientX;
      const delta = currentClient - drag.startClient;
      const scrollDelta = (delta / drag.maxThumbOffset) * drag.maxScroll;
      const nextScroll = Math.max(0, Math.min(drag.maxScroll, drag.startScroll + scrollDelta));

      if (isVertical) {
        viewport.scrollTop = nextScroll;
      } else {
        viewport.scrollLeft = nextScroll;
      }
    },
    [orientation],
  );

  const endThumbDrag = useCallback((event: PointerEvent<HTMLDivElement>) => {
    const drag = dragStateRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragStateRef.current = null;
    setIsDragging(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  }, []);

  const handleTrackPointerDown = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      const viewport = viewportRef.current;
      const track = trackRef.current;
      if (!viewport || !track || event.target !== track) return;

      const rect = track.getBoundingClientRect();
      const isVertical = orientation === "vertical";
      const { thumbSize, maxScroll, maxThumbOffset } = thumbMetricsRef.current;
      if (maxScroll <= 0 || maxThumbOffset <= 0) return;

      const clickPos = isVertical ? event.clientY - rect.top : event.clientX - rect.left;
      const targetOffset = Math.max(0, Math.min(maxThumbOffset, clickPos - thumbSize / 2));
      const nextScroll = (targetOffset / maxThumbOffset) * maxScroll;

      const behavior = prefersReducedMotion() ? "auto" : "smooth";
      if (isVertical) {
        viewport.scrollTo({ top: nextScroll, behavior });
      } else {
        viewport.scrollTo({ left: nextScroll, behavior });
      }
    },
    [orientation],
  );

  const wellState = isDragging
    ? "dragging"
    : isScrolling
      ? "scrolling"
      : isHovered
        ? "hovered"
        : "idle";

  return (
    <div
      ref={ref}
      data-orientation={orientation}
      data-overflow={hasOverflow ? "true" : "false"}
      data-fade-start={fadeStart ? "true" : "false"}
      data-fade-end={fadeEnd ? "true" : "false"}
      data-state={wellState}
      className={cn("thesa-scroll-well", className)}
      style={
        orientation === "vertical"
          ? { height: `${height}px`, ...style }
          : { ...style }
      }
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-scroll-well__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div
        ref={viewportRef}
        className="thesa-scroll-well__viewport"
        tabIndex={0}
        role={ariaLabel ? "region" : undefined}
        aria-label={ariaLabel}
      >
        <div ref={contentRef} className="thesa-scroll-well__content">
          {children}
        </div>
      </div>

      <div
        ref={trackRef}
        className="thesa-scroll-well__track"
        aria-hidden="true"
        onPointerDown={handleTrackPointerDown}
      >
        <div
          ref={thumbRef}
          className="thesa-scroll-well__thumb"
          data-dragging={isDragging ? "true" : "false"}
          onPointerDown={handleThumbPointerDown}
          onPointerMove={handleThumbPointerMove}
          onPointerUp={endThumbDrag}
          onPointerCancel={endThumbDrag}
        />
      </div>
    </div>
  );
}

export default ScrollWell;
