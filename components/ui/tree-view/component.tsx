"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type HTMLAttributes,
  type KeyboardEvent,
  type ReactNode,
  type Ref,
} from "react";
import { animate, spring, stagger, type JSAnimation } from "animejs";
import { cn } from "cn";
import "./styles.css";

const useIsomorphicLayoutEffect = typeof window !== "undefined" ? useLayoutEffect : useEffect;

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return true;
  if (document.documentElement.dataset.reducedMotion === "true") return true;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export interface TreeNode {
  id: string;
  label: string;
  meta?: string;
  children?: TreeNode[];
}

export interface TreeViewProps extends Omit<HTMLAttributes<HTMLDivElement>, "onSelect"> {
  ref?: Ref<HTMLDivElement>;
  nodes: ReadonlyArray<TreeNode>;
  selectedId?: string;
  defaultSelectedId?: string;
  onSelect?: (id: string) => void;
  defaultExpandedIds?: string[];
  ariaLabel?: string;
  effect?: ReactNode;
}

interface FlatTreeEntry {
  node: TreeNode;
  depth: number;
  parentId: string | null;
  hasChildren: boolean;
}

function flattenVisible(
  nodes: ReadonlyArray<TreeNode>,
  expanded: ReadonlySet<string>,
  depth = 0,
  parentId: string | null = null,
): FlatTreeEntry[] {
  const result: FlatTreeEntry[] = [];
  for (const node of nodes) {
    const hasChildren = Boolean(node.children && node.children.length > 0);
    result.push({ node, depth, parentId, hasChildren });
    if (hasChildren && expanded.has(node.id) && node.children) {
      result.push(...flattenVisible(node.children, expanded, depth + 1, node.id));
    }
  }
  return result;
}

interface TreeBranchProps {
  node: TreeNode;
  depth: number;
  selectedId: string;
  tabbableId: string;
  expandedIds: ReadonlySet<string>;
  onSelectNode: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onRowKeyDown: (id: string, event: KeyboardEvent<HTMLDivElement>) => void;
  registerRow: (id: string, el: HTMLDivElement | null) => void;
}

