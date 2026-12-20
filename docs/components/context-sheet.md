# Context Sheet

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/context-sheet-dark.png">
  <img alt="Context Sheet" src="../../assets/context-sheet-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Context Sheet

Right-click and Shift+F10 context menu with clamped cursor placement, origin-aware spring pop-in, gliding rounded highlight pill, and spaced action groups.

### Install

```bash
npx shadcn@latest add @thesa/context-sheet
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ContextSheet } from "@/components/ui/context-sheet/component";

export function Example() {
  return (
    <ContextSheet
      items={[
        { id: "copy", label: "Copy link", shortcut: "⌘C", group: "edit" },
        { id: "archive", label: "Archive file", shortcut: "⌘⌫", group: "danger", destructive: true },
      ]}
    >
      <p>Right-click anywhere on this canvas or press Shift+F10.</p>
    </ContextSheet>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<ContextSheetItem>` | — | Action entries rendered inside the context menu with optional shortcut, group, disabled, and destructive flags. |
| `children` | `ReactNode` | — | Interactive surface content responding to right-click and Shift+F10. |
| `previewOpen` | `boolean?` | — | Controlled focus-free open state for inline previews and automated showcases. |
| `activeIndex` | `number?` | — | Optional controlled highlighted row index. |
| `onOpenChange` | `(open: boolean) => void?` | — | Callback invoked when the context menu opens or closes. |
| `triggerLabel` | `string?` | `"Open context menu"` | Accessible label for the keyboard and touch fallback menu trigger. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the context menu rows. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cs-surface` | `var(--card)` | Floating context menu surface fill. |
| `--cs-capsule` | `color-mix(in srgb, var(--foreground) 9%, transparent)` | Gliding active row highlight pill fill. |
| `--cs-capsule-danger` | `color-mix(in srgb, var(--destructive) 16%, transparent)` | Destructive row rose highlight tint. |
| `--cs-min-width` | `216px` | Minimum width of the sculpted menu sheet. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Current overlay visibility state. |
| `data-open` | true \| false | Boolean open flag. |
| `data-destructive` | true \| false | Marks destructive rows and the gliding rose highlight pill. |

- Groups are visually separated with 8px spacing rather than horizontal divider lines.
- Includes a built-in accessible fallback button and Shift+F10 shortcut for non-mouse users.

### Motion

- **right-click, Shift+F10, or fallback menu button** — spring(520, 28) origin-aware scale(0.92 -> 1) + fade; spring. Reduced motion: instant visibility at exact clamped coordinates.
- **pointer hover or ArrowUp/ArrowDown navigation** — spring(520, 32) integer translateY capsule glide + 2px label nudge; spring. Reduced motion: instant pill jump to the active row.

### Fallback

With reduced motion enabled, the context sheet opens and switches highlighted rows instantaneously without spring scaling or capsule glide.
