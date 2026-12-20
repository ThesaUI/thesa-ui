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
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export interface SpotlightGridItem {
  id: string;
  eyebrow?: string;
  title: string;
  description: string;
  meta?: string;
  span?: 1 | 2;
}

export interface SpotlightGridProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  items: ReadonlyArray<SpotlightGridItem>;
  columns?: 2 | 3;
  onSelect?: (id: string) => void;
  previewFocusIndex?: number;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function SpotlightGrid({
  items,
  columns = 3,
  onSelect,
  previewFocusIndex,
  effect,
  className,
  onPointerEnter,
  onPointerMove,
  onPointerLeave,
  ref,
  ...rest
}: SpotlightGridProps) {
  const isInteractive = Boolean(onSelect);
  const [pointerActive, setPointerActive] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [focusedIndex, setFocusedIndex] = useState<number | null>(null);
  const [pressedIndex, setPressedIndex] = useState<number | null>(null);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<Array<HTMLElement | null>>([]);
  const fieldAnimRef = useRef<JSAnimation | null>(null);
  const previewAnimRef = useRef<JSAnimation | null>(null);
  const tileLiftAnimsRef = useRef<Map<number, JSAnimation>>(new Map());
  const virtualPosRef = useRef<{ x: number; y: number; initialized: boolean }>({
    x: 0,
    y: 0,
    initialized: false,
  });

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

  // Project a single shared viewport pointer coordinate onto every tile's local --sg-x / --sg-y
  const projectViewportPoint = useCallback((clientX: number, clientY: number) => {
    const tiles = tileRefs.current;
    for (let i = 0; i < tiles.length; i += 1) {
      const tile = tiles[i];
      if (!tile) continue;
      const rect = tile.getBoundingClientRect();
      const localX = Math.round(clientX - rect.left);
      const localY = Math.round(clientY - rect.top);
      tile.style.setProperty("--sg-x", `${localX}px`);
      tile.style.setProperty("--sg-y", `${localY}px`);
    }
  }, []);

  // Project a point relative to the grid container onto every tile
  const projectGridPoint = useCallback(
    (gridX: number, gridY: number) => {
      const root = rootRef.current;
      if (!root) return;
      const rootRect = root.getBoundingClientRect();
      projectViewportPoint(rootRect.left + gridX, rootRect.top + gridY);
    },
    [projectViewportPoint]
  );

  const hasValidPreview =
    typeof previewFocusIndex === "number" &&
    previewFocusIndex >= 0 &&
    previewFocusIndex < items.length;

  const activeFocusIndex =
    pointerActive
      ? hoveredIndex
      : focusedIndex !== null
        ? focusedIndex
        : hasValidPreview
          ? previewFocusIndex
          : null;

  const fieldEngaged = pointerActive || focusedIndex !== null || hasValidPreview;

  // Fade the unified radial spotlight and perimeter border shimmer across all tiles via Anime.js
  useEffect(() => {
    const root = rootRef.current;
    fieldAnimRef.current?.cancel();
    fieldAnimRef.current = null;

    if (!root) return;
    const layers = Array.from(
      root.querySelectorAll<HTMLSpanElement>("[data-sg-glow]")
    );
    if (layers.length === 0) return;

    if (prefersReducedMotion()) {
      for (const layer of layers) {
        layer.style.opacity = fieldEngaged ? "1" : "0";
      }
      return;
    }

    fieldAnimRef.current = animate(layers, {
      opacity: fieldEngaged ? 1 : 0,
      duration: fieldEngaged ? 220 : 280,
      ease: fieldEngaged ? "out(3)" : "out(2)",
    });

    return () => {
      fieldAnimRef.current?.cancel();
      fieldAnimRef.current = null;
    };
  }, [fieldEngaged, items.length]);

  // Smoothly glide the virtual spotlight across tiles for keyboard focus or showcase previewFocusIndex
  useEffect(() => {
    if (pointerActive) return;
    const targetIdx = focusedIndex !== null ? focusedIndex : hasValidPreview ? previewFocusIndex : null;
    if (targetIdx === null || targetIdx === undefined) return;

    const root = rootRef.current;
    const targetTile = tileRefs.current[targetIdx];
    if (!root || !targetTile) return;

    const rootRect = root.getBoundingClientRect();
    const tileRect = targetTile.getBoundingClientRect();
    if (rootRect.width <= 0 || tileRect.width <= 0) return;

    const targetX = tileRect.left - rootRect.left + tileRect.width * 0.5;
    const targetY = tileRect.top - rootRect.top + tileRect.height * 0.45;

    previewAnimRef.current?.cancel();
    previewAnimRef.current = null;

    if (!virtualPosRef.current.initialized || prefersReducedMotion()) {
      virtualPosRef.current = { x: targetX, y: targetY, initialized: true };
      projectGridPoint(targetX, targetY);
      return;
    }

    const cursor = { x: virtualPosRef.current.x, y: virtualPosRef.current.y };
    previewAnimRef.current = animate(cursor, {
      x: targetX,
      y: targetY,
      duration: 520,
      ease: "out(3)",
      onUpdate: () => {
        virtualPosRef.current.x = cursor.x;
        virtualPosRef.current.y = cursor.y;
        projectGridPoint(cursor.x, cursor.y);
      },
      onComplete: () => {
        virtualPosRef.current = { x: targetX, y: targetY, initialized: true };
        projectGridPoint(targetX, targetY);
      },
    });

    return () => {
      previewAnimRef.current?.cancel();
      previewAnimRef.current = null;
    };
  }, [pointerActive, focusedIndex, previewFocusIndex, hasValidPreview, projectGridPoint, items.length]);

  // Gentle -2px hover/preview elevation + tactile spring press detent on each tile
  useEffect(() => {
    const tiles = tileRefs.current;
    const reduced = prefersReducedMotion();

    for (let i = 0; i < items.length; i += 1) {
      const tile = tiles[i];
      if (!tile) continue;

      const existing = tileLiftAnimsRef.current.get(i);
      existing?.cancel();
      tileLiftAnimsRef.current.delete(i);

      if (reduced) {
        tile.style.transform = "";
        continue;
      }

      const isPressed = pressedIndex === i && isInteractive;
      const isElevated = activeFocusIndex === i;

      if (isPressed) {
        const anim = animate(tile, {
          scale: 0.985,
          translateY: 0,
          duration: 80,
          ease: "out(3)",
        });
        tileLiftAnimsRef.current.set(i, anim);
      } else if (isElevated) {
        const anim = animate(tile, {
          scale: 1,
          translateY: -2,
          ease: spring({ stiffness: 420, damping: 26, mass: 0.8 }),
        });
        tileLiftAnimsRef.current.set(i, anim);
      } else {
        const anim = animate(tile, {
          scale: 1,
          translateY: 0,
          ease: spring({ stiffness: 380, damping: 28, mass: 0.86 }),
          onComplete: () => {
            tile.style.transform = "";
          },
        });
        tileLiftAnimsRef.current.set(i, anim);
      }
    }
  }, [activeFocusIndex, pressedIndex, isInteractive, items.length]);

  useEffect(() => {
    const liftMap = tileLiftAnimsRef.current;
    return () => {
      fieldAnimRef.current?.cancel();
      previewAnimRef.current?.cancel();
      for (const anim of liftMap.values()) {
        anim.cancel();
      }
      liftMap.clear();
    };
  }, []);

  const handleGridPointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType === "touch") return;
    const root = rootRef.current;
    if (root) {
      const rect = root.getBoundingClientRect();
      virtualPosRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        initialized: true,
      };
    }
    projectViewportPoint(event.clientX, event.clientY);
    setPointerActive(true);
  };

  const handleGridPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    onPointerMove?.(event);
    if (event.pointerType === "touch") return;
    const root = rootRef.current;
    if (root) {
      const rect = root.getBoundingClientRect();
      virtualPosRef.current = {
        x: event.clientX - rect.left,
        y: event.clientY - rect.top,
        initialized: true,
      };
    }
    projectViewportPoint(event.clientX, event.clientY);
    if (!pointerActive) setPointerActive(true);
  };

  const handleGridPointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    setPointerActive(false);
    setHoveredIndex(null);
    setPressedIndex(null);
  };

  return (
    <div
      ref={assignRef}
      className={cn("thesa-spotlight-grid", className)}
      data-columns={columns}
      data-interactive={isInteractive ? "true" : "false"}
      data-engaged={fieldEngaged ? "true" : "false"}
      data-state={fieldEngaged ? "active" : "idle"}
      onPointerEnter={handleGridPointerEnter}
      onPointerMove={handleGridPointerMove}
      onPointerLeave={handleGridPointerLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-spotlight-grid__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-spotlight-grid__cells">
        {items.map((item, idx) => {
          const isElevated = activeFocusIndex === idx;
          const isPressed = pressedIndex === idx && isInteractive;
          const tileSpan = item.span === 2 ? 2 : 1;

          const tileContent = (
            <>
              <span
                className="thesa-spotlight-grid__spotlight"
                data-sg-glow=""
                aria-hidden="true"
              />
              <span
                className="thesa-spotlight-grid__border-shimmer"
                data-sg-glow=""
                aria-hidden="true"
              />
              <span className="thesa-spotlight-grid__tile-inner">
                {item.eyebrow || item.meta ? (
                  <span className="thesa-spotlight-grid__top-row">
                    {item.eyebrow ? (
                      <span className="thesa-spotlight-grid__eyebrow">{item.eyebrow}</span>
                    ) : (
                      <span />
                    )}
                    {item.meta ? (
                      <span className="thesa-spotlight-grid__meta">{item.meta}</span>
                    ) : null}
                  </span>
                ) : null}

                <span className="thesa-spotlight-grid__title">{item.title}</span>
                <span className="thesa-spotlight-grid__description">{item.description}</span>
              </span>
            </>
          );

          if (isInteractive) {
            return (
              <button
                key={item.id}
                ref={(node) => {
                  tileRefs.current[idx] = node;
                }}
                type="button"
                className="thesa-spotlight-grid__tile thesa-spotlight-grid__tile--button"
                data-span={tileSpan}
                data-focused={isElevated ? "true" : "false"}
                data-pressed={isPressed ? "true" : "false"}
                onClick={() => onSelect?.(item.id)}
                onPointerEnter={(event) => {
                  if (event.pointerType !== "touch") setHoveredIndex(idx);
                }}
                onPointerDown={() => setPressedIndex(idx)}
                onPointerUp={() => setPressedIndex(null)}
                onPointerLeave={() => {
                  if (pressedIndex === idx) setPressedIndex(null);
                }}
                onFocus={() => setFocusedIndex(idx)}
                onBlur={() => {
                  setFocusedIndex((prev) => (prev === idx ? null : prev));
                  setPressedIndex((prev) => (prev === idx ? null : prev));
                }}
              >
                {tileContent}
              </button>
            );
          }

          return (
            <article
              key={item.id}
              ref={(node) => {
                tileRefs.current[idx] = node;
              }}
              className="thesa-spotlight-grid__tile"
              data-span={tileSpan}
              data-focused={isElevated ? "true" : "false"}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch") setHoveredIndex(idx);
              }}
            >
              {tileContent}
            </article>
          );
        })}
      </div>
    </div>
  );
}

export default SpotlightGrid;
