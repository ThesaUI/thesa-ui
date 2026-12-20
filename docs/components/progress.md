# Meter Bar

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/progress-dark.png">
  <img alt="Meter Bar" src="../../assets/progress-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Sculpted capsule gauge with solid, shimmer, prism gradient, and starlight particle-stream variants plus milestone arrival bursts.

### Install

```bash
npx shadcn@latest add @thesa/meter-bar
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { MeterBar } from "@/components/ui/meter-bar/component";

export function Example() {
  return <MeterBar label="Neural Sync" value={76} variant="starlight" tone="success" size="lg" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | — | Current numeric measurement clamped between min and max. |
| `min` | `number?` | `0` | Lower bound of the measurement scale. |
| `max` | `number?` | `100` | Upper bound of the measurement scale. |
| `label` | `string?` | — | Accessible metric label displayed above the capsule track. |
| `unit` | `string?` | `"%"` | Unit suffix appended to the monospace tabular readout pill. |
| `showTicks` | `boolean?` | `true` | Displays calibration dots and scale labels beneath the track. |
| `tone` | `"neutral" \| "success" \| "warning" \| "destructive"?` | `"neutral"` | Semantic gauge color polarity; sets data-tone. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | Capsule track height preset; sets data-size. |
| `variant` | `"solid" \| "shimmer" \| "prism" \| "starlight"?` | `"solid"` | Visual and kinetic fill treatment: solid, luminous shine sweep, flowing gradient prism, or looping starlight particle stream with milestone bursts. |
| `milestones` | `number[]?` | `[25, 50, 75, 100]` | Percentage checkpoints (0-100) that trigger a calibration dot pulse and tip spark burst when crossed. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the host with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--meter-bar-fill` | `var(--foreground)` | Active capsule fill color. |
| `--meter-bar-well` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Recessed capsule well and readout pill fill. |
| `--meter-bar-spark` | `hsl(0 0% 100%)` | Star particle and arrival spark color. |
| `--meter-bar-shine` | `hsl(0 0% 100% / 0.58)` | Specular sweep beam intensity. |
| `--meter-bar-height` | `14px` | Outer capsule track thickness. |
| `--meter-bar-radius` | `var(--thesa-btn-radius)` | Full pill capsule corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | solid \| shimmer \| prism \| starlight | Active kinetic fill variant. |
| `data-tone` | neutral \| success \| warning \| destructive | Semantic gauge color mode. |
| `data-size` | sm \| md \| lg | Capsule vertical thickness. |
| `data-state` | empty \| nominal \| threshold \| full | Computed reading band. |
| `data-ticks` | true \| false | Whether calibration dots and scale labels are visible. |

- Uses an inverse-translate clip pair so pill right-tips, star glyphs, and angled shine beams remain 1:1 unstretched at every fill percentage.
- Continuous shimmer, prism gradient flow, and starlight streams automatically pause via IntersectionObserver and document.hidden.

### Motion

- **value prop changes** — spring(230, 24); spring. Reduced motion: instant position update with zero interpolation.
- **crossing a milestone or arriving at target value (non-solid variants)** — 300ms-440ms; out(3). Reduced motion: skipped cleanly with immediate static dot state.
- **continuous fill loop (shimmer, prism, starlight)** — 860ms-4600ms loop; linear / out(2). Reduced motion: paused in calm static luminous state with focal right dot.
- **pointer hover on track** — spring(460, 24); spring. Reduced motion: static track and readout pill.

### Fallback

Updates capsule fill position immediately and pauses looping shimmer, gradient drift, star streams, and burst flares when reduced motion is preferred.

## 3D effect

A Three.js layer for Progress: an energy object orbiting the track, winding tighter near completion and locking into a closed outline at 100%.

### Install

