# Range Slider

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/range-slider-dark.png">
  <img alt="Range Slider" src="../../assets/range-slider-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Range Slider

Luminous range slider with flowing prism/shimmer track, spring-glow thumb ring, velocity-tilted floating value pill, and native form support.

### Install

```bash
npx shadcn@latest add @thesa/range-slider
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { RangeSlider } from "@/components/ui/range-slider/component";

export function Example() {
  return (
    <RangeSlider
      label="Sampling rate"
      variant="prism"
      min={0}
      max={100}
      step={5}
      defaultValue={65}
      unit="%"
      showTicks
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode?` | — | Visible label paired with the native range input. |
| `hint` | `ReactNode?` | — | Helper text linked via aria-describedby. |
| `error` | `ReactNode?` | — | Validation error text; turns active fill destructive. |
| `min` | `number?` | `0` | Minimum numeric value. |
| `max` | `number?` | `100` | Maximum numeric value. |
| `step` | `number?` | `1` | Native stepping increment. |
| `value` | `number?` | — | Controlled numeric value. |
| `defaultValue` | `number?` | — | Initial value when uncontrolled. |
| `onValueChange` | `((value: number) => void)?` | — | Called with the clamped numeric value on change or form reset. |
| `showTicks` | `boolean?` | `true` | Renders minimal circular tick dots tucked below the sculpted track. |
| `tickCount` | `number?` | — | Optional explicit count of tick dots. |
| `formatValue` | `((value: number) => string)?` | — | Custom value formatter for the header readout and floating pill. |
| `unit` | `string?` | `""` | Unit suffix appended to formatted values. |
| `showCaliper` | `"auto" \| "always" \| "never"?` | `"auto"` | Controls when the floating sculpted value pill is revealed. |
| `variant` | `"shimmer" \| "prism" \| "solid"?` | `"shimmer"` | Filled track finish: luminous shimmer sweep, drifting prism spectrum, or crisp solid fill. |
| `effect` | `ReactNode?` | — | Optional decorative background layer inside the slider stage. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--rs-well` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Recessed 12px pill track surface. |
| `--rs-fill` | `var(--foreground)` | Active pill fill surface or gradient. |
| `--rs-glow` | `color-mix(in srgb, var(--foreground) 48%, transparent)` | Luminous concentric thumb halo and floating pill aura. |
| `--rs-tick` | `var(--shell-border-strong)` | Inactive circular tick dot color. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | shimmer \| prism \| solid | Active luminous track variant. |
| `data-state` | idle \| hovered \| focused \| dragging \| invalid | Active interaction state. |
| `data-dragging` | true \| false | Active pointer scrub state. |
| `data-focused` | true \| false | Native focus state. |
| `data-caliper` | open \| closed | Visibility of the floating sculpted value pill. |
| `data-disabled` | true \| false | Disabled or inside disabled fieldset. |

- Backed by a native input[type=range] for full keyboard arrows, Home/End, PageUp/PageDown, and HTML form participation.
- Uses an inverse-translate GPU clip pair so prism gradients and shimmer beams stay crisp at any progress ratio.

### Motion

- **pointer hover, drag, or keyboard focus** — 240ms; spring(stiffness: 520, damping: 22). Reduced motion: instant thumb size and static pill visibility.
- **scrubbing or stepped value change** — 400ms; spring(stiffness: 280, damping: 26) + spring(stiffness: 360, damping: 18). Reduced motion: instant inverse-clip translate3d update without spring or tilt.
- **visible non-solid filled track** — 1850-3200ms loop; inOut(2) / linear. Reduced motion: disabled; renders clean static track finish.

### Fallback

Track fill, thumb, and value pill update instantaneously without luminous shimmer loops, concentric glow rings, spring scaling, or velocity tilt.
