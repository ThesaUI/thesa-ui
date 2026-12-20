"use client";

import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ChangeEvent,
  type DragEvent,
  type KeyboardEvent,
  type PointerEvent as ReactPointerEvent,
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

function assignRef<T>(ref: Ref<T> | undefined, value: T | null): void {
  if (typeof ref === "function") {
    ref(value);
  } else if (ref && typeof ref === "object") {
    ref.current = value;
  }
}

export interface FileDropFile {
  name: string;
  size: number;
  type?: string;
  lastModified?: number;
  id?: string;
  /** Optional explicit progress 0..100; defaults to 100 on drop. */
  progress?: number;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getExtensionBadge(name: string): string {
  const idx = name.lastIndexOf(".");
  if (idx === -1 || idx === name.length - 1) return "FILE";
  return name.slice(idx + 1, idx + 5).toUpperCase();
}

function getFileKey(file: FileDropFile, index: number): string {
  return file.id ?? `${file.name}-${file.size}-${file.lastModified ?? index}`;
}

export interface FileDropProps {
  id?: string;
  files?: ReadonlyArray<FileDropFile>;
  defaultFiles?: ReadonlyArray<FileDropFile>;
  onFilesChange?: (files: FileDropFile[]) => void;
  accept?: string;
  multiple?: boolean;
  maxFiles?: number;
  label?: ReactNode;
  hint?: ReactNode;
  name?: string;
  disabled?: boolean;
  /** Preview active drag-over state (halo bloom + lifted medallion) without pointer drag. */
  draggingPreview?: boolean;
  className?: string;
  effect?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export function FileDrop({
  id: idProp,
  files,
  defaultFiles = [],
  onFilesChange,
  accept,
  multiple = true,
  maxFiles,
  label,
  hint,
  name,
  disabled = false,
  draggingPreview = false,
  className,
  effect,
  ref,
}: FileDropProps) {
  const autoId = useId();
  const inputId = idProp ?? `thesa-fd-${autoId}`;
  const hintId = `${inputId}-hint`;

  const isControlled = files !== undefined;
  const [internalFiles, setInternalFiles] = useState<FileDropFile[]>(() => [...defaultFiles]);
  const [isDragging, setIsDragging] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [fieldsetDisabled, setFieldsetDisabled] = useState(false);

  const inputElRef = useRef<HTMLInputElement | null>(null);
  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const haloRef = useRef<HTMLSpanElement | null>(null);
  const medallionRef = useRef<HTMLSpanElement | null>(null);
  const arrowRef = useRef<SVGSVGElement | null>(null);
  const pillRefs = useRef<Map<string, HTMLLIElement>>(new Map());
  const progressFillRefs = useRef<Map<string, HTMLSpanElement>>(new Map());

  const dragDepthRef = useRef(0);
  const medallionAnimRef = useRef<JSAnimation | null>(null);
  const arrowAnimRef = useRef<JSAnimation | null>(null);
  const haloAnimRef = useRef<JSAnimation | null>(null);
  const pillAnimsRef = useRef<JSAnimation[]>([]);
  const removingKeysRef = useRef<Set<string>>(new Set());
  const seenKeysRef = useRef<Set<string>>(
    new Set((isControlled ? files : defaultFiles).map((f, i) => getFileKey(f, i)))
  );
  const hasMountedStateRef = useRef(false);

  const currentFiles = isControlled ? [...files] : internalFiles;
  const isDisabled = disabled || fieldsetDisabled;
  const isDragActive = (isDragging || draggingPreview) && !isDisabled;
  const isHoverActive = isHovered && !isDisabled;

  const setInputRef = useCallback(
    (node: HTMLInputElement | null) => {
      inputElRef.current = node;
      assignRef(ref, node);
    },
    [ref]
  );

  const commitFiles = useCallback(
    (next: FileDropFile[]) => {
      if (!isControlled) {
        setInternalFiles(next);
      }
      onFilesChange?.(next);
    },
    [isControlled, onFilesChange]
  );

  // Sync native <fieldset disabled> and <form> reset
  useEffect(() => {
    const input = inputElRef.current;
    if (!input) return;

    const syncDisabled = () => {
      setFieldsetDisabled(input.matches(":disabled") && !disabled);
    };
    syncDisabled();

    const fieldset = input.closest("fieldset");
    let observer: MutationObserver | null = null;
    if (fieldset) {
      observer = new MutationObserver(syncDisabled);
      observer.observe(fieldset, { attributes: true, attributeFilter: ["disabled"] });
    }

    const form = input.form;
    const handleReset = () => {
      const next = [...defaultFiles];
      if (!isControlled) {
        setInternalFiles(next);
      }
      onFilesChange?.(next);
    };
    form?.addEventListener("reset", handleReset);

    return () => {
      observer?.disconnect();
      form?.removeEventListener("reset", handleReset);
    };
  }, [defaultFiles, disabled, isControlled, onFilesChange]);

  // Medallion float + halo bloom on hover / drag
  useEffect(() => {
    const medallionEl = medallionRef.current;
    const arrowEl = arrowRef.current;
    const haloEl = haloRef.current;

    medallionAnimRef.current?.cancel();
    arrowAnimRef.current?.cancel();
    haloAnimRef.current?.cancel();

    const targetY = isDragActive ? -6 : isHoverActive ? -3 : 0;
    const targetScale = isDragActive ? 1.08 : isHoverActive ? 1.03 : 1;
    const arrowY = isDragActive ? -2.5 : isHoverActive ? -1.5 : 0;
    const haloOpacity = isDragActive ? 1 : 0;
    const haloScale = isDragActive ? 1 : 0.98;

    if (!hasMountedStateRef.current || prefersReducedMotion()) {
      hasMountedStateRef.current = true;
      if (medallionEl) {
        medallionEl.style.transform =
          targetY === 0 && targetScale === 1
            ? ""
            : `translate3d(0px, ${targetY}px, 0px) scale(${targetScale})`;
      }
      if (arrowEl) {
        arrowEl.style.transform = arrowY === 0 ? "" : `translate3d(0px, ${arrowY}px, 0px)`;
      }
      if (haloEl) {
        haloEl.style.opacity = String(haloOpacity);
        haloEl.style.transform = `scale(${haloScale})`;
      }
      return;
    }

    if (medallionEl) {
      medallionAnimRef.current = animate(medallionEl, {
        translateY: targetY,
        scale: targetScale,
        ease: spring({ stiffness: 460, damping: 24, mass: 0.85 }),
        onComplete: () => {
          if (targetY === 0 && targetScale === 1) {
            medallionEl.style.transform = "";
          }
        },
      });
    }

    if (arrowEl) {
      arrowAnimRef.current = animate(arrowEl, {
        translateY: arrowY,
        ease: spring({ stiffness: 500, damping: 22, mass: 0.78 }),
        onComplete: () => {
          if (arrowY === 0) {
            arrowEl.style.transform = "";
          }
        },
      });
    }

    if (haloEl) {
      haloAnimRef.current = isDragActive
        ? animate(haloEl, {
            opacity: haloOpacity,
            scale: haloScale,
            ease: spring({ stiffness: 380, damping: 24, mass: 0.9 }),
          })
        : animate(haloEl, {
            opacity: haloOpacity,
            scale: haloScale,
            duration: 180,
            ease: "out(3)",
          });
    }

    return () => {
      medallionAnimRef.current?.cancel();
      arrowAnimRef.current?.cancel();
      haloAnimRef.current?.cancel();
    };
  }, [isDragActive, isHoverActive]);

  // Staggered arrival + smooth progress glide for newly added files
  useEffect(() => {
    const newEntries: Array<{ key: string; progress: number }> = [];
    const currentKeys = new Set<string>();

    currentFiles.forEach((file, index) => {
      const key = getFileKey(file, index);
      currentKeys.add(key);
      if (!seenKeysRef.current.has(key)) {
        seenKeysRef.current.add(key);
        newEntries.push({
          key,
          progress: typeof file.progress === "number" ? Math.max(0, Math.min(100, file.progress)) : 100,
        });
      }
    });

    // Clean removed keys from seen set so re-adding animates freshly
    for (const key of Array.from(seenKeysRef.current)) {
      if (!currentKeys.has(key)) {
        seenKeysRef.current.delete(key);
      }
    }

    if (newEntries.length === 0) return;

    const reduced = prefersReducedMotion();

    newEntries.forEach((entry, order) => {
      const pillEl = pillRefs.current.get(entry.key);
      const fillEl = progressFillRefs.current.get(entry.key);
      const offsetPercent = `${entry.progress - 100}%`;

      if (reduced) {
        if (pillEl) {
          pillEl.style.opacity = "1";
          pillEl.style.transform = "";
        }
        if (fillEl) {
          fillEl.style.transform = `translate3d(${offsetPercent}, 0px, 0px)`;
        }
        return;
      }

      if (pillEl) {
        pillAnimsRef.current.push(
          animate(pillEl, {
            opacity: [0, 1],
            translateY: [10, 0],
            scale: [0.96, 1],
            delay: order * 55,
            ease: spring({ stiffness: 460, damping: 26, mass: 0.85 }),
            onComplete: () => {
              pillEl.style.transform = "";
            },
          })
        );
      }

      if (fillEl) {
        pillAnimsRef.current.push(
          animate(fillEl, {
            translateX: ["-100%", offsetPercent],
            duration: 540,
            delay: 90 + order * 55,
            ease: "out(3)",
          })
        );
      }
    });
  }, [currentFiles]);

  useEffect(() => {
    return () => {
      medallionAnimRef.current?.cancel();
      arrowAnimRef.current?.cancel();
      haloAnimRef.current?.cancel();
      for (const anim of pillAnimsRef.current) anim.cancel();
    };
  }, []);

  const appendFiles = useCallback(
    (incoming: FileDropFile[]) => {
      if (isDisabled || incoming.length === 0) return;
      const base = multiple ? [...currentFiles] : [];
      const merged = [...base, ...incoming];
      const limited = typeof maxFiles === "number" ? merged.slice(0, maxFiles) : merged;
      commitFiles(limited);
    },
    [commitFiles, currentFiles, isDisabled, maxFiles, multiple]
  );

  const handleInputChange = (event: ChangeEvent<HTMLInputElement>) => {
    const list = event.target.files;
    if (!list || list.length === 0) return;
    const next: FileDropFile[] = Array.from(list);
    appendFiles(next);
    event.target.value = "";
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    const surface = surfaceRef.current;
    if (!surface) return;
    const rect = surface.getBoundingClientRect();
    const x = Math.round(event.clientX - rect.left);
    const y = Math.round(event.clientY - rect.top);
    surface.style.setProperty("--fd-mx", `${x}px`);
    surface.style.setProperty("--fd-my", `${y}px`);
  };

  const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isDisabled) return;
    dragDepthRef.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (isDisabled) return;
    event.dataTransfer.dropEffect = "copy";
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) {
      setIsDragging(false);
    }
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (isDisabled) return;

