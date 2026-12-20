# Ring Gauge

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/ring-gauge-dark.png">
  <img alt="Ring Gauge" src="../../assets/ring-gauge-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Ring Gauge

Circular radial gauge with spring arc interpolation, unclipped 4-point lens-flare starlight head, arrival spark burst, counting readout, and hover bloom.

### Install

```bash
npx shadcn@latest add @thesa/ring-gauge
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { RingGauge } from "@/components/ui/ring-gauge/component";

export function Example() {
  return (
    <RingGauge
      value={78}
      label="Compute"
      unit="%"
      tone="success"
      variant="starlight"
      size="md"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | — | Current gauge reading clamped between min and max. |
| `min` | `number?` | `0` | Lower bound of the gauge scale. |
| `max` | `number?` | `100` | Upper bound of the gauge scale. |
| `label` | `string?` | — | Concise metric label rendered inside the dial (or beneath on sm size). |
| `unit` | `string?` | `"%"` | Unit suffix appended to the center tabular readout. |
| `tone` | `"neutral" \| "success" \| "warning" \| "destructive"?` | `"neutral"` | Semantic arc and starlight gradient palette; sets data-tone. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | Dial diameter preset (96px, 132px, or 168px); sets data-size. |
| `variant` | `"solid" \| "starlight"?` | `"solid"` | Visual treatment switching between solid precision arc and luminous starlight gradient with unclipped 4-point lens-flare head and arrival burst; sets data-variant. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the gauge with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ring-gauge-size` | `132px` | Outer square diameter of the circular dial. |
| `--ring-gauge-bg` | `var(--card)` | Dial surface background fill. |
| `--ring-gauge-track` | `color-mix(in srgb, var(--foreground) 9%, var(--background))` | Recessed circular track groove stroke. |
| `--ring-gauge-stroke` | `var(--foreground)` | Active progress arc stroke color in solid variant. |
| `--ring-gauge-halo-core` | `hsl(208 86% 66%)` | Jewel aura tint behind the pure-white focal starlight head. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-tone` | neutral \| success \| warning \| destructive | Semantic stroke and gradient tone. |
| `data-size` | sm \| md \| lg | Preset diameter scale. |
| `data-variant` | solid \| starlight | Arc rendering style. |
| `data-state` | empty \| active \| complete | Current fill completion state. |

- Exposes semantic role='progressbar' with aria-valuenow, aria-valuemin, aria-valuemax, and aria-valuetext.
- The unclipped focal starlight head is positioned mathematically at (cx + r*cos(θ), cy + r*sin(θ)) on every spring frame.

### Motion

- **mount or value prop change** — spring(250, 24) + 480ms arrival spark burst; spring / out(3). Reduced motion: sets final arc offset, tip coordinates, and number immediately without burst.
- **variant="starlight" while in view** — 2800ms breathing & gentle rotation loop; inOutSine. Reduced motion: static crisp 4-point lens-flare cross.
- **pointer enter or leave** — spring(420, 24); spring. Reduced motion: no hover scale bloom.

### Fallback

Renders the circular progress arc, focal tip position, and tabular readout instantaneously without burst or breathing motion under reduced motion.
