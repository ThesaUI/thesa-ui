"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type SectionBreakOrientation = "horizontal" | "vertical";
export type SectionBreakVariant = "fade" | "dots" | "pill";

export interface SectionBreakProps extends HTMLAttributes<HTMLDivElement> {
  ref?: Ref<HTMLDivElement>;
  label?: string;
  orientation?: SectionBreakOrientation;
  variant?: SectionBreakVariant;
  effect?: ReactNode;
}

const DOT_INDICES = [0, 1, 2] as const;

export function SectionBreak({
  ref,
  label,
  orientation = "horizontal",
  variant = "fade",
  effect,
  className,
  onPointerEnter,
  onPointerLeave,
  ...rest
}: SectionBreakProps) {
  const [hovered, setHovered] = useState<boolean>(false);

  const beadRef = useRef<HTMLSpanElement | null>(null);
  const dotRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);

  const activeAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);

  const sweepPillSheen = useCallback(() => {
    const sheen = sheenRef.current;
    if (!sheen || prefersReducedMotion()) return;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = animate(sheen, {
      translateX: ["-140%", "230%"],
      opacity: [0, 0.9, 0],
      duration: 620,
      ease: "out(2)",
      onComplete: () => {
        sheen.style.transform = "";
        sheen.style.opacity = "0";
      },
    });
  }, []);

  // StrictMode-safe subtle arrival on variant/label change
  useEffect(() => {
    if (prefersReducedMotion()) return;

    if (variant === "pill") {
      const pill = pillRef.current;
      if (pill) {
        activeAnimRef.current?.cancel();
        activeAnimRef.current = animate(pill, {
          opacity: [0.35, 1],
          translateY: orientation === "horizontal" ? [4, 0] : [0, 0],
          translateX: orientation === "vertical" ? [4, 0] : [0, 0],
          duration: 280,
          ease: "out(3)",
          onComplete: () => {
            pill.style.opacity = "";
            pill.style.transform = "";
          },
        });
      }
      sweepPillSheen();

      return () => {
        activeAnimRef.current?.cancel();
        sheenAnimRef.current?.cancel();
        if (pill) {
          pill.style.opacity = "";
          pill.style.transform = "";
        }
        if (sheenRef.current) {
          sheenRef.current.style.opacity = "0";
          sheenRef.current.style.transform = "";
        }
      };
    }

    if (variant === "dots") {
      const nodes = dotRefs.current.filter((n): n is HTMLSpanElement => n !== null);
      if (nodes.length === 0) return;
      activeAnimRef.current?.cancel();
      activeAnimRef.current = animate(nodes, {
        opacity: [0.35, 1],
        scale: [0.75, 1],
        delay: stagger(45),
        duration: 260,
        ease: "out(3)",
        onComplete: () => {
          for (const n of nodes) {
            n.style.opacity = "";
            n.style.transform = "";
          }
        },
      });
      return () => {
        activeAnimRef.current?.cancel();
        for (const n of nodes) {
          n.style.opacity = "";
          n.style.transform = "";
        }
      };
    }

    const bead = beadRef.current;
    if (!bead) return;
    activeAnimRef.current?.cancel();
    activeAnimRef.current = animate(bead, {
      opacity: [0.4, 1],
      scale: [0.72, 1],
      duration: 280,
      ease: "out(3)",
      onComplete: () => {
        bead.style.opacity = "";
        bead.style.transform = "";
      },
    });
    return () => {
      activeAnimRef.current?.cancel();
      bead.style.opacity = "";
      bead.style.transform = "";
    };
  }, [variant, orientation, label, sweepPillSheen]);

  const handlePointerEnter = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      setHovered(true);
      onPointerEnter?.(event);
      if (prefersReducedMotion()) return;

      if (variant === "dots") {
        const nodes = dotRefs.current.filter((n): n is HTMLSpanElement => n !== null);
        if (nodes.length > 0) {
          activeAnimRef.current?.cancel();
          const axisProp = orientation === "horizontal" ? "translateY" : "translateX";
          activeAnimRef.current = animate(nodes, {
            [axisProp]: [0, -4, 0],
            scale: [1, 1.28, 1],
            delay: stagger(55),
            duration: 380,
            ease: "out(2)",
            onComplete: () => {
              for (const n of nodes) {
                n.style.transform = "";
              }
            },
          });
        }
      } else if (variant === "pill") {
        sweepPillSheen();
      } else if (variant === "fade" && beadRef.current) {
        const bead = beadRef.current;
        activeAnimRef.current?.cancel();
        activeAnimRef.current = animate(bead, {
          scale: [1, 1.35, 1],
          duration: 340,
          ease: "out(2)",
          onComplete: () => {
            bead.style.transform = "";
          },
        });
      }
    },
    [onPointerEnter, orientation, sweepPillSheen, variant],
  );

  const handlePointerLeave = useCallback(
    (event: React.PointerEvent<HTMLDivElement>) => {
      setHovered(false);
      onPointerLeave?.(event);
    },
    [onPointerLeave],
  );

  return (
    <div
      ref={ref}
      role="separator"
      aria-orientation={orientation}
      data-variant={variant}
      data-orientation={orientation}
      data-state={hovered ? "hovered" : "idle"}
      className={cn("thesa-section-break", className)}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-section-break__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      {variant === "fade" ? (
        <>
          <span className="thesa-section-break__taper thesa-section-break__taper--start" aria-hidden="true" />
          <span ref={beadRef} className="thesa-section-break__bead" aria-hidden="true" />
          <span className="thesa-section-break__taper thesa-section-break__taper--end" aria-hidden="true" />
        </>
      ) : null}

      {variant === "dots" ? (
        <span className="thesa-section-break__dots" aria-hidden="true">
          {DOT_INDICES.map((dotIndex) => (
            <span
              key={dotIndex}
              ref={(node) => {
                dotRefs.current[dotIndex] = node;
              }}
              className="thesa-section-break__dot"
              data-index={dotIndex}
            />
          ))}
        </span>
      ) : null}

      {variant === "pill" ? (
        <>
          <span className="thesa-section-break__taper thesa-section-break__taper--start" aria-hidden="true" />
          <span ref={pillRef} className="thesa-section-break__pill">
            <span ref={sheenRef} className="thesa-section-break__sheen" aria-hidden="true" />
            <span className="thesa-section-break__pill-label">{label ?? "Section"}</span>
          </span>
          <span className="thesa-section-break__taper thesa-section-break__taper--end" aria-hidden="true" />
        </>
      ) : null}
    </div>
  );
}

export default SectionBreak;
