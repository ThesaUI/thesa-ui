# Spark Line

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/spark-line-dark.png">
  <img alt="Spark Line" src="../../assets/spark-line-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Spark Line

Minimalist interactive SVG mini-chart with createDrawable curve animation, translucent area fade, glowing comet scrubber, and floating tooltip pill.

### Install

```bash
npx shadcn@latest add @thesa/spark-line
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SparkLine } from "@/components/ui/spark-line/component";

export function Example() {
  return (
    <SparkLine
      label="Throughput"
      unit=" req/s"
      tone="success"
      data={[420, 485, 460, 540, 610, 595, 680]}
      labels={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `data` | `ReadonlyArray<number>` | — | Ordered numeric series plotted along the fixed-aspect cubic curve. |
| `labels` | `ReadonlyArray<string>?` | — | Optional per-point labels displayed in the floating tooltip and aria-valuetext. |
| `label` | `string?` | — | Optional chart title rendered above the sparkline with a live readout pill. |
| `unit` | `string?` | `""` | Optional unit suffix appended to readout and tooltip values. |
| `tone` | `"neutral" \| "success" \| "warning" \| "destructive"?` | `"neutral"` | Semantic stroke, area fade, and comet tint; sets data-tone. |
| `showArea` | `boolean?` | `true` | Toggles the translucent vertical gradient area fill beneath the curve. |
| `height` | `number?` | `72` | Fixed-aspect viewBox height in SVG units (clamped 44..180). |
| `activeIndex` | `number?` | — | Optional externally highlighted data point index when not hovering or focused. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the chart with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--spark-line-bg` | `var(--card)` | Outer chart card background. |
| `--spark-line-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed chart stage well fill. |
| `--spark-line-stroke` | `var(--foreground)` | Primary curve stroke and area tint. |
| `--spark-line-aura` | `color-mix(in srgb, var(--spark-line-stroke) 22%, transparent)` | Soft vertical scrubber spotlight glow. |
| `--spark-line-tooltip-bg` | `color-mix(in srgb, var(--card) 92%, var(--foreground))` | Floating value tooltip pill surface. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-tone` | neutral \| success \| warning \| destructive | Semantic palette hook. |
| `data-state` | idle \| scrubbing | Indicates active pointer or keyboard scrubbing. |

- Uses a fixed-aspect SVG viewBox without preserveAspectRatio='none' so stroke width and round caps remain distortion-free.
- Focus the chart stage and press ArrowLeft, ArrowRight, Home, or End to inspect individual data points via keyboard.

### Motion

- **mount or data series change** — 620ms; out(3). Reduced motion: displays the completed curve and area immediately.
- **pointer scrub or arrow-key navigation** — spring(480, 30); spring / out(3). Reduced motion: snaps focal dot and tooltip directly to the active data point.

### Fallback

Renders the complete sparkline curve immediately and snaps the focal point and tooltip cleanly without motion under reduced motion.
