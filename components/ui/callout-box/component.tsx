"use client";

import {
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
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type CalloutBoxTone = "note" | "tip" | "caution" | "important";

export interface CalloutBoxProps extends HTMLAttributes<HTMLDivElement> {
  tone?: CalloutBoxTone;
  title: string;
  children: ReactNode;
  collapsible?: boolean;
  defaultOpen?: boolean;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function ToneGlyph({ tone }: { tone: CalloutBoxTone }) {
  switch (tone) {
    case "tip":
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M8 2.25L9.35 5.9L13 7.25L9.35 8.6L8 12.25L6.65 8.6L3 7.25L6.65 5.9L8 2.25Z"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M12.2 11.2L12.75 12.65L14.2 13.2L12.75 13.75L12.2 15.2L11.65 13.75L10.2 13.2L11.65 12.65L12.2 11.2Z"
            fill="currentColor"
          />
        </svg>
      );
    case "caution":
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M8 2.5L13.75 12.75H2.25L8 2.5Z"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 6.2V9"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <path
            d="M8 11.15H8.01"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "important":
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <path
            d="M8 2.15L13.85 8L8 13.85L2.15 8L8 2.15Z"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M8 5.4V8.4"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <path
            d="M8 10.65H8.01"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case "note":
    default:
      return (
        <svg viewBox="0 0 16 16" width="16" height="16" fill="none" aria-hidden="true">
          <circle
            cx="8"
            cy="8"
            r="5.6"
            stroke="currentColor"
            strokeWidth="1.55"
          />
          <path
            d="M8 7.35V10.8"
            stroke="currentColor"
            strokeWidth="1.55"
            strokeLinecap="round"
          />
          <path
            d="M8 5.15H8.01"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
  }
}

export function CalloutBox({
  tone = "note",
  title,
  children,
  collapsible = false,
  defaultOpen = true,
  effect,
  className,
  onPointerEnter,
  onPointerLeave,
  ref,
  ...rest
}: CalloutBoxProps) {
  const uid = useId();
  const triggerId = `${uid}-trigger`;
  const panelId = `${uid}-panel`;

  const [open, setOpen] = useState<boolean>(collapsible ? defaultOpen : true);
  const [hovered, setHovered] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const sheenRef = useRef<HTMLSpanElement | null>(null);
  const chevronRef = useRef<SVGSVGElement | null>(null);
  const bodyContentRef = useRef<HTMLDivElement | null>(null);

  const prevOpenRef = useRef<boolean>(open);
  const medallionAnimRef = useRef<JSAnimation | null>(null);
  const haloAnimRef = useRef<JSAnimation | null>(null);
  const sheenAnimRef = useRef<JSAnimation | null>(null);
  const chevronAnimRef = useRef<JSAnimation | null>(null);
  const bodyAnimRef = useRef<JSAnimation | null>(null);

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

  // Keep open in sync if collapsible is turned off
  useEffect(() => {
    if (!collapsible) {
      setOpen(true);
    }
  }, [collapsible]);

  // Subtle popping spring on the circular glyph medallion when tone changes
  useEffect(() => {
    const medallion = medallionRef.current;
    if (!medallion) return;

    medallionAnimRef.current?.cancel();
    medallionAnimRef.current = null;

    if (prefersReducedMotion()) {
      medallion.style.transform = "";
      return;
    }

    medallionAnimRef.current = animate(medallion, {
      scale: [0.82, 1],
      rotate: [-8, 0],
      ease: spring({ stiffness: 430, damping: 22, mass: 0.78 }),
      onComplete: () => {
        medallion.style.transform = "";
      },
    });

    return () => {
      medallionAnimRef.current?.cancel();
      medallionAnimRef.current = null;
    };
  }, [tone]);

  // Spring-rotating chevron + smooth body reveal on collapse/expand
  useEffect(() => {
    const chevron = chevronRef.current;
    const body = bodyContentRef.current;
    const didChange = prevOpenRef.current !== open;
    prevOpenRef.current = open;

    chevronAnimRef.current?.cancel();
    chevronAnimRef.current = null;
    bodyAnimRef.current?.cancel();
    bodyAnimRef.current = null;

    const targetAngle = open ? 180 : 0;

    if (prefersReducedMotion() || !didChange) {
      if (chevron) {
        chevron.style.transform = targetAngle === 0 ? "" : `rotate(${targetAngle}deg)`;
      }
      if (body) {
        body.style.opacity = open ? "1" : "0";
        body.style.transform = "";
      }
      return;
    }

    if (chevron) {
      chevronAnimRef.current = animate(chevron, {
        rotate: open ? [0, 180] : [180, 0],
        ease: spring({ stiffness: 440, damping: 22, mass: 0.78 }),
        onComplete: () => {
          if (!open) chevron.style.transform = "";
        },
      });
    }

    if (body) {
      bodyAnimRef.current = animate(body, {
        opacity: open ? [0, 1] : [1, 0],
        translateY: open ? [-4, 0] : [0, -4],
        duration: open ? 240 : 150,
        ease: open ? "out(3)" : "out(2)",
        onComplete: () => {
          if (open) body.style.transform = "";
        },
      });
    }

    return () => {
      chevronAnimRef.current?.cancel();
      bodyAnimRef.current?.cancel();
    };
  }, [open]);

  // Ambient halo bloom + soft diagonal glass hover sheen
  useEffect(() => {
    const halo = haloRef.current;
    const sheen = sheenRef.current;

    haloAnimRef.current?.cancel();
    haloAnimRef.current = null;
    sheenAnimRef.current?.cancel();
    sheenAnimRef.current = null;

    if (prefersReducedMotion()) {
      if (halo) {
        halo.style.opacity = hovered ? "0.8" : "0.52";
        halo.style.transform = "";
      }
      if (sheen) {
        sheen.style.opacity = "0";
        sheen.style.transform = "";
      }
      return;
    }

    if (halo) {
      haloAnimRef.current = animate(halo, {
        scale: hovered ? 1.14 : 1,
        opacity: hovered ? 0.85 : 0.52,
        duration: hovered ? 260 : 300,
        ease: "out(3)",
        onComplete: () => {
          if (!hovered) halo.style.transform = "";
        },
      });
    }

    if (sheen && hovered) {
      sheenAnimRef.current = animate(sheen, {
        translateX: ["-135%", "225%"],
        opacity: [0, 0.85, 0],
        duration: 640,
        ease: "out(2)",
        onComplete: () => {
          sheen.style.opacity = "0";
          sheen.style.transform = "translate3d(-135%, 0, 0)";
        },
      });
    } else if (sheen) {
      sheen.style.opacity = "0";
      sheen.style.transform = "translate3d(-135%, 0, 0)";
    }

    return () => {
      haloAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
    };
  }, [hovered]);

  useEffect(() => {
    return () => {
      medallionAnimRef.current?.cancel();
      haloAnimRef.current?.cancel();
      sheenAnimRef.current?.cancel();
      chevronAnimRef.current?.cancel();
      bodyAnimRef.current?.cancel();
    };
  }, []);

  const handlePointerEnter = (event: PointerEvent<HTMLDivElement>) => {
    onPointerEnter?.(event);
    if (event.pointerType !== "touch") {
      setHovered(true);
    }
  };

  const handlePointerLeave = (event: PointerEvent<HTMLDivElement>) => {
    onPointerLeave?.(event);
    setHovered(false);
  };

  const isOpen = collapsible ? open : true;

  return (
    <div
      ref={assignRef}
      className={cn("thesa-callout-box", className)}
      data-tone={tone}
      data-collapsible={collapsible ? "true" : "false"}
      data-open={isOpen ? "true" : "false"}
      data-state={isOpen ? "open" : "closed"}
      onPointerEnter={handlePointerEnter}
      onPointerLeave={handlePointerLeave}
      {...rest}
    >
      {effect ? (
        <span className="thesa-callout-box__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span ref={sheenRef} className="thesa-callout-box__sheen" aria-hidden="true" />

      <div className="thesa-callout-box__inner">
        {collapsible ? (
          <button
            id={triggerId}
            type="button"
            className="thesa-callout-box__header thesa-callout-box__header--trigger"
            aria-expanded={isOpen}
            aria-controls={panelId}
            onClick={() => setOpen((prev) => !prev)}
          >
            <span className="thesa-callout-box__medallion-wrap" aria-hidden="true">
              <span ref={haloRef} className="thesa-callout-box__halo" />
              <span ref={medallionRef} className="thesa-callout-box__medallion">
                <ToneGlyph tone={tone} />
              </span>
            </span>

            <span className="thesa-callout-box__title">{title}</span>

            <span className="thesa-callout-box__chevron-pill" aria-hidden="true">
              <svg
                ref={chevronRef}
                className="thesa-callout-box__chevron"
                viewBox="0 0 16 16"
                width="14"
                height="14"
                fill="none"
              >
                <path
                  d="M4.25 6.25L8 10L11.75 6.25"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
          </button>
        ) : (
          <div className="thesa-callout-box__header">
            <span className="thesa-callout-box__medallion-wrap" aria-hidden="true">
              <span ref={haloRef} className="thesa-callout-box__halo" />
              <span ref={medallionRef} className="thesa-callout-box__medallion">
                <ToneGlyph tone={tone} />
              </span>
            </span>

            <span className="thesa-callout-box__title">{title}</span>
          </div>
        )}

        <div
          id={panelId}
          role={collapsible ? "region" : undefined}
          aria-labelledby={collapsible ? triggerId : undefined}
          className="thesa-callout-box__collapse"
        >
          <div className="thesa-callout-box__collapse-inner">
            <div ref={bodyContentRef} className="thesa-callout-box__body">
              {children}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default CalloutBox;
