# Dual Slider

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/dual-slider-dark.png">
  <img alt="Dual Slider" src="../../assets/dual-slider-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Dual Slider

Two-thumb range slider with GPU-clipped shimmer or prism flow between handles, glowing spring thumbs, velocity-tilted tooltip pills, and full keyboard support.

### Install

```bash
npx shadcn@latest add @thesa/dual-slider
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { DualSlider } from "@/components/ui/dual-slider/component";

export function Example() {
  return <DualSlider label="Frequency Band" defaultValue={[240, 680]} min={100} max={1000} step={20} minGap={80} unit="Hz" variant="prism" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `[number, number]` | — | Controlled [min, max] range tuple. |
| `defaultValue` | `[number, number]` | `[20, 80]` | Initial uncontrolled range tuple and native form reset target. |
| `onValueChange` | `(range: [number, number]) => void` | — | Callback fired with the updated [min, max] tuple. |
| `min` | `number` | `0` | Lower numeric bound of the track. |
| `max` | `number` | `100` | Upper numeric bound of the track. |
| `step` | `number` | `1` | Stepping precision for pointer and keyboard adjustments. |
| `minGap` | `number` | `0` | Minimum enforced numeric distance between the two thumbs. |
| `label` | `string` | — | Visible label paired with a live range pill readout. |
| `unit` | `string` | — | Optional unit suffix appended to readouts and floating tooltips. |
| `variant` | `"shimmer" \| "prism" \| "solid"` | `"shimmer"` | Visual treatment of the active clipped track segment. |
| `disabled` | `boolean` | `false` | Disables pointer and keyboard interaction. |
| `name` | `string` | — | Field name submitted via two hidden native inputs. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the slider stage. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ds-well` | `color-mix(5.5% foreground in background)` | Recessed track groove surface. |
| `--ds-fill` | `var(--foreground)` | Active range fill between min and max thumbs. |
| `--ds-glow` | `color-mix(46% foreground in transparent)` | Concentric thumb glow aura. |
| `--ds-ring` | `color-mix(72% foreground in transparent)` | Expanding pulse ring on focus or grab. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | shimmer \| prism \| solid | Active track visual variant. |
| `data-state` | idle \| hovered \| focused \| dragging \| disabled | Current interaction state. |
| `data-dragging` | low \| high \| none | Identifies which thumb is being scrubbed. |

- Both thumbs expose role="slider" with independent keyboard Arrow, PageUp/PageDown, Home, and End navigation respecting minGap.
- Submits both lower and upper values via hidden inputs sharing name for FormData.getAll(name).

### Motion

- **Track range change (step, keyboard, or controlled update)** — spring(stiffness: 285, damping: 26); spring. Reduced motion: instant position jump with zero interpolation.
- **Continuous shimmer or prism flow between thumbs** — 1850ms–3200ms loop; inOut(2) / linear. Reduced motion: static fill with continuous loops disabled.
- **Thumb hover, drag, focus, and tooltip inertia tilt** — spring(stiffness: 520, damping: 22) / 380ms tilt settle; spring + out(3). Reduced motion: static expanded thumb and tooltips without inertia tilt.

### Fallback

Updates both thumbs, clipped range fill, and tooltips immediately while pausing shimmer/prism loops when reduced motion is active.