    const dropped = event.dataTransfer.files;
    if (dropped && dropped.length > 0) {
      appendFiles(Array.from(dropped));
    }
  };

  const handleTriggerPicker = () => {
    if (isDisabled) return;
    inputElRef.current?.click();
  };

  const handleSurfaceKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (isDisabled) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      handleTriggerPicker();
    }
  };

  const handleRemoveFile = (index: number) => {
    if (isDisabled) return;
    const target = currentFiles[index];
    if (!target) return;
    const key = getFileKey(target, index);
    if (removingKeysRef.current.has(key)) return;

    const pillEl = pillRefs.current.get(key);
    const finalize = () => {
      removingKeysRef.current.delete(key);
      const next = currentFiles.filter((_, idx) => idx !== index);
      commitFiles(next);
    };

    if (!pillEl || prefersReducedMotion()) {
      finalize();
      return;
    }

    removingKeysRef.current.add(key);
    pillAnimsRef.current.push(
      animate(pillEl, {
        opacity: [1, 0],
        scale: [1, 0.92],
        translateY: [0, -4],
        duration: 150,
        ease: "in(2)",
        onComplete: finalize,
      })
    );
  };

  const state = isDragActive ? "dragging" : currentFiles.length > 0 ? "populated" : "idle";

  return (
    <div
      className={cn("thesa-file-drop", className)}
      data-state={state}
      data-dragging={isDragActive ? "true" : "false"}
      data-disabled={isDisabled ? "true" : "false"}
    >
      {label ? (
        <div className="thesa-file-drop__header">
          <label htmlFor={inputId} className="thesa-file-drop__label">
            {label}
          </label>
          {typeof maxFiles === "number" ? (
            <span className="thesa-file-drop__limit">
              {currentFiles.length}/{maxFiles} files
            </span>
          ) : null}
        </div>
      ) : null}

      <div
        ref={surfaceRef}
        role="button"
        tabIndex={isDisabled ? -1 : 0}
        aria-disabled={isDisabled || undefined}
        aria-describedby={hint ? hintId : undefined}
        className="thesa-file-drop__surface"
        onClick={handleTriggerPicker}
        onKeyDown={handleSurfaceKeyDown}
        onPointerMove={handlePointerMove}
        onPointerEnter={() => setIsHovered(true)}
        onPointerLeave={() => setIsHovered(false)}
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        <span ref={haloRef} className="thesa-file-drop__halo" aria-hidden="true" />
        <span className="thesa-file-drop__spotlight" aria-hidden="true" />
        {effect ? (
          <div className="thesa-file-drop__effect" aria-hidden="true">
            {effect}
          </div>
        ) : null}

        <input
          ref={setInputRef}
          id={inputId}
          name={name}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          tabIndex={-1}
          className="thesa-file-drop__native"
          onChange={handleInputChange}
        />

        <span ref={medallionRef} className="thesa-file-drop__medallion" aria-hidden="true">
          <svg
            ref={arrowRef}
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill="none"
            className="thesa-file-drop__arrow"
          >
            <path
              d="M10 13.75V4.75M10 4.75L6.25 8.5M10 4.75L13.75 8.5"
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M4.25 14.25C4.25 15.2 5 16 6 16H14C15 16 15.75 15.2 15.75 14.25"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>

        <div className="thesa-file-drop__copy">
          <span className="thesa-file-drop__title">
            {isDragActive ? "Release to attach files" : "Drop files here or browse"}
          </span>
          <span id={hintId} className="thesa-file-drop__hint">
            {hint ?? (accept ? `Accepted: ${accept}` : "PNG, SVG, PDF, or JSON up to 25 MB")}
          </span>
        </div>
      </div>

      {currentFiles.length > 0 ? (
        <ul className="thesa-file-drop__list" aria-label="Attached files">
          {currentFiles.map((file, index) => {
            const key = getFileKey(file, index);
            const pct = typeof file.progress === "number" ? Math.max(0, Math.min(100, file.progress)) : 100;
            const offset = `${pct - 100}%`;

            return (
              <li
                key={key}
                ref={(el) => {
                  if (el) {
                    pillRefs.current.set(key, el);
                  } else {
                    pillRefs.current.delete(key);
                  }
                }}
                className="thesa-file-drop__pill"
              >
                <span className="thesa-file-drop__badge" aria-hidden="true">
                  {getExtensionBadge(file.name)}
                </span>
                <div className="thesa-file-drop__meta">
                  <div className="thesa-file-drop__row">
                    <span className="thesa-file-drop__name">{file.name}</span>
                    <span className="thesa-file-drop__size">{formatBytes(file.size)}</span>
                  </div>
                  <span className="thesa-file-drop__progress-track" aria-hidden="true">
                    <span
                      ref={(el) => {
                        if (el) {
                          progressFillRefs.current.set(key, el);
                        } else {
                          progressFillRefs.current.delete(key);
                        }
                      }}
                      className="thesa-file-drop__progress-fill"
                      style={{ transform: `translate3d(${offset}, 0px, 0px)` }}
                    />
                  </span>
                </div>
                {!isDisabled ? (
                  <button
                    type="button"
                    className="thesa-file-drop__remove"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => handleRemoveFile(index)}
                  >
                    <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
                      <path
                        d="M3 3L9 9M9 3L3 9"
                        stroke="currentColor"
                        strokeWidth="1.5"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                ) : null}
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}

export default FileDrop;
