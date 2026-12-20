# Tree View

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/tree-view-dark.png">
  <img alt="Tree View" src="../../assets/tree-view-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Tree View

Hierarchical node explorer with grid-template-rows branch expansion, spring-rotating chevrons, staggered child reveals, and a gliding active-row capsule.

### Install

```bash
npx shadcn@latest add @thesa/tree-view
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { TreeView } from "@/components/ui/tree-view/component";

export function Example() {
  return (
    <TreeView
      defaultExpandedIds={["src"]}
      defaultSelectedId="tokens"
      nodes={[
        {
          id: "src",
          label: "src",
          children: [{ id: "tokens", label: "tokens.css", meta: "4 KB" }]
        }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `nodes` | `ReadonlyArray<TreeNode>` | — | Recursive hierarchy of tree nodes with optional metadata badges and nested children. |
| `selectedId` | `string` | — | Controlled selected node identifier. |
| `defaultSelectedId` | `string` | — | Initial uncontrolled selected node identifier. |
| `onSelect` | `(id: string) => void` | — | Callback fired when a node is selected. |
| `defaultExpandedIds` | `string[]` | `[]` | Node IDs expanded on initial render. |
| `ariaLabel` | `string` | — | Accessible label for the tree landmark. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the tree surface. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--tree-bg` | `var(--card)` | Outer sculpted explorer surface. |
| `--tree-pill-bg` | `color-mix(9.5% foreground in card)` | Gliding active row capsule background. |
| `--tree-radius` | `var(--radius-6)` | Outer container corner radius. |
| `--tree-row-radius` | `var(--radius-3)` | Active row capsule corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | selected \| idle | Selection state of the tree. |
| `data-selected-id` | string | Currently selected node ID. |
| `data-selected` | true \| false | Applied to the selected row. |
| `data-expanded` | true \| false | Applied to expandable branch nodes. |

- Uses pure typographic indentation and rounded row capsules with zero vertical guide wireframes.
- Supports full ARIA tree keyboard navigation: ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Home, End, Enter, and Space.

### Motion

- **Selected node change** — spring(stiffness: 430, damping: 29); spring. Reduced motion: instant integer placement.
- **Branch expand / collapse** — spring(stiffness: 460, damping: 24) + 210ms staggered reveal; spring + out(3). Reduced motion: instant expand without rotation or stagger.

### Fallback

Opens folders and snaps the active row capsule immediately without chevron spring rotation or staggered child entrance when reduced motion is active.
