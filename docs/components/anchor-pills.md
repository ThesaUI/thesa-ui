# Anchor Pills

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/anchor-pills-dark.png">
  <img alt="Anchor Pills" src="../../assets/anchor-pills-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Anchor Pills

Scrollable category and filter pill bar with staggered entrance, gliding shimmer active pill, and multi-select createDrawable checkmark with 4-star bursts.

### Install

```bash
npx shadcn@latest add @thesa/anchor-pills
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { AnchorPills } from "@/components/ui/anchor-pills/component";

export function Example() {
  return (
    <AnchorPills
      defaultValue="all"
      items={[
        { id: "all", label: "All", count: 42 },
        { id: "navigation", label: "Navigation", count: 9 }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; count?: number; disabled?: boolean }>` | — | Filter or category pill items with optional count badges. |
| `value` | `string \| string[]` | — | Controlled active item ID (single) or array of active IDs (multiple). |
| `defaultValue` | `string \| string[]` | — | Initial uncontrolled selection value. |
| `multiple` | `boolean` | `false` | Enables multi-select toggle chips with spring pop, createDrawable checkmark, 4-star sparkle burst, and shimmer sweep. |
| `onValueChange` | `(val: string \| string[]) => void` | — | Callback fired when selection changes. |
| `ariaLabel` | `string` | — | Accessible label for the pill bar. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the pill rail. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--anchor-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed single-select rail background. |
| `--anchor-active-bg` | `var(--foreground)` | Active gliding pill and toggled chip fill. |
| `--anchor-active-fg` | `var(--background)` | Foreground text color on active pills. |
| `--anchor-radius` | `var(--thesa-btn-radius)` | Capsule border radius for rail and pills. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-mode` | single \| multiple | Selection mode of the pill rail. |
| `data-state` | selected \| idle | Whether at least one item is selected. |
| `data-fade-left` | true \| false | Indicates scrollable overflow on the left edge. |
| `data-fade-right` | true \| false | Indicates scrollable overflow on the right edge. |

- Dynamically applies soft edge mask fades only when the pill rail overflows horizontally.
- Supports ArrowLeft, ArrowRight, Home, and End keyboard navigation across enabled items.

### Motion

- **Mount entrance** — 340ms + stagger(32); out(3). Reduced motion: renders immediately at full opacity.
- **Single-select active pill change** — spring(stiffness: 450, damping: 28) + 520ms arrival diagonal shimmer; spring + out(2). Reduced motion: instant integer placement without sheen.
- **Multi-select pill toggle** — spring(stiffness: 520, damping: 21) + createDrawable checkmark + 4-star burst + 480ms diagonal shimmer; spring + out(3). Reduced motion: static active fill and checkmark with no scale, sparkles, or shimmer.

### Fallback

Places the active single-select pill or toggles multi-select chips immediately without spring glides, shimmer sweeps, checkmark draws, or starlight bursts when reduced motion is active.
