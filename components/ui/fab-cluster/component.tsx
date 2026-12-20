"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

export type FabClusterDirection = "up" | "left";

export interface FabClusterAction {
  id: string;
  label: string;
  icon: ReactNode;
  onSelect?: () => void;
}

export interface FabClusterProps extends Omit<HTMLAttributes<HTMLDivElement>, "children"> {
  actions: ReadonlyArray<FabClusterAction>;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  direction?: FabClusterDirection;
  label?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLDivElement>;
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (!ref) return;
  if (typeof ref === "function") {
    ref(value);
  } else {
    (ref as { current: T | null }).current = value;
  }
}

export function FabCluster({
  actions,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  direction = "up",
  label = "Quick actions",
  effect,
  className,
  ref,
  ...rest
}: FabClusterProps) {
  const baseId = useId();
  const listId = `${baseId}-actions`;

  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlledOpen !== undefined ? controlledOpen : uncontrolledOpen;
  const [rendered, setRendered] = useState(isOpen);
  const [pressed, setPressed] = useState(false);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const triggerRef = useRef<HTMLButtonElement | null>(null);
  const plusRef = useRef<SVGSVGElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);
  const actionRefs = useRef<Map<string, HTMLButtonElement>>(new Map());
  const sheenRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  const pressAnimRef = useRef<JSAnimation | null>(null);
  const plusAnimRef = useRef<JSAnimation | null>(null);
  const cascadeAnimRef = useRef<JSAnimation | null>(null);
  const hoverAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const sheenAnimsRef = useRef<Map<string, JSAnimation>>(new Map());
  const plusMountedRef = useRef(false);

  const setMergedRef = useCallback(
    (node: HTMLDivElement | null) => {
      rootRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const setOpen = useCallback(
    (next: boolean, returnFocus = false) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(next);
      }
      onOpenChange?.(next);
      if (!next && returnFocus) {
        triggerRef.current?.focus();
      }
    },
    [controlledOpen, onOpenChange],
  );

  useEffect(() => {
    if (isOpen) {
      setRendered(true);
    }
  }, [isOpen]);

  // Rotate main '+' icon by 45deg into 'x' with spring physics
  useEffect(() => {
    const plus = plusRef.current;
    if (!plus) return;

    plusAnimRef.current?.cancel();
    const targetDeg = isOpen ? 45 : 0;

    if (!plusMountedRef.current || prefersReducedMotion()) {
      plusMountedRef.current = true;
      plus.style.transform = targetDeg === 0 ? "" : `rotate(${targetDeg}deg)`;
      return;
    }

    plusAnimRef.current = animate(plus, {
      rotate: targetDeg,
      ease: spring({ stiffness: 460, damping: 22, mass: 0.7 }),
      onComplete: () => {
        if (targetDeg === 0) {
          plus.style.transform = "";
        }
      },
    });
  }, [isOpen]);

  // Staggered spring cascade for secondary action pills
  useLayoutEffect(() => {
    const list = listRef.current;
    if (!rendered || !list) return;

    const nodes = Array.from(list.querySelectorAll<HTMLButtonElement>(".thesa-fab-cluster__action"));
    if (nodes.length === 0) {
      if (!isOpen) setRendered(false);
      return;
    }

    cascadeAnimRef.current?.cancel();
    cascadeAnimRef.current = null;

    const isUp = direction === "up";

    if (isOpen) {
      if (prefersReducedMotion()) {
        nodes.forEach((el) => {
          el.style.opacity = "1";
          el.style.transform = "";
        });
        return;
      }

      cascadeAnimRef.current = animate(nodes, {
        opacity: [0, 1],
        scale: [0.6, 1],
        ...(isUp ? { translateY: [16, 0] } : { translateX: [16, 0] }),
        delay: stagger(38),
        ease: spring({ stiffness: 520, damping: 24, mass: 0.68 }),
        onComplete: () => {
          nodes.forEach((el) => {
            el.style.transform = "";
          });
        },
      });
      return;
    }

    if (prefersReducedMotion()) {
      setRendered(false);
      return;
    }

    cascadeAnimRef.current = animate(nodes, {
      opacity: 0,
      scale: 0.68,
      ...(isUp ? { translateY: 12 } : { translateX: 12 }),
      delay: stagger(22, { reversed: true }),
      duration: 140,
      ease: "inQuad",
      onComplete: () => {
        setRendered(false);
      },
    });
  }, [isOpen, rendered, direction]);

  // Outside click & Escape dismiss
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      const root = rootRef.current;
      if (!root) return;
      if (event.target instanceof Node && !root.contains(event.target)) {
        setOpen(false, false);
      }
    };

    const handleDocumentKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const root = rootRef.current;
      const focusInside =
        root !== null &&
        document.activeElement instanceof Node &&
        root.contains(document.activeElement);
      setOpen(false, focusInside);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleDocumentKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleDocumentKeyDown);
    };
  }, [isOpen, setOpen]);

  // Cleanup animations on unmount
  useEffect(() => {
    const hoverAnims = hoverAnimsRef.current;
    const sheenAnims = sheenAnimsRef.current;
    return () => {
      pressAnimRef.current?.cancel();
      plusAnimRef.current?.cancel();
      cascadeAnimRef.current?.cancel();
      for (const anim of hoverAnims.values()) anim.cancel();
      for (const anim of sheenAnims.values()) anim.cancel();
      hoverAnims.clear();
      sheenAnims.clear();
    };
  }, []);

  const animateMainPress = useCallback((down: boolean) => {
    const el = triggerRef.current;
    if (!el || prefersReducedMotion()) return;
    pressAnimRef.current?.cancel();
    if (down) {
      pressAnimRef.current = animate(el, {
        scale: 0.92,
        duration: 75,
        ease: "outQuad",
      });
    } else {
      pressAnimRef.current = animate(el, {
        scale: 1,
        ease: spring({ stiffness: 540, damping: 22, mass: 0.7 }),
        onComplete: () => {
          el.style.transform = "";
        },
      });
    }
  }, []);

  const handleActionEnter = useCallback((id: string) => {
    if (prefersReducedMotion()) return;
    const btn = actionRefs.current.get(id);
    const sheen = sheenRefs.current.get(id);

    if (btn) {
      hoverAnimsRef.current.get(id)?.cancel();
      hoverAnimsRef.current.set(
        id,
        animate(btn, {
          translateY: -2,
          ease: spring({ stiffness: 460, damping: 24, mass: 0.68 }),
        }),
      );
    }

    if (sheen) {
      sheenAnimsRef.current.get(id)?.cancel();
      sheenAnimsRef.current.set(
        id,
        animate(sheen, {
          translateX: ["-135%", "270%"],
          opacity: [0, 0.85, 0],
          duration: 520,
          ease: "out(2)",
        }),
      );
    }
  }, []);

  const handleActionLeave = useCallback((id: string) => {
    const btn = actionRefs.current.get(id);
    if (!btn || prefersReducedMotion()) return;
    hoverAnimsRef.current.get(id)?.cancel();
    hoverAnimsRef.current.set(
      id,
      animate(btn, {
        translateY: 0,
        ease: spring({ stiffness: 440, damping: 26, mass: 0.7 }),
        onComplete: () => {
          btn.style.transform = "";
        },
      }),
    );
  }, []);

  const handleTriggerPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    setPressed(true);
    animateMainPress(true);
  };

  const handleTriggerPointerUp = () => {
    if (pressed) {
      setPressed(false);
      animateMainPress(false);
    }
  };

  const handleTriggerKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      setOpen(false, true);
    }
  };

  return (
    <div
      ref={setMergedRef}
      className={cn("thesa-fab-cluster", className)}
      data-open={isOpen ? "true" : "false"}
      data-direction={direction}
      data-state={isOpen ? "open" : "closed"}
      {...rest}
    >
      {rendered ? (
        <div
          ref={listRef}
          id={listId}
          role="group"
          aria-label={label}
          className={cn(
            "thesa-fab-cluster__list",
            `thesa-fab-cluster__list--${direction}`,
          )}
        >
          {actions.map((action) => (
            <button
              key={action.id}
              ref={(node) => {
                if (node) {
                  actionRefs.current.set(action.id, node);
                } else {
                  actionRefs.current.delete(action.id);
                }
              }}
              type="button"
              className="thesa-fab-cluster__action"
              onPointerEnter={() => handleActionEnter(action.id)}
              onPointerLeave={() => handleActionLeave(action.id)}
              onClick={() => {
                action.onSelect?.();
                setOpen(false, true);
              }}
            >
              <span className="thesa-fab-cluster__sheen-clip" aria-hidden="true">
                <span
                  ref={(node) => {
                    if (node) {
                      sheenRefs.current.set(action.id, node);
                    } else {
                      sheenRefs.current.delete(action.id);
                    }
                  }}
                  className="thesa-fab-cluster__sheen"
                />
              </span>
              <span className="thesa-fab-cluster__action-icon" aria-hidden="true">
                {action.icon}
              </span>
              <span className="thesa-fab-cluster__action-label">{action.label}</span>
            </button>
          ))}
        </div>
      ) : null}

      <button
        ref={triggerRef}
        type="button"
        aria-label={label}
        aria-expanded={isOpen}
        aria-controls={rendered ? listId : undefined}
        className="thesa-fab-cluster__trigger"
        data-pressed={pressed ? "true" : "false"}
        onClick={() => setOpen(!isOpen, false)}
        onPointerDown={handleTriggerPointerDown}
        onPointerUp={handleTriggerPointerUp}
        onPointerLeave={handleTriggerPointerUp}
        onPointerCancel={handleTriggerPointerUp}
        onKeyDown={handleTriggerKeyDown}
      >
        {effect ? (
          <span className="thesa-fab-cluster__effect" aria-hidden="true">
            {effect}
          </span>
        ) : null}
        <span className="thesa-fab-cluster__glow" aria-hidden="true" />
        <svg
          ref={plusRef}
          className="thesa-fab-cluster__plus"
          width="18"
          height="18"
          viewBox="0 0 18 18"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M9 3.75V14.25M3.75 9H14.25"
            stroke="currentColor"
            strokeWidth="1.75"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </button>
    </div>
  );
}

export default FabCluster;
