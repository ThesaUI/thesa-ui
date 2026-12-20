"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type HTMLAttributes,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export type TextDirection = "ltr" | "rtl";

export interface DirFrameProps extends Omit<HTMLAttributes<HTMLDivElement>, "dir"> {
  ref?: Ref<HTMLDivElement>;
  dir?: TextDirection;
  defaultDir?: TextDirection;
  onDirChange?: (dir: TextDirection) => void;
  showToggle?: boolean;
  label?: string;
  effect?: ReactNode;
  children: ReactNode;
}

export function DirFrame({
  ref,
  dir,
  defaultDir = "ltr",
  onDirChange,
  showToggle = true,
  label,
  effect,
  children,
  className,
  ...rest
}: DirFrameProps) {
  const isControlled = dir !== undefined;
  const [internalDir, setInternalDir] = useState<TextDirection>(defaultDir);
  const currentDir: TextDirection = isControlled ? dir : internalDir;

  const ltrBtnRef = useRef<HTMLButtonElement | null>(null);
  const rtlBtnRef = useRef<HTMLButtonElement | null>(null);
  const gliderRef = useRef<HTMLSpanElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);

  const gliderAnimRef = useRef<JSAnimation | null>(null);
  const contentAnimRef = useRef<JSAnimation | null>(null);
  const hasInitializedGliderRef = useRef<boolean>(false);
  const prevDirRef = useRef<TextDirection>(currentDir);

  const selectDir = useCallback(
    (next: TextDirection) => {
      if (next === currentDir) return;
      if (!isControlled) {
        setInternalDir(next);
      }
      onDirChange?.(next);
    },
    [currentDir, isControlled, onDirChange],
  );

  const syncGlider = useCallback(
    (shouldAnimate: boolean) => {
      const glider = gliderRef.current;
      const activeBtn = currentDir === "ltr" ? ltrBtnRef.current : rtlBtnRef.current;
      if (!glider || !activeBtn) return;

      const targetX = Math.round(activeBtn.offsetLeft);
      const targetW = Math.round(activeBtn.offsetWidth);

      gliderAnimRef.current?.cancel();
      gliderAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedGliderRef.current) {
        glider.style.width = `${targetW}px`;
        glider.style.transform = `translate3d(${targetX}px, 0, 0)`;
        glider.style.opacity = "1";
        hasInitializedGliderRef.current = true;
        return;
      }

      glider.style.opacity = "1";
      glider.style.width = `${targetW}px`;
      gliderAnimRef.current = animate(glider, {
        translateX: targetX,
        ease: spring({ stiffness: 460, damping: 28, mass: 0.8 }),
        onComplete: () => {
          glider.style.transform = `translate3d(${targetX}px, 0, 0)`;
        },
      });
    },
    [currentDir],
  );

  useIsomorphicLayoutEffect(() => {
    syncGlider(true);
    return () => {
      gliderAnimRef.current?.cancel();
    };
  }, [syncGlider]);

  useEffect(() => {
    const btn = currentDir === "ltr" ? ltrBtnRef.current : rtlBtnRef.current;
    if (!btn || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      syncGlider(false);
    });
    ro.observe(btn);
    return () => ro.disconnect();
  }, [currentDir, syncGlider]);

  // Smooth directional flip transition on inner content when toggling direction
  useEffect(() => {
    const content = contentRef.current;
    const prev = prevDirRef.current;
    prevDirRef.current = currentDir;

    if (!content || prev === currentDir || prefersReducedMotion()) {
      if (content) {
        content.style.opacity = "";
        content.style.transform = "";
      }
      return;
    }

    const fromX = currentDir === "rtl" ? 12 : -12;
    contentAnimRef.current?.cancel();
    contentAnimRef.current = animate(content, {
      translateX: [fromX, 0],
      opacity: [0.42, 1],
      duration: 240,
      ease: "out(3)",
      onComplete: () => {
        content.style.opacity = "";
        content.style.transform = "";
      },
    });

    return () => {
      contentAnimRef.current?.cancel();
      content.style.opacity = "";
      content.style.transform = "";
    };
  }, [currentDir]);

  const showHeader = showToggle || Boolean(label);

  return (
    <div
      ref={ref}
      data-dir={currentDir}
      data-state={currentDir}
      className={cn("thesa-dir-frame", className)}
      {...rest}
    >
      {effect ? (
        <span className="thesa-dir-frame__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      {showHeader ? (
        <div className="thesa-dir-frame__header" dir={currentDir}>
          <span className="thesa-dir-frame__label">
            {label ?? (currentDir === "ltr" ? "Left-to-Right" : "Right-to-Left")}
          </span>

          {showToggle ? (
            <div
              className="thesa-dir-frame__toggle"
              role="group"
              aria-label="Text direction"
              dir="ltr"
            >
              <span ref={gliderRef} className="thesa-dir-frame__glider" aria-hidden="true" />
              <button
                ref={ltrBtnRef}
                type="button"
                aria-pressed={currentDir === "ltr"}
                data-active={currentDir === "ltr" ? "true" : "false"}
                className="thesa-dir-frame__btn"
                onClick={() => selectDir("ltr")}
              >
                LTR
              </button>
              <button
                ref={rtlBtnRef}
                type="button"
                aria-pressed={currentDir === "rtl"}
                data-active={currentDir === "rtl" ? "true" : "false"}
                className="thesa-dir-frame__btn"
                onClick={() => selectDir("rtl")}
              >
                RTL
              </button>
            </div>
          ) : null}
        </div>
      ) : null}

      <div ref={contentRef} className="thesa-dir-frame__body" dir={currentDir}>
        {children}
      </div>
    </div>
  );
}

export default DirFrame;
