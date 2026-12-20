# Bar Meter

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/bar-meter-dark.png">
  <img alt="Bar Meter" src="../../assets/bar-meter-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Bar Meter

Multi-series bar chart with starlight, prism, shimmer, and solid variants, inverse-clip GPU tracks, glowing leading comet dots, and spring stagger.

### Install

```bash
npx shadcn@latest add @thesa/bar-meter
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { BarMeter } from "@/components/ui/bar-meter/component";

export function Example() {
  return (
    <BarMeter
      variant="starlight"
      unit="%"
      items={[
        { id: "edge", label: "Edge Cache", value: 92, max: 100, tone: "success" },
        { id: "compute", label: "Compute Pool", value: 74, max: 100, tone: "neutral" },
        { id: "queue", label: "Worker Queue", value: 48, max: 100, tone: "warning" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; value: number; max?: number; tone?: "neutral" \| "success" \| "warning" \| "destructive" }>` | — | Series entries rendered as recessed pill tracks with tabular readout pills. |
| `orientation` | `"horizontal" \| "vertical"?` | `"horizontal"` | Controls horizontal row bars or vertical column bars; sets data-orientation. |
| `variant` | `"starlight" \| "prism" \| "shimmer" \| "solid"?` | `"shimmer"` | Visual treatment for fills: starlight dust stream, flowing prism spectrum, luminous shimmer sweep, or crisp solid; sets data-variant. |
| `unit` | `string?` | `""` | Optional unit suffix appended to each series readout pill. |
| `activeId` | `string?` | — | Identifier of the currently selected series item. |
| `onSelect` | `(id: string) => void?` | — | Selection callback promoting each series entry to an interactive button. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the chart with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--bar-meter-bg` | `var(--card)` | Outer container card fill. |
| `--bar-meter-well` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Recessed pill track and readout well surface. |
| `--bar-meter-row-hover` | `var(--surface-ghost)` | Hovered series capsule fill. |
| `--bar-meter-row-selected` | `var(--surface-ghost-hover)` | Selected series capsule fill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-orientation` | horizontal \| vertical | Layout direction of bar tracks. |
| `data-variant` | starlight \| prism \| shimmer \| solid | Active luminous fill variant. |
| `data-interactive` | true \| false | Indicates clickable button rows when onSelect is provided. |
| `data-selected` | true \| false | Marks the active selected series item. |

- Uses inverse-translate3d clipping instead of scaleX/scaleY so rounded pill caps, prism gradients, and starlight dust stay crisp 1:1 at every ratio.
- Omitting item.max automatically normalizes all bars against the highest value in the series.

### Motion

- **mount, items update, or orientation change** — spring(300, 24) + 55ms stagger; spring. Reduced motion: places bars immediately at final inverse-clip offsets.
- **variant="starlight" | "prism" | "shimmer" while in view** — 2100ms–4200ms continuous loops; linear / inOutSine. Reduced motion: renders static tonal fills with no continuous loops.
- **pointer hover or activeId selection** — 540ms / spring(440, 26); out(2) / spring. Reduced motion: static tonal highlight with no lift or shimmer sweep.

### Fallback

Positions all bars at their exact ratios immediately with static fills and no particle, gradient, or shimmer loops under reduced motion.
