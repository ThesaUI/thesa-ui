# Data List

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/data-list-dark.png">
  <img alt="Data List" src="../../assets/data-list-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Data List

Sculpted sortable, selectable compact data table with rounded capsule rows, gliding tonal hover highlight, spring-rotated sort chevrons, and stagger reflow.

### Install

```bash
npx shadcn@latest add @thesa/data-list
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { DataList } from "@/components/ui/data-list/component";

export function Example() {
  return (
    <DataList
      selectable
      columns={[
        { key: "service", label: "Service", sortable: true },
        { key: "region", label: "Region", sortable: true },
        { key: "latency", label: "p95", align: "right", sortable: true }
      ]}
      rows={[
        { id: "edge", cells: { service: "Edge Router", region: "us-east-1", latency: "14 ms" } },
        { id: "auth", cells: { service: "Auth Gateway", region: "eu-west-1", latency: "22 ms" } }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `columns` | `ReadonlyArray<{ key: string; label: string; align?: "left" \| "right"; sortable?: boolean }>` | — | Column definitions specifying keys, header labels, alignment, and sort behavior. |
| `rows` | `ReadonlyArray<{ id: string; cells: Record<string, string \| number> }>` | — | Row records displayed as rounded capsules without harsh horizontal divider lines. |
| `selectable` | `boolean?` | `false` | Enables sculpted row checkboxes, select-all header toggle, and row click selection. |
| `selectedIds` | `string[]?` | — | Controlled array of selected row IDs. |
| `onSelectionChange` | `(ids: string[]) => void?` | — | Callback fired with the updated selected row ID array whenever selection changes. |
| `emptyText` | `string?` | `"No records available."` | Fallback message shown inside a recessed capsule when rows is empty. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the table with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--data-list-bg` | `var(--card)` | Outer table container background. |
| `--data-list-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed column header bar and empty state well fill. |
| `--data-list-hover-pill` | `var(--surface-ghost)` | Gliding tonal row highlight pill fill. |
| `--data-list-selected-bg` | `var(--surface-ghost-hover)` | Elevated selected row capsule background. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-selectable` | true \| false | Indicates checkbox selection mode. |
| `data-sorted-key` | string | Currently sorted column key. |
| `data-sorted-dir` | asc \| desc \| empty | Active sort direction. |
| `data-selected-count` | number | Count of currently selected rows. |

- Uses rounded row capsules separated by spacing rather than harsh 1px horizontal divider lines.
- Supports both controlled selectedIds + onSelectionChange and uncontrolled internal selection state.

### Motion

- **pointer hover or focus across rows** — spring(480, 32); spring. Reduced motion: snaps row highlight pill immediately to the hovered row.
- **sortable column header click** — 280ms + 24ms stagger; spring(460, 24) / out(3). Reduced motion: reorders rows and updates chevron angle instantaneously.
- **row selection toggle** — 220ms / spring(520, 20); spring + createDrawable. Reduced motion: toggles checkmark and elevated selected row surface immediately.

### Fallback

Renders sorted rows, selection state, and hover highlights instantaneously without row reflow or spring bounce under reduced motion.
