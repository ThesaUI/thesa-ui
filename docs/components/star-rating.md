# Star Rating

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/star-rating-dark.png">
  <img alt="Star Rating" src="../../assets/star-rating-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Star Rating

Precision interactive star rating radiogroup with cascading hover wave lift, spring lock-in pop, four-star sparkle burst, and rolling value pill.

### Install

```bash
npx shadcn@latest add @thesa/star-rating
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { StarRating } from "@/components/ui/star-rating/component";

export function Example() {
  return <StarRating label="Audio Clarity" defaultValue={4} max={5} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | — | Controlled integer rating value from 0 to max. |
| `defaultValue` | `number` | `0` | Initial uncontrolled rating and native form reset target. |
| `onValueChange` | `(value: number) => void` | — | Callback fired when a rating is selected. |
| `max` | `number` | `5` | Total number of stars between 1 and 10. |
| `label` | `string` | — | Visible label associated with the rating radiogroup. |
| `showValue` | `boolean` | `true` | Displays an animated monospace value pill beside the stars. |
| `readOnly` | `boolean` | `false` | Renders the rating in non-editable presentation mode. |
| `disabled` | `boolean` | `false` | Disables pointer and keyboard interaction. |
| `name` | `string` | — | Field name submitted via the hidden native input. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the rating control. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sr-gold-fill` | `hsl(42 94% 58%)` | Active star fill color. |
| `--sr-gold-stroke` | `hsl(46 98% 72%)` | Active star outline highlight. |
| `--sr-gold-glow` | `hsl(40 94% 56% / 0.36)` | Warm ambient glow behind active stars. |
| `--sr-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed pill tray surface. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| readonly \| disabled | Interactive state of the control. |
| `data-value` | 0..max | Current numeric rating. |
| `data-max` | 1..10 | Maximum star count. |

- Implements role="radiogroup" and role="radio" with ArrowLeft, ArrowRight, ArrowUp, ArrowDown, Home, and End navigation.
- Participates in native form submission and form reset via a hidden input.

### Motion

- **Pointer hover across stars** — spring(stiffness: 500, damping: 22) + 28ms stagger; spring. Reduced motion: instant golden preview fill without vertical lift.
- **Rating lock-in click or keyboard change** — spring(stiffness: 520, damping: 18) pop / 460ms sparkle burst; spring + out(3). Reduced motion: instant star fill with no scale bounce or sparkles.
- **Value pill update** — spring(stiffness: 500, damping: 28) / 160ms ghost exit; spring + out(3). Reduced motion: instant numeric readout update.

### Fallback

Updates filled stars and numeric pill immediately without hover wave lift, lock-in spring pop, sparkle burst, or odometer roll when reduced motion is active.
