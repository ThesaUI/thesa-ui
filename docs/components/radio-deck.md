# Radio Deck

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/radio-deck-dark.png">
  <img alt="Radio Deck" src="../../assets/radio-deck-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Radio Deck

Sculpted radio tray with a shared-layout sliding luminous indicator, elevated card lift on selection, and spring-popping inner dial dot.

### Install

```bash
npx shadcn@latest add @thesa/radio-deck
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { RadioDeck } from "@/components/ui/radio-deck/component";

const PLANS = [
  { value: "edge", label: "Edge Worker", meta: "0.8ms", description: "Stateless global routing." },
  { value: "node", label: "Regional Node", meta: "4.2ms", description: "Dedicated memory pool." }
];

export function Example() {
  return <RadioDeck legend="Runtime target" options={PLANS} defaultValue="edge" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `options` | `ReadonlyArray<RadioDeckOption>` | — | Array of selectable radio options with value, label, description, meta, and disabled. |
| `legend` | `ReactNode?` | — | Accessible fieldset legend displayed above the deck. |
| `layout` | `"list" \| "cards"?` | `"list"` | Deck presentation layout; sets data-layout. |
| `orientation` | `"vertical" \| "horizontal"?` | `"vertical"` | Option axis orientation; sets data-orientation. |
| `value` | `string?` | — | Controlled selected option value. |
| `defaultValue` | `string?` | — | Initial selected option value when uncontrolled. |
| `onValueChange` | `((value: string) => void)?` | — | Called when selection changes or form resets. |
| `error` | `ReactNode?` | — | Validation error text rendered below the deck. |
| `effect` | `ReactNode?` | — | Optional background decorative layer inside the recessed tray. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--rd-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed tray well surface. |
| `--rd-capsule` | `var(--card)` | Elevated floating selection capsule surface. |
| `--rd-rim-glow` | `color-mix(in srgb, var(--foreground) 14%, transparent)` | Crisp luminous rim outline on the sliding indicator. |
| `--rd-aura-glow` | `color-mix(in srgb, var(--foreground) 22%, transparent)` | Soft luminous aura around the active indicator and dial. |
| `--rd-radius` | `var(--radius-5)` | Outer recessed tray corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-layout` | list \| cards | Active layout variant. |
| `data-orientation` | vertical \| horizontal | Option arrangement axis. |
| `data-state` | idle \| selected \| invalid | Deck selection and validation state. |
| `data-value` | string | Currently checked radio value. |
| `data-disabled` | true \| false | Disabled fieldset state. |

- Uses ResizeObserver across the tray and items to keep the sliding luminous indicator aligned across responsive changes.

### Motion

- **checked radio option change** — spring settle; spring(stiffness: 420, damping: 28, mass: 0.84). Reduced motion: instant transform placement with elevated shadow and no glide.
- **selected card elevation lift** — spring settle; spring(stiffness: 480, damping: 24, mass: 0.78). Reduced motion: no translateY lift; static elevated shadow and rim glow.
- **radio dial selection** — 300ms; spring(stiffness: 560, damping: 18, mass: 0.78). Reduced motion: instant scale swap.

### Fallback

Elevated luminous indicator and active radio dot snap immediately to the selected option with no glide or lift.
