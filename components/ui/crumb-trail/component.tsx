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
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type CrumbTrailSeparator = "chevron" | "dot";

export interface CrumbTrailItem {
  label: string;
  href?: string;
  onClick?: () => void;
}

export interface CrumbTrailProps
  extends Omit<HTMLAttributes<HTMLElement>, "children"> {
  ref?: Ref<HTMLElement>;
  items: ReadonlyArray<CrumbTrailItem>;
  maxItems?: number;
  separator?: CrumbTrailSeparator;
  effect?: ReactNode;
}

type RenderEntry =
  | { kind: "item"; item: CrumbTrailItem; originalIndex: number; isCurrent: boolean }
  | { kind: "ellipsis"; hiddenCount: number };

export function CrumbTrail({
  ref,
  items,
  maxItems,
  separator = "chevron",
  effect,
  className,
  "aria-label": ariaLabel,
  ...rest
}: CrumbTrailProps) {
  const [expanded, setExpanded] = useState<boolean>(false);

  const listRef = useRef<HTMLOListElement | null>(null);
  const chipRefs = useRef<Map<string, HTMLElement>>(new Map());
  const sheenRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const sepRefs = useRef<Map<string, HTMLSpanElement>>(new Map());
  const currentRef = useRef<HTMLSpanElement | null>(null);
  const currentSheenRef = useRef<HTMLSpanElement | null>(null);
  const hoverAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const sheenAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const sepAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const revealAnimRef = useRef<JSAnimation | null>(null);
  const pathAnimRef = useRef<JSAnimation | null>(null);
  const currentAnimRef = useRef<JSAnimation | null>(null);
  const currentSheenAnimRef = useRef<JSAnimation | null>(null);
  const prevSigRef = useRef<string>("");

  const itemsSignature = useMemo(
    () => items.map((item) => item.label).join("\u001f"),
    [items],
  );

  // Reset expansion when the path changes
  useEffect(() => {
    setExpanded(false);
  }, [itemsSignature, maxItems]);

  const shouldTruncate =
    !expanded &&
    maxItems !== undefined &&
    maxItems >= 2 &&
    items.length > maxItems;

  const entries = useMemo<RenderEntry[]>(() => {
    if (items.length === 0) return [];

    if (!shouldTruncate || maxItems === undefined) {
      return items.map((item, idx) => ({
        kind: "item",
        item,
        originalIndex: idx,
        isCurrent: idx === items.length - 1,
      }));
    }

    const headItem = items[0];
    if (!headItem) return [];

    const tailCount = Math.max(1, maxItems - 2);
    const tailStart = Math.max(1, items.length - tailCount);
    const hiddenCount = Math.max(1, tailStart - 1);

    const result: RenderEntry[] = [
      { kind: "item", item: headItem, originalIndex: 0, isCurrent: false },
      { kind: "ellipsis", hiddenCount },
    ];

    for (let i = tailStart; i < items.length; i += 1) {
      const tailItem = items[i];
      if (!tailItem) continue;
      result.push({
        kind: "item",
        item: tailItem,
        originalIndex: i,
        isCurrent: i === items.length - 1,
      });
    }

    return result;
  }, [items, maxItems, shouldTruncate]);

  // Staggered fade-in + subtle translateX on mount/path change + current pill arrival shimmer
  useEffect(() => {
    const prevSig = prevSigRef.current;
    prevSigRef.current = itemsSignature;

    const listEl = listRef.current;
    if (!listEl) return;

    const itemNodes = listEl.querySelectorAll<HTMLLIElement>(".thesa-crumb-trail__item");
    if (itemNodes.length === 0) return;

    if (prefersReducedMotion()) {
      itemNodes.forEach((node) => {
        node.style.opacity = "1";
        node.style.transform = "";
      });
      return;
    }

    const isInitialMount = prevSig === "";
    pathAnimRef.current?.cancel();
    pathAnimRef.current = animate(itemNodes, {
      opacity: isInitialMount ? [0, 1] : [0.32, 1],
      translateX: isInitialMount ? [-10, 0] : [-8, 0],
      delay: stagger(isInitialMount ? 46 : 34),
      duration: isInitialMount ? 300 : 240,
      ease: "out(3)",
      onComplete: () => {
        itemNodes.forEach((node) => {
          node.style.transform = "";
        });
      },
    });

    if (currentRef.current && !isInitialMount) {
      currentAnimRef.current?.cancel();
      currentAnimRef.current = animate(currentRef.current, {
        scale: [0.94, 1.03, 1],
        duration: 320,
        ease: "out(3)",
        onComplete: () => {
          if (currentRef.current) currentRef.current.style.transform = "";
        },
      });
    }

    if (currentSheenRef.current) {
      currentSheenAnimRef.current?.cancel();
      currentSheenAnimRef.current = animate(currentSheenRef.current, {
        translateX: ["-120%", "220%"],
        opacity: [0, 0.9, 0],
        duration: 620,
        delay: 120,
        ease: "out(2)",
      });
    }

    return () => {
      pathAnimRef.current?.cancel();
      pathAnimRef.current = null;
      currentAnimRef.current?.cancel();
      currentAnimRef.current = null;
      currentSheenAnimRef.current?.cancel();
      currentSheenAnimRef.current = null;
    };
  }, [itemsSignature]);

  // Staggered spring fade-in when collapsed overflow ellipsis expands
  useEffect(() => {
    if (!expanded || !listRef.current) return;

    const nodes = listRef.current.querySelectorAll<HTMLLIElement>(
      ".thesa-crumb-trail__item",
    );
    if (nodes.length === 0) return;

    if (prefersReducedMotion()) {
      nodes.forEach((node) => {
        node.style.opacity = "1";
        node.style.transform = "";
      });
      return;
    }

    revealAnimRef.current?.cancel();
    revealAnimRef.current = animate(nodes, {
      scale: [0.9, 1],
      translateX: [-10, 0],
      opacity: [0, 1],
      delay: stagger(38),
      ease: spring({ stiffness: 460, damping: 25, mass: 0.85 }),
      onComplete: () => {
        nodes.forEach((node) => {
          node.style.transform = "";
        });
      },
    });

    return () => {
      revealAnimRef.current?.cancel();
      revealAnimRef.current = null;
    };
  }, [expanded]);

  useEffect(() => {
    const hoverAnims = hoverAnimsRef.current;
    const sheenAnims = sheenAnimsRef.current;
    const sepAnims = sepAnimsRef.current;
    return () => {
      revealAnimRef.current?.cancel();
      pathAnimRef.current?.cancel();
      currentAnimRef.current?.cancel();
      currentSheenAnimRef.current?.cancel();
      hoverAnims.forEach((anim) => anim.cancel());
      hoverAnims.clear();
      sheenAnims.forEach((anim) => anim.cancel());
      sheenAnims.clear();
      sepAnims.forEach((anim) => anim.cancel());
      sepAnims.clear();
    };
  }, []);

  const animateCrumbInteraction = useCallback(
    (key: string, phase: "enter" | "leave" | "down" | "up") => {
      const chip = chipRefs.current.get(key);
      const sheen = sheenRefs.current.get(key);
      const sep = sepRefs.current.get(key);

      if (prefersReducedMotion()) {
        return;
      }

      if (chip) {
        hoverAnimsRef.current.get(key)?.cancel();
        let anim: JSAnimation;
        if (phase === "enter") {
          anim = animate(chip, {
            translateY: -1,
            scale: 1,
            ease: spring({ stiffness: 480, damping: 25, mass: 0.82 }),
          });
        } else if (phase === "down") {
          anim = animate(chip, {
            translateY: 0,
            scale: 0.96,
            duration: 70,
            ease: "outQuad",
          });
        } else if (phase === "up") {
          anim = animate(chip, {
            translateY: -1,
            scale: 1,
            ease: spring({ stiffness: 520, damping: 24, mass: 0.8 }),
          });
        } else {
          anim = animate(chip, {
            translateY: 0,
            scale: 1,
            ease: spring({ stiffness: 460, damping: 28, mass: 0.85 }),
            onComplete: () => {
              chip.style.transform = "";
            },
          });
        }
        hoverAnimsRef.current.set(key, anim);
      }

      if (sheen && phase === "enter") {
        sheenAnimsRef.current.get(key)?.cancel();
        const sAnim = animate(sheen, {
          translateX: ["-120%", "220%"],
          opacity: [0, 0.9, 0],
          duration: 520,
          ease: "out(2)",
        });
        sheenAnimsRef.current.set(key, sAnim);
      }

      if (sep && (phase === "enter" || phase === "leave")) {
        sepAnimsRef.current.get(key)?.cancel();
        const sepAnim = animate(sep, {
          translateX: phase === "enter" ? 3 : 0,
          scale: phase === "enter" ? 1.12 : 1,
          ease: spring({ stiffness: 520, damping: 23, mass: 0.78 }),
          onComplete: () => {
            if (phase === "leave") sep.style.transform = "";
          },
        });
        sepAnimsRef.current.set(key, sepAnim);
      }
    },
    [],
  );

  const handleChipPointerDown = (key: string, event: PointerEvent<HTMLElement>) => {
    if (event.button === 0) {
      animateCrumbInteraction(key, "down");
    }
  };

  const stateAttr = shouldTruncate
    ? "truncated"
    : expanded
      ? "expanded"
      : "complete";

  return (
    <nav
      ref={ref}
      aria-label={ariaLabel ?? "Breadcrumb"}
      className={cn("thesa-crumb-trail", className)}
      data-separator={separator}
      data-truncated={shouldTruncate ? "true" : "false"}
      data-expanded={expanded ? "true" : "false"}
      data-count={String(items.length)}
      data-state={stateAttr}
      {...rest}
    >
      {effect ? (
        <span className="thesa-crumb-trail__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <ol ref={listRef} className="thesa-crumb-trail__list">
        {entries.map((entry, idx) => {
          const isLast = idx === entries.length - 1;
          const key =
            entry.kind === "ellipsis"
              ? "ellipsis"
              : `${entry.originalIndex}-${entry.item.label}`;

          const bindChipRef = (node: HTMLElement | null) => {
            if (node) {
              chipRefs.current.set(key, node);
            } else {
              chipRefs.current.delete(key);
            }
          };

          const bindSheenRef = (node: HTMLSpanElement | null) => {
            if (node) {
              sheenRefs.current.set(key, node);
            } else {
              sheenRefs.current.delete(key);
            }
          };

          const renderChipContent = (text: string) => (
            <>
              <span
                ref={bindSheenRef}
                className="thesa-crumb-trail__sheen"
                aria-hidden="true"
              />
              <span className="thesa-crumb-trail__label">{text}</span>
            </>
          );

          return (
            <li key={key} className="thesa-crumb-trail__item">
              {entry.kind === "ellipsis" ? (
                <button
                  ref={bindChipRef}
                  type="button"
                  className="thesa-crumb-trail__ellipsis"
                  aria-expanded="false"
                  aria-label={`Show ${entry.hiddenCount} hidden path ${entry.hiddenCount === 1 ? "level" : "levels"}`}
                  onClick={() => setExpanded(true)}
                  onPointerEnter={() => animateCrumbInteraction(key, "enter")}
                  onPointerLeave={() => animateCrumbInteraction(key, "leave")}
                  onPointerDown={(e) => handleChipPointerDown(key, e)}
                  onPointerUp={() => animateCrumbInteraction(key, "up")}
                  onPointerCancel={() => animateCrumbInteraction(key, "leave")}
                >
                  <span
                    ref={bindSheenRef}
                    className="thesa-crumb-trail__sheen"
                    aria-hidden="true"
                  />
                  <span className="thesa-crumb-trail__dots" aria-hidden="true">
                    &hellip;
                  </span>
                </button>
              ) : entry.isCurrent ? (
                <span
                  ref={currentRef}
                  className="thesa-crumb-trail__current"
                  aria-current="page"
                >
                  <span
                    ref={currentSheenRef}
                    className="thesa-crumb-trail__sheen"
                    aria-hidden="true"
                  />
                  <span className="thesa-crumb-trail__label">{entry.item.label}</span>
                </span>
              ) : entry.item.href ? (
                <a
                  ref={bindChipRef}
                  href={entry.item.href}
                  className="thesa-crumb-trail__link"
                  onPointerEnter={() => animateCrumbInteraction(key, "enter")}
                  onPointerLeave={() => animateCrumbInteraction(key, "leave")}
                  onPointerDown={(e) => handleChipPointerDown(key, e)}
                  onPointerUp={() => animateCrumbInteraction(key, "up")}
                  onPointerCancel={() => animateCrumbInteraction(key, "leave")}
                  onClick={(event) => {
                    if (entry.item.onClick) {
                      if (entry.item.href === "#") {
                        event.preventDefault();
                      }
                      entry.item.onClick();
                    }
                  }}
                >
                  {renderChipContent(entry.item.label)}
                </a>
              ) : entry.item.onClick ? (
                <button
                  ref={bindChipRef}
                  type="button"
                  className="thesa-crumb-trail__link"
                  onPointerEnter={() => animateCrumbInteraction(key, "enter")}
                  onPointerLeave={() => animateCrumbInteraction(key, "leave")}
                  onPointerDown={(e) => handleChipPointerDown(key, e)}
                  onPointerUp={() => animateCrumbInteraction(key, "up")}
                  onPointerCancel={() => animateCrumbInteraction(key, "leave")}
                  onClick={entry.item.onClick}
                >
                  {renderChipContent(entry.item.label)}
                </button>
              ) : (
                <span className="thesa-crumb-trail__static">
                  {entry.item.label}
                </span>
              )}

              {!isLast ? (
                <span
                  ref={(node) => {
                    if (node) {
                      sepRefs.current.set(key, node);
                    } else {
                      sepRefs.current.delete(key);
                    }
                  }}
                  className="thesa-crumb-trail__sep"
                  aria-hidden="true"
                >
                  {separator === "dot" ? (
                    <span className="thesa-crumb-trail__sep-dot" />
                  ) : (
                    <svg
                      className="thesa-crumb-trail__sep-svg"
                      viewBox="0 0 14 14"
                      width="14"
                      height="14"
                      fill="none"
                    >
                      <path
                        d="M5.25 3.5L8.75 7L5.25 10.5"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>
              ) : null}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

export default CrumbTrail;
