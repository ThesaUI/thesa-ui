# Segment Bar

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/segment-bar-dark.png">
  <img alt="Segment Bar" src="../../assets/segment-bar-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Segment Bar

Tactile segmented switch with an elevated inverted sliding pill, soft top bevel glow, ResizeObserver spring glide, and click detent.

### Install

```bash
npx shadcn@latest add @thesa/segment-bar
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SegmentBar } from "@/components/ui/segment-bar/component";

export function Example() {
  return (
    <SegmentBar ariaLabel="Environment" items={[{ value: "live", label: "Live", count: 12 }, { value: "stage", label: "Staging", count: 4 }]} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ value: string; label: string; count?: number; disabled?: boolean }>` | — | Segment definitions with optional numeric count badges. |
| `value` | `string` | — | Controlled active segment value. |
| `defaultValue` | `string` | — | Initial uncontrolled active segment value. |
| `onValueChange` | `(value: string) => void` | — | Callback fired when the active segment changes. |
| `size` | `"sm" \| "md"` | `"md"` | Controls vertical density and label sizing. |
| `ariaLabel` | `string` | — | Accessible label for the radiogroup container. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the recessed track. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--segment-tray-bg` | `color-mix(5% foreground in background)` | Deep recessed tray surface color. |
| `--segment-pill-bg` | `var(--foreground)` | Elevated bright/inverted active sliding pill fill. |
| `--segment-pill-glow` | `color-mix(34% foreground in transparent)` | Soft luminous outer glow around the active pill. |
| `--segment-tray-radius` | `var(--radius-4)` | Outer recessed tray radius. |
| `--segment-pill-radius` | `var(--radius-3)` | Concentric inner floating pill radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-size` | sm \| md | Density scale of the control. |
| `data-value` | string | Currently active segment value. |
| `data-state` | selected \| idle | Selection state of the radiogroup. |
| `data-active` | true \| false | Marks the currently active segment button. |

- Uses ResizeObserver to resynchronize the shared-layout sliding pill transform on container resize or font changes.
- Supports roving tabindex with ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Home, and End.

### Motion

- **Active segment change** — spring(stiffness: 440, damping: 28); spring. Reduced motion: instant transform placement without glide.
- **Segment pointer press** — 70ms detent / spring rebound; outQuad + spring(stiffness: 540, damping: 24). Reduced motion: no scale compression.

### Fallback

Snaps the elevated inverted active pill immediately to the selected segment without spring glide or press detent when reduced motion is active.
