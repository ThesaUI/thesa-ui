# Number Ticker

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/number-ticker-dark.png">
  <img alt="Number Ticker" src="../../assets/number-ticker-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Number Ticker

Multi-digit vertical odometer counter that rolls changed tabular digit columns independently with damped spring physics and subtle update pulse.

### Install

```bash
npx shadcn@latest add @thesa/number-ticker
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { NumberTicker } from "@/components/ui/number-ticker/component";

export function Example() {
  return <NumberTicker value={1248.4} prefix="$" decimals={2} tone="success" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | — | Numeric value formatted according to locale and decimals, driving independent digit reels. |
| `prefix` | `string` | — | Optional leading symbol such as a currency sign or plus prefix. |
| `suffix` | `string` | — | Optional trailing unit such as %, ms, or ops/s. |
| `decimals` | `number` | `0` | Fixed number of fractional digits to format and roll. |
| `locale` | `string` | `"en-US"` | BCP 47 locale identifier passed to Intl.NumberFormat. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Typographic scale preset for the odometer capsule. |
| `tone` | `"neutral" \| "success" \| "warning" \| "destructive"` | `"neutral"` | Semantic surface and ink tone. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the digit reels. |
| `ref` | `Ref<HTMLSpanElement>` | — | Forwarded reference to the root ticker element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--number-ticker-font-size` | `1.5rem` | Font size driving digit column slot height and reel proportions. |
| `--number-ticker-bg` | `var(--card)` | Background surface of the sculpted odometer container. |
| `--number-ticker-fg` | `var(--foreground)` | Ink color of active odometer digits. |
| `--number-ticker-affix` | `var(--muted-foreground)` | Ink color for prefix, suffix, and grouping separators. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-size` | sm \| md \| lg | Reflects the active typographic size scale. |
| `data-tone` | neutral \| success \| warning \| destructive | Semantic surface and ink tone preset. |
| `data-direction` | idle \| up \| down | Direction of the most recent numeric delta while rolling. |

- Digit columns are keyed from the least-significant place so magnitude transitions keep existing DOM reels intact.
- The host sets aria-label to the full formatted value while visual reels use aria-hidden="true" for clean screen-reader output.

### Motion

- **value change** — spring reel roll (24ms right-to-left place stagger) + 240ms container pulse; spring(stiffness: 330, damping: 24, mass: 0.82) / outCubic. Reduced motion: Snaps digit columns immediately to the new positions without scale pulse.

### Fallback

Snaps each digit reel directly to the updated formatted value with zero spring roll or container scale pulse under reduced motion.