```bash
npx shadcn@latest add @thesa/progress-orbiting-field
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Progress } from "@/components/ui/progress/component";
import { OrbitingProgressField } from "@/components/ui/progress-orbiting-field/component";

export function Example() {
  return <Progress label="Rendering" shape="circular" value={65} effect={<OrbitingProgressField />} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-shape, data-ratio and --progress-accent. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--orbit-bleed` | `32px` | How far the effect extends past the track. Set on .thesa-orbit-field. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | On the effect root. |
| `data-state` | indeterminate \| loading \| complete \| error \| canceled | Mirrored from the track. |
| `data-shape` | linear \| circular | Mirrored from the track. |
| `data-gl-effect` | — | Marks the effect root. |

- Install progress too: this item does not depend on it. Pass the effect through the progress effect prop.
- The color is the track's --progress-accent: recolor it on .thesa-progress__track.
- Leave about 32px free around the track for the orbit and do not clip it.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state indeterminate or loading** — satellites orbit every 1.8 x --motion-reveal; an unknown task loops every 4 x --motion-reveal; value travel settles with a 0.4 x --motion-reveal time constant; linear orbit; exponential ease-out travel. Reduced motion: no canvas; static dashed outline.
- **host data-state complete** — lock into the outline, then one swell over 1.6 x --motion-reveal; exponential ease-out; sine swell. Reduced motion: static solid outline.
- **host data-state error or canceled** — immediate; one frame; none. Reduced motion: static dotted outline.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS outline replaces the canvas: dashed while running, solid when complete, dotted on error or cancel. The host progress stays fully readable.

## Standard

Linear and circular progress with determinate, indeterminate, complete, error and canceled states, plus a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/progress
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Progress } from "@/components/ui/progress/component";

export function Example() {
  return (
    <>
      <Progress label="Uploading" value={40} />
      <Progress label="Syncing" shape="circular" value={null} />
    </>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — | Visible and accessible name of the task. |
| `value` | `number \| null?` | — | Real progress from 0 to max. Omitted or null means indeterminate: no aria-valuenow and no data-ratio. |
| `max` | `number?` | `100` | Value that means done. |
| `shape` | `"linear" \| "circular"?` | `"linear"` | Track form; sets data-shape. |
| `status` | `"active" \| "error" \| "canceled"?` | `"active"` | Stops the task without completing it. |
| `showValue` | `boolean?` | `true` | Shows the percentage or state text. |
| `effect` | `ReactNode?` | — | Layer behind the track (aria-hidden, no pointer events). Public DOM contract an effect can read from the track (role=progressbar): data-state (indeterminate\|loading\|complete\|error\|canceled), data-shape (linear\|circular), data-ratio (0..1, absent when unknown) and the CSS variable --progress-accent. |
| `className` | `string?` | — | Merged onto the root. The ref and other div attributes are forwarded to the root too. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--progress-accent` | `var(--foreground); var(--destructive-text) on error; var(--muted-foreground) when canceled` | Fill, marker and glyph color. Declared on .thesa-progress__track, so set it there, not on the root. |
| `--progress-bed` | `color-mix(in srgb, var(--foreground) 14%, var(--background))` | Unfilled track color. Declared on .thesa-progress__track. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-shape` | linear \| circular | On the root and the track. |
| `data-state` | indeterminate \| loading \| complete \| error \| canceled | On the track (role=progressbar). |
| `data-ratio` | 0..1 | On the track; absent when the value is unknown. |

- --progress and --sweep are written by the component; do not set them.
- Linear progress fills its container width. Circular is a 128px track with the label below.
- The marker is 20px on a 12px track, so leave a little space at the ends.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **value change while active** — --motion-reveal travel of the marker and fill; var(--ease-out). Reduced motion: the new value is shown instantly.
- **state becomes complete** — one --motion-reveal pulse after the marker arrives; var(--ease-out). Reduced motion: no pulse; full track and check.
- **indeterminate state** — loop of three --motion-reveal; var(--ease-linear). Reduced motion: static dashed track.

### Fallback

Reduced motion runs no Anime.js: the value changes instantly, completion shows a full track and check without a pulse, and indeterminate progress is a static dashed track.
