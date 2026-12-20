# Split Button

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/split-button-dark.png">
  <img alt="Split Button" src="../../assets/split-button-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Split Button

Dual-zone sculpted pill housing a primary action with hover shimmer and a spring-chevron dropdown menu.

### Install

```bash
npx shadcn@latest add @thesa/split-button
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SplitButton } from "@/components/ui/split-button/component";

export function Example() {
  return (
    <SplitButton
      label="Deploy Release"
      onPrimaryClick={() => {}}
      items={[
        { id: "staging", label: "Deploy to Staging", shortcut: "⌘S" },
        { id: "rollback", label: "Rollback Build", destructive: true }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — | Label content rendered inside the primary action button. |
| `onPrimaryClick` | `() => void` | — | Callback invoked when the primary action side is activated. |
| `items` | `ReadonlyArray<SplitButtonItem>` | — | Secondary menu actions displayed in the detached dropdown surface. |
| `variant` | `"primary" \| "secondary"` | `"primary"` | Sculpted surface contrast preset for the split pill. |
| `size` | `"sm" \| "md"` | `"md"` | Touch-safe control height preset (32px or 36px). |
| `open` | `boolean` | — | Controlled open state for the attached dropdown menu. |
| `onOpenChange` | `(open: boolean) => void` | — | Callback invoked when the dropdown menu opens or closes. |
| `autoFocusMenu` | `boolean` | `true` | Automatically moves focus to the menu surface when opened. |
| `disabled` | `boolean` | `false` | Disables both the primary action and dropdown trigger. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the split pill controls. |
| `ref` | `Ref<HTMLDivElement>` | — | Forwarded reference to the root split button wrapper. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sb-shell-bg` | — | Sets the sb shell bg. |
| `--sb-shell-border` | — | Sets the sb shell border. |
| `--sb-primary-bg` | — | Sets the sb primary bg. |
| `--sb-primary-fg` | — | Sets the sb primary fg. |
| `--sb-menu-bg` | — | Sets the sb menu bg. |
| `--sb-capsule-bg` | — | Sets the sb capsule bg. |
| `--sb-height` | — | Sets the sb height. |
| `--sb-radius` | — | Sets the sb radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | — | Reflects the variant. |
| `data-size` | — | Reflects the size. |
| `data-open` | — | Reflects the open. |
| `data-state` | — | Reflects the state. |
| `data-disabled` | — | Reflects the disabled. |

- Separates primary and chevron triggers using a 2px recessed tonal well gap instead of a vertical hairline border.
- Pass autoFocusMenu={false} when driving open state programmatically in automated previews to avoid stealing focus.

### Motion

- **primary pointerenter** — 580ms diagonal shimmer sweep; out(2). Reduced motion: Skips shimmer sheen sweep.
- **primary or trigger pointerdown / pointerup** — 75ms press detent, spring release; spring(stiffness: 540, damping: 24, mass: 0.72). Reduced motion: Skips press scale detent.
- **open state change & menu item hover** — spring chevron 180deg, spring menu pop-in, spring capsule glide; spring(stiffness: 520, damping: 28, mass: 0.72). Reduced motion: Shows menu and highlight capsule statically without spring transitions.

### Fallback

Opens the floating menu and highlights active items immediately without spring pop-in or sheen sweep under reduced motion.
