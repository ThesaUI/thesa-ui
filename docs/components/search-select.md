# Search Select

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/search-select-dark.png">
  <img alt="Search Select" src="../../assets/search-select-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Search Select

Searchable combobox with a rotating chevron trigger, detached filterable popover, integer gliding highlight pill, and animated checkmark draw.

### Install

```bash
npx shadcn@latest add @thesa/search-select
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SearchSelect } from "@/components/ui/search-select/component";

export function Example() {
  return (
    <SearchSelect
      label="Inference model"
      defaultValue="gemini-pro"
      options={[
        { value: "gemini-pro", label: "Gemini 2.5 Pro", meta: "1M ctx", group: "Reasoning" },
        { value: "gemini-flash", label: "Gemini 2.5 Flash", meta: "Fast", group: "Speed" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `options` | `ReadonlyArray<{ value: string; label: string; meta?: string; group?: string; disabled?: boolean }>` | — | Filterable option items with optional metadata and group headers. |
| `value` | `string?` | — | Controlled selected option value. |
| `defaultValue` | `string?` | — | Initial uncontrolled selected value. |
| `onValueChange` | `((value: string) => void)?` | — | Called when a new option is chosen or the form resets. |
| `placeholder` | `string?` | `"Select an option"` | Trigger placeholder when no option is selected. |
| `searchPlaceholder` | `string?` | `"Filter options..."` | Placeholder text inside the popover filter input. |
| `emptyText` | `string?` | `"No matching options"` | Empty state copy when no options match the filter. |
| `label` | `string?` | — | Visible combobox label. |
| `open` | `boolean?` | — | Controlled popover open state. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called when the popover opens or closes. |
| `inlinePreview` | `boolean?` | `false` | Renders the popover inline without stealing browser focus. |
| `name` | `string?` | — | Hidden input name for native form submission. |
| `disabled` | `boolean?` | `false` | Disables the combobox trigger. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the trigger. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ss-panel` | `var(--card)` | Detached popover background surface. |
| `--ss-highlight` | `color-mix(in srgb, var(--foreground) 9.5%, transparent)` | Gliding option highlight capsule fill. |
| `--ss-panel-radius` | `var(--radius-5)` | Corner radius of the popover panel. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed \| disabled | Current combobox state. |
| `data-open` | true \| false | Whether the filterable popover is expanded. |

- Uses integer-aligned offsetTop positioning and container-only scrollTop clamping with zero scrollIntoView calls.

### Motion

- **popover open or close** — 180ms; out(3). Reduced motion: instant popover visibility toggle.
- **pointer hover or keyboard arrow navigation** — spring settle; spring(stiffness: 520, damping: 32, mass: 0.78). Reduced motion: highlight snaps directly to active row.
- **selecting an option** — 240ms; out(3). Reduced motion: static checkmark path.

### Fallback

Popover reveal, highlight selection, and checkmark render immediately without spring glide or stroke draw.