function TreeBranch({
  node,
  depth,
  selectedId,
  tabbableId,
  expandedIds,
  onSelectNode,
  onToggleExpand,
  onRowKeyDown,
  registerRow,
}: TreeBranchProps) {
  const hasChildren = Boolean(node.children && node.children.length > 0);
  const isExpanded = hasChildren && expandedIds.has(node.id);
  const isSelected = node.id === selectedId;
  const isTabbable = node.id === tabbableId;

  const chevronRef = useRef<SVGSVGElement | null>(null);
  const childrenListRef = useRef<HTMLDivElement | null>(null);
  const prevExpandedRef = useRef<boolean>(isExpanded);
  const animsRef = useRef<JSAnimation[]>([]);

  useEffect(() => {
    const didChange = prevExpandedRef.current !== isExpanded;
    prevExpandedRef.current = isExpanded;

    for (const anim of animsRef.current) {
      anim.cancel();
    }
    animsRef.current = [];

    const chevron = chevronRef.current;
    const childList = childrenListRef.current;
    const reduced = prefersReducedMotion();

    if (chevron) {
      if (reduced || !didChange) {
        chevron.style.transform = isExpanded ? "rotate(90deg)" : "";
      } else {
        animsRef.current.push(
          animate(chevron, {
            rotate: isExpanded ? [0, 90] : [90, 0],
            ease: spring({ stiffness: 460, damping: 24, mass: 0.78 }),
            onComplete: () => {
              if (!isExpanded) {
                chevron.style.transform = "";
              }
            },
          }),
        );
      }
    }

    if (childList && isExpanded && didChange && !reduced) {
      const directChildren = Array.from(childList.children).filter(
        (el): el is HTMLElement => el instanceof HTMLElement,
      );
      if (directChildren.length > 0) {
        animsRef.current.push(
          animate(directChildren, {
            opacity: [0, 1],
            translateY: [-6, 0],
            delay: stagger(28),
            duration: 210,
            ease: "out(3)",
            onComplete: () => {
              for (const child of directChildren) {
                child.style.transform = "";
                child.style.opacity = "";
              }
            },
          }),
        );
      }
    }

    return () => {
      for (const anim of animsRef.current) {
        anim.cancel();
      }
      animsRef.current = [];
    };
  }, [isExpanded]);

  const rowStyle = { "--tree-depth": depth } as CSSProperties;

  return (
    <div
      className="thesa-tree-view__node"
      role="treeitem"
      aria-selected={isSelected}
      aria-expanded={hasChildren ? isExpanded : undefined}
      tabIndex={isTabbable ? 0 : -1}
      data-selected={isSelected ? "true" : "false"}
      data-branch={hasChildren ? "true" : "false"}
      data-expanded={hasChildren ? (isExpanded ? "true" : "false") : undefined}
      ref={(el) => registerRow(node.id, el)}
      onKeyDown={(e) => {
        e.stopPropagation();
        onRowKeyDown(node.id, e);
      }}
    >
      <div
        className="thesa-tree-view__row"
        style={rowStyle}
        data-selected={isSelected ? "true" : "false"}
        onClick={() => {
          onSelectNode(node.id);
          if (hasChildren) {
            onToggleExpand(node.id);
          }
        }}
      >
        <span className="thesa-tree-view__chevron-slot" aria-hidden="true">
          {hasChildren ? (
            <svg
              ref={chevronRef}
              className="thesa-tree-view__chevron"
              width="14"
              height="14"
              viewBox="0 0 14 14"
              fill="none"
            >
              <path
                d="M5.25 3.5L8.75 7L5.25 10.5"
                stroke="currentColor"
                strokeWidth="1.45"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <span className="thesa-tree-view__leaf-dot" />
          )}
        </span>

        <span className="thesa-tree-view__kind-icon" aria-hidden="true">
          {hasChildren ? (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path
                d="M2.25 4.25C2.25 3.7 2.7 3.25 3.25 3.25H6.4L7.75 4.75H12.75C13.3 4.75 13.75 5.2 13.75 5.75V11.75C13.75 12.3 13.3 12.75 12.75 12.75H3.25C2.7 12.75 2.25 12.3 2.25 11.75V4.25Z"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          ) : (
            <svg width="15" height="15" viewBox="0 0 16 16" fill="none">
              <path
                d="M4.25 2.5H9.25L12.25 5.5V12.5C12.25 13.05 11.8 13.5 11.25 13.5H4.25C3.7 13.5 3.25 13.05 3.25 12.5V3.5C3.25 2.95 3.7 2.5 4.25 2.5Z"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M9 2.75V5.75H12"
                stroke="currentColor"
                strokeWidth="1.35"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </span>

        <span className="thesa-tree-view__label">{node.label}</span>

        {node.meta ? <span className="thesa-tree-view__meta">{node.meta}</span> : null}
      </div>

      {hasChildren && node.children ? (
        <div
          className="thesa-tree-view__children-shell"
          data-open={isExpanded ? "true" : "false"}
          aria-hidden={!isExpanded}
        >
          <div className="thesa-tree-view__children-clip">
            <div ref={childrenListRef} className="thesa-tree-view__children-list" role="group">
              {node.children.map((child) => (
                <TreeBranch
                  key={child.id}
                  node={child}
                  depth={depth + 1}
                  selectedId={selectedId}
                  tabbableId={tabbableId}
                  expandedIds={expandedIds}
                  onSelectNode={onSelectNode}
                  onToggleExpand={onToggleExpand}
                  onRowKeyDown={onRowKeyDown}
                  registerRow={registerRow}
                />
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}

export function TreeView({
  ref,
  nodes,
  selectedId,
  defaultSelectedId,
  onSelect,
  defaultExpandedIds = [],
  ariaLabel,
  effect,
  className,
  id,
  "aria-label": nativeAriaLabel,
  ...rest
}: TreeViewProps) {
  const generatedId = useId();
  const treeId = id ?? generatedId;

  const isControlled = selectedId !== undefined;
  const [internalSelectedId, setInternalSelectedId] = useState<string>(
    defaultSelectedId ?? nodes[0]?.id ?? "",
  );
  const currentSelectedId = isControlled ? selectedId : internalSelectedId;

  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set(defaultExpandedIds));

  const bodyRef = useRef<HTMLDivElement | null>(null);
  const pillRef = useRef<HTMLSpanElement | null>(null);
  const nodeRefs = useRef<Map<string, HTMLDivElement>>(new Map());
  const pillAnimRef = useRef<JSAnimation | null>(null);
  const hasInitializedRef = useRef<boolean>(false);

  const visibleEntries = useMemo(
    () => flattenVisible(nodes, expandedIds),
    [nodes, expandedIds],
  );

  const tabbableId = useMemo(() => {
    if (visibleEntries.some((entry) => entry.node.id === currentSelectedId)) {
      return currentSelectedId;
    }
    return visibleEntries[0]?.node.id ?? "";
  }, [currentSelectedId, visibleEntries]);

  const registerRow = useCallback((nodeId: string, el: HTMLDivElement | null) => {
    if (el) {
      nodeRefs.current.set(nodeId, el);
    } else {
      nodeRefs.current.delete(nodeId);
    }
  }, []);

  const syncPill = useCallback(
    (shouldAnimate: boolean) => {
      const body = bodyRef.current;
      const pill = pillRef.current;
      if (!body || !pill) return;

      const nodeEl = nodeRefs.current.get(currentSelectedId);
      const rowEl = nodeEl?.querySelector<HTMLElement>(":scope > .thesa-tree-view__row") ?? null;
      const isVisible = visibleEntries.some((entry) => entry.node.id === currentSelectedId);

      if (!rowEl || !isVisible) {
        pill.style.opacity = "0";
        return;
      }

      const bodyRect = body.getBoundingClientRect();
      const rowRect = rowEl.getBoundingClientRect();
      const targetY = Math.round(rowRect.top - bodyRect.top);
      const targetH = Math.round(rowRect.height);

      pillAnimRef.current?.cancel();
      pillAnimRef.current = null;

      if (!shouldAnimate || prefersReducedMotion() || !hasInitializedRef.current) {
        pill.style.height = `${targetH}px`;
        pill.style.transform = `translate3d(0, ${targetY}px, 0)`;
        pill.style.opacity = "1";
        hasInitializedRef.current = true;
        return;
      }

      pill.style.opacity = "1";
      pillAnimRef.current = animate(pill, {
        translateY: targetY,
        height: targetH,
        ease: spring({ stiffness: 430, damping: 29, mass: 0.82 }),
      });
    },
    [currentSelectedId, visibleEntries],
  );

  useIsomorphicLayoutEffect(() => {
    syncPill(true);
  }, [syncPill]);

  useEffect(() => {
    const body = bodyRef.current;
    if (!body || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => {
      syncPill(false);
    });
    observer.observe(body);

    const handleTransitionEnd = () => syncPill(false);
    body.addEventListener("transitionend", handleTransitionEnd);

    return () => {
      observer.disconnect();
      body.removeEventListener("transitionend", handleTransitionEnd);
    };
  }, [syncPill]);

  useEffect(() => {
    return () => {
      pillAnimRef.current?.cancel();
    };
  }, []);

  const selectNode = useCallback(
    (nodeId: string, shouldFocus = false) => {
      if (!isControlled) {
        setInternalSelectedId(nodeId);
      }
      if (nodeId !== currentSelectedId) {
        onSelect?.(nodeId);
      }
      if (shouldFocus) {
        nodeRefs.current.get(nodeId)?.focus();
      }
    },
    [currentSelectedId, isControlled, onSelect],
  );

  const toggleExpand = useCallback((nodeId: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(nodeId)) {
        next.delete(nodeId);
      } else {
        next.add(nodeId);
      }
      return next;
    });
  }, []);

  const handleRowKeyDown = useCallback(
    (nodeId: string, event: KeyboardEvent<HTMLDivElement>) => {
      const currentIdx = visibleEntries.findIndex((entry) => entry.node.id === nodeId);
      if (currentIdx < 0) return;
      const entry = visibleEntries[currentIdx];
      if (!entry) return;

      switch (event.key) {
        case "ArrowDown": {
          event.preventDefault();
          const next = visibleEntries[currentIdx + 1];
          if (next) selectNode(next.node.id, true);
          break;
        }
        case "ArrowUp": {
          event.preventDefault();
          const prev = visibleEntries[currentIdx - 1];
          if (prev) selectNode(prev.node.id, true);
          break;
        }
        case "ArrowRight": {
          event.preventDefault();
          if (entry.hasChildren) {
            if (!expandedIds.has(entry.node.id)) {
              toggleExpand(entry.node.id);
            } else {
              const firstChild = entry.node.children?.[0];
              if (firstChild) selectNode(firstChild.id, true);
            }
          }
          break;
        }
        case "ArrowLeft": {
          event.preventDefault();
          if (entry.hasChildren && expandedIds.has(entry.node.id)) {
            toggleExpand(entry.node.id);
          } else if (entry.parentId) {
            selectNode(entry.parentId, true);
          }
          break;
        }
        case "Home": {
          event.preventDefault();
          const first = visibleEntries[0];
          if (first) selectNode(first.node.id, true);
          break;
        }
        case "End": {
          event.preventDefault();
          const last = visibleEntries[visibleEntries.length - 1];
          if (last) selectNode(last.node.id, true);
          break;
        }
        case "Enter":
        case " ": {
          event.preventDefault();
          selectNode(entry.node.id, false);
          if (entry.hasChildren) {
            toggleExpand(entry.node.id);
          }
          break;
        }
        default:
          break;
      }
    },
    [expandedIds, selectNode, toggleExpand, visibleEntries],
  );

  return (
    <div
      ref={ref}
      id={treeId}
      role="tree"
      aria-label={ariaLabel ?? nativeAriaLabel ?? "Hierarchy explorer"}
      className={cn("thesa-tree-view", className)}
      data-state={currentSelectedId ? "selected" : "idle"}
      data-selected-id={currentSelectedId}
      {...rest}
    >
      {effect ? (
        <span className="thesa-tree-view__effect" aria-hidden="true">
          {effect}
        </span>
      ) : null}

      <div className="thesa-tree-view__surface">
        <div ref={bodyRef} className="thesa-tree-view__body">
          <span ref={pillRef} className="thesa-tree-view__active-pill" aria-hidden="true" />

          {nodes.map((node) => (
            <TreeBranch
              key={node.id}
              node={node}
              depth={0}
              selectedId={currentSelectedId}
              tabbableId={tabbableId}
              expandedIds={expandedIds}
              onSelectNode={(targetId) => selectNode(targetId, false)}
              onToggleExpand={toggleExpand}
              onRowKeyDown={handleRowKeyDown}
              registerRow={registerRow}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

export default TreeView;
