"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type HTMLAttributes,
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

export interface FoldBoxProps extends Omit<HTMLAttributes<HTMLDivElement>, "title"> {
  title: string;
  summary?: string;
  badge?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  children: ReactNode;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

export function FoldBox({
  title,
  summary,
  badge,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  children,
  effect,
  className,
  ref,
  ...rest
}: FoldBoxProps) {
  const baseId = useId();
  const triggerId = `${baseId}-trigger`;
  const panelId = `${baseId}-panel`;

  const isControlled = controlledOpen !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = isControlled ? controlledOpen : uncontrolledOpen;

  const contentRef = useRef<HTMLDivElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const contentAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const hasInteractedRef = useRef<boolean>(false);

  const toggle = useCallback(() => {
    hasInteractedRef.current = true;
    const next = !isOpen;
    if (!isControlled) setUncontrolledOpen(next);
    onOpenChange?.(next);
  }, [isControlled, isOpen, onOpenChange]);

  // Chevron spring rotation (0deg <-> 180deg)
  useEffect(() => {
    const chevron = chevronRef.current;
    if (!chevron) return;

    const targetDeg = isOpen ? 180 : 0;
    chevronAnimRef.current?.cancel();
    chevronAnimRef.current = null;

    if (prefersReducedMotion() || !hasInteractedRef.current) {
      chevron.style.transform = targetDeg === 0 ? "" : `rotate(${targetDeg}deg)`;
      return;
    }

    chevronAnimRef.current = animate(chevron, {
      rotate: targetDeg,
      ease: spring({ stiffness: 440, damping: 24, mass: 0.78 }),
      onComplete: () => {
        chevron.style.transform = targetDeg === 0 ? "" : `rotate(${targetDeg}deg)`;
      },
    });

    return () => {
      chevronAnimRef.current?.cancel();
      chevronAnimRef.current = null;
    };
  }, [isOpen]);

  // Content slide + fade paired with CSS grid-template-rows 0fr -> 1fr
  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;

    contentAnimRef.current?.cancel();
    contentAnimRef.current = null;

    if (!isOpen || prefersReducedMotion()) {
      content.style.opacity = "";
      content.style.transform = "";
      return;
    }

    contentAnimRef.current = animate(content, {
      opacity: [0, 1],
      translateY: [8, 0],
      duration: 240,
      ease: "out(3)",
      onComplete: () => {
        content.style.opacity = "";
        content.style.transform = "";
      },
    });

    return () => {
      contentAnimRef.current?.cancel();
      contentAnimRef.current = null;
      content.style.opacity = "";
      content.style.transform = "";
    };
  }, [isOpen]);

  // Enable spring rotation once mounted (covers controlled showcase toggling too)
  useEffect(() => {
    hasInteractedRef.current = true;
  }, []);

  return (
    <div
      ref={ref}
      data-open={isOpen ? "true" : "false"}
      data-state={isOpen ? "open" : "closed"}
      className={cn("thesa-fold-box", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-fold-box__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <button
        id={triggerId}
        type="button"
        aria-expanded={isOpen}
        aria-controls={panelId}
        className="thesa-fold-box__trigger"
        onClick={toggle}
      >
        <span className="thesa-fold-box__meta">
          <span className="thesa-fold-box__title-row">
            <span className="thesa-fold-box__title">{title}</span>
            {badge ? <span className="thesa-fold-box__badge">{badge}</span> : null}
          </span>
          {summary ? <span className="thesa-fold-box__summary">{summary}</span> : null}
        </span>

        <span className="thesa-fold-box__medallion" aria-hidden="true">
          <svg
            ref={chevronRef}
            className="thesa-fold-box__chevron"
            width="14"
            height="14"
            viewBox="0 0 14 14"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M3.5 5.25L7 8.75L10.5 5.25" />
          </svg>
        </span>
      </button>

      <div
        id={panelId}
        role="region"
        aria-labelledby={triggerId}
        className="thesa-fold-box__region"
        data-open={isOpen ? "true" : "false"}
      >
        <div className="thesa-fold-box__clip">
          <div ref={contentRef} className="thesa-fold-box__content">
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

export default FoldBox;
