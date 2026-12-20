# Confirm Hold

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/confirm-hold-dark.png">
  <img alt="Confirm Hold" src="../../assets/confirm-hold-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Confirm Hold

Hold-to-confirm safety button with inverse-translate shimmer progress fill, spring rollback, checkmark morph, and 4-star burst.

### Install

```bash
npx shadcn@latest add @thesa/confirm-hold
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ConfirmHold } from "@/components/ui/confirm-hold/component";

export function Example() {
  return (
    <ConfirmHold
      label="Hold to Purge Cache"
      holdingLabel="Purging..."
      confirmedLabel="Cache Purged"
      onConfirm={() => {}}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — | Idle prompt text explaining the protected action. |
| `holdingLabel` | `string` | `"Keep holding..."` | Status label shown while the pointer or keyboard hold is active. |
| `confirmedLabel` | `string` | `"Confirmed"` | Completion label displayed and announced when hold reaches 100%. |
| `holdDuration` | `number` | `1200` | Required continuous hold duration in milliseconds before firing onConfirm. |
| `variant` | `"destructive" \| "primary"` | `"destructive"` | Intent styling preset for destructive or primary hold confirmations. |
| `onConfirm` | `() => void` | — | Callback invoked once the hold reaches full completion. |
| `previewProgress` | `number` | — | Optional controlled 0..1 progress override for automated showcases. |
| `disabled` | `boolean` | `false` | Disables pointer and keyboard hold interaction. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the progress fill and label. |
| `ref` | `Ref<HTMLButtonElement>` | — | Forwarded reference to the underlying button element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ch-bg` | — | Sets the ch bg. |
| `--ch-fg` | — | Sets the ch fg. |
| `--ch-border` | — | Sets the ch border. |
| `--ch-fill` | — | Sets the ch fill. |
| `--ch-shimmer` | — | Sets the ch shimmer. |
| `--ch-confirmed-bg` | — | Sets the ch confirmed bg. |
| `--ch-confirmed-fg` | — | Sets the ch confirmed fg. |
| `--ch-radius` | — | Sets the ch radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | — | Reflects the variant. |
| `data-state` | — | Reflects the state. |
| `data-holding` | — | Reflects the holding. |
| `data-confirmed` | — | Reflects the confirmed. |

- Uses an inverse-translate clip/inner pair so the pill border-radius and diagonal shimmer never stretch or distort.
- Supports both pointer hold and keyboard Space/Enter hold while ignoring OS key-repeat events.

### Motion

- **pointerdown / Space / Enter hold** — holdDuration (1200ms default) linear inverse-translate fill + shimmer loop; linear / inOutSine. Reduced motion: Advances fill directly without diagonal shimmer sweep or button press scale.
- **progress reaches 100%** — 280ms checkmark draw / 520ms 4-star burst / spring pop; spring(stiffness: 520, damping: 20, mass: 0.7) / out(3). Reduced motion: Swaps immediately to static checkmark icon without particle burst.

### Fallback

Fills progress cleanly and transitions immediately to the static confirmed checkmark state with aria-live feedback under reduced motion.
