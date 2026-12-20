"use client";

import {
  Fragment,
  useCallback,
  useEffect,
  useMemo,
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

export type KeyCapVariant = "flat" | "tactile";
export type KeyCapSize = "sm" | "md";

export interface KeyCapProps extends Omit<HTMLAttributes<HTMLSpanElement>, "children"> {
  ref?: Ref<HTMLSpanElement>;
  keys: string[] | string;
  interactive?: boolean;
  listenKey?: string;
  pressed?: boolean;
  variant?: KeyCapVariant;
  size?: KeyCapSize;
  separator?: string;
  onPress?: () => void;
  effect?: ReactNode;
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

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  return (
    tag === "INPUT" ||
    tag === "TEXTAREA" ||
    tag === "SELECT" ||
    target.isContentEditable
  );
}

export function KeyCap({
  ref,
  keys,
  interactive = false,
  listenKey,
  pressed: controlledPressed,
  variant = "tactile",
  size = "md",
  separator,
  onPress,
  effect,
  className,
  onPointerEnter,
  onPointerDown,
  onPointerUp,
  onPointerLeave,
  onPointerCancel,
  onKeyDown,
  onKeyUp,
  tabIndex,
  role,
  ...rest
}: KeyCapProps) {
  const hostRef = useRef<HTMLSpanElement | null>(null);
  const faceRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const sheenRefs = useRef<Array<HTMLSpanElement | null>>([]);
  const faceAnimsRef = useRef<JSAnimation[]>([]);
  const sheenAnimsRef = useRef<JSAnimation[]>([]);
  const hasMountedRef = useRef(false);
  const prevPressedRef = useRef(false);

  const [hovered, setHovered] = useState(false);
  const [pointerPressed, setPointerPressed] = useState(false);
  const [keyPressed, setKeyPressed] = useState(false);

  const keyList = useMemo(() => {
    return Array.isArray(keys) ? keys : [keys];
  }, [keys]);

  const isPressed =
    controlledPressed !== undefined ? controlledPressed : pointerPressed || keyPressed;

  const setMergedRef = useCallback(
    (node: HTMLSpanElement | null) => {
      hostRef.current = node;
      assignRef(ref, node);
    },
    [ref],
  );

  const cancelFaceAnims = useCallback(() => {
    for (const anim of faceAnimsRef.current) {
      anim.cancel();
    }
    faceAnimsRef.current = [];
  }, []);

  const cancelSheenAnims = useCallback(() => {
    for (const anim of sheenAnimsRef.current) {
      anim.cancel();
    }
    sheenAnimsRef.current = [];
  }, []);

  useEffect(() => {
    const faces = faceRefs.current.filter((el): el is HTMLSpanElement => el !== null);
    const sheens = sheenRefs.current.filter((el): el is HTMLSpanElement => el !== null);
    if (faces.length === 0) return;

    const travelY = variant === "tactile" ? 3 : 2;
    const preTensionY = interactive && hovered ? 1 : 0;
    const targetY = isPressed ? travelY : preTensionY;
    const reduced = prefersReducedMotion();
    const justPressed = isPressed && !prevPressedRef.current;
    prevPressedRef.current = isPressed;

    if (!hasMountedRef.current) {
      hasMountedRef.current = true;
      for (const face of faces) {
        face.style.transform = targetY === 0 ? "" : `translateY(${targetY}px)`;
      }
      for (const sheen of sheens) {
        sheen.style.opacity = "0";
      }
      return;
    }

    cancelFaceAnims();

    if (reduced) {
      for (const face of faces) {
        face.style.transform = targetY === 0 ? "" : `translateY(${targetY}px)`;
      }
      for (const sheen of sheens) {
        sheen.style.opacity = "0";
      }
      return;
    }

    for (const face of faces) {
      const anim = isPressed
        ? animate(face, {
            translateY: travelY,
            duration: 55,
            ease: "outQuad",
          })
        : hovered && interactive
          ? animate(face, {
              translateY: preTensionY,
              duration: 140,
              ease: "outCubic",
            })
          : animate(face, {
              translateY: 0,
              ease: spring({ stiffness: 680, damping: 22, mass: 0.62 }),
              onComplete: () => {
                face.style.transform = "";
              },
            });
      faceAnimsRef.current.push(anim);
    }

    if (justPressed) {
      cancelSheenAnims();
      for (const sheen of sheens) {
        sheenAnimsRef.current.push(
          animate(sheen, {
            translateX: ["-115%", "115%"],
            opacity: [0, 0.82, 0],
            duration: 360,
            ease: "outCubic",
          }),
        );
      }
    }
  }, [
    isPressed,
    hovered,
    interactive,
    variant,
    cancelFaceAnims,
    cancelSheenAnims,
  ]);

  useEffect(() => {
    if (!listenKey || typeof window === "undefined") return;
    const normalizedTarget = listenKey.toLowerCase();

    const handleWindowKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.repeat) return;
      if (normalizedTarget !== "escape" && isEditableTarget(event.target)) return;
      if (event.key.toLowerCase() === normalizedTarget) {
        setKeyPressed(true);
        onPress?.();
      }
    };

    const handleWindowKeyUp = (event: globalThis.KeyboardEvent) => {
      if (event.key.toLowerCase() === normalizedTarget) {
        setKeyPressed(false);
      }
    };

    const handleWindowBlur = () => {
      setKeyPressed(false);
    };

    window.addEventListener("keydown", handleWindowKeyDown);
    window.addEventListener("keyup", handleWindowKeyUp);
    window.addEventListener("blur", handleWindowBlur);

    return () => {
      window.removeEventListener("keydown", handleWindowKeyDown);
      window.removeEventListener("keyup", handleWindowKeyUp);
      window.removeEventListener("blur", handleWindowBlur);
    };
  }, [listenKey, onPress]);

  useEffect(() => {
    return () => {
      cancelFaceAnims();
      cancelSheenAnims();
    };
  }, [cancelFaceAnims, cancelSheenAnims]);

  const handlePointerEnter = (e: PointerEvent<HTMLSpanElement>) => {
    if (interactive) {
      setHovered(true);
    }
    onPointerEnter?.(e);
  };

  const handlePointerDown = (e: PointerEvent<HTMLSpanElement>) => {
    if (interactive && e.button === 0) {
      setPointerPressed(true);
      onPress?.();
    }
    onPointerDown?.(e);
  };

  const handlePointerUp = (e: PointerEvent<HTMLSpanElement>) => {
    if (pointerPressed) {
      setPointerPressed(false);
    }
    onPointerUp?.(e);
  };

  const handlePointerLeave = (e: PointerEvent<HTMLSpanElement>) => {
    setHovered(false);
    if (pointerPressed) {
      setPointerPressed(false);
    }
    onPointerLeave?.(e);
  };

  const handlePointerCancel = (e: PointerEvent<HTMLSpanElement>) => {
    setHovered(false);
    if (pointerPressed) {
      setPointerPressed(false);
    }
    onPointerCancel?.(e);
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (interactive && (e.key === " " || e.key === "Enter") && !e.repeat) {
      e.preventDefault();
      setPointerPressed(true);
      onPress?.();
    }
    onKeyDown?.(e);
  };

  const handleKeyUp = (e: KeyboardEvent<HTMLSpanElement>) => {
    if (interactive && pointerPressed && (e.key === " " || e.key === "Enter")) {
      setPointerPressed(false);
    }
    onKeyUp?.(e);
  };

  return (
    <span
      ref={setMergedRef}
      role={interactive ? (role ?? "button") : role}
      tabIndex={interactive ? (tabIndex ?? 0) : tabIndex}
      aria-pressed={interactive ? isPressed : undefined}
      data-variant={variant}
      data-size={size}
      data-state={isPressed ? "pressed" : hovered && interactive ? "hover" : "idle"}
      data-pressed={isPressed ? "true" : "false"}
      data-interactive={interactive ? "true" : "false"}
      className={cn("thesa-key-cap", className)}
      onPointerEnter={handlePointerEnter}
      onPointerDown={handlePointerDown}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerLeave}
      onPointerCancel={handlePointerCancel}
      onKeyDown={handleKeyDown}
      onKeyUp={handleKeyUp}
      {...rest}
    >
      {effect ? (
        <span className="thesa-key-cap__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <span className="thesa-key-cap__chord">
        {keyList.map((keyLabel, idx) => (
          <Fragment key={`${keyLabel}-${idx}`}>
            {idx > 0 && separator ? (
              <span className="thesa-key-cap__sep" aria-hidden="true">
                {separator}
              </span>
            ) : null}
            <kbd className="thesa-key-cap__well">
              <span
                ref={(el) => {
                  faceRefs.current[idx] = el;
                }}
                className="thesa-key-cap__face"
              >
                <span
                  ref={(el) => {
                    sheenRefs.current[idx] = el;
                  }}
                  className="thesa-key-cap__sheen"
                  aria-hidden="true"
                />
                <span className="thesa-key-cap__glyph">{keyLabel}</span>
              </span>
            </kbd>
          </Fragment>
        ))}
      </span>
    </span>
  );
}

export default KeyCap;
