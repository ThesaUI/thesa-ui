# Press Toggle

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/press-toggle-dark.png">
  <img alt="Press Toggle" src="../../assets/press-toggle-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Press Toggle

Sculpted toggle pill with spring scale pop, high-contrast text flip, luminous active outer glow, and tactile status orb morph.

### Install

```bash
npx shadcn@latest add @thesa/press-toggle
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { PressToggle } from "@/components/ui/press-toggle/component";

export function Example() {
  return (
    <PressToggle defaultPressed variant="surface">Live Sync</PressToggle>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `pressed` | `boolean` | — | Controlled pressed state. |
| `defaultPressed` | `boolean` | `false` | Initial pressed state when uncontrolled. |
| `onPressedChange` | `(pressed: boolean) => void` | — | Callback invoked whenever the toggle state changes. |
| `variant` | `"outline" \| "surface"` | `"surface"` | Resting recessed tonal well style before latching into inverted elevation. |
| `size` | `"sm" \| "md"` | `"md"` | Height and horizontal padding preset. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind toggle contents. |
| `ref` | `Ref<HTMLButtonElement>` | — | Forwarded reference to the underlying button element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--thesa-press-toggle-radius` | — | Sets the radius. |
| `--thesa-press-toggle-bg` | — | Sets the bg. |
| `--thesa-press-toggle-fg` | — | Sets the fg. |
| `--thesa-press-toggle-border` | — | Sets the border. |
| `--thesa-press-toggle-shadow` | — | Sets the shadow. |
| `--thesa-press-toggle-glow` | — | Sets the glow. |
| `--thesa-press-toggle-glow-ring` | — | Sets the glow ring. |
| `--thesa-press-toggle-glint` | — | Sets the glint. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | — | Reflects the state. |
| `data-pressed` | — | Reflects the pressed. |
| `data-variant` | — | Reflects the variant. |
| `data-size` | — | Reflects the size. |

- Resting state uses --shadow-inset to sit flush inside a recessed tonal well.
- Active state pops forward with inverted --foreground / --background contrast, vertical text flip, and a subtle luminous border/outer glow.

### Motion

- **pointerenter / pointerleave** — 180ms gentle lift; outCubic. Reduced motion: Skips vertical hover lift.
- **pressed change** — spring scale pop / 240ms text flip / spring outer glow & orb morph / 520ms glint; spring(stiffness: 580, damping: 16) / outExpo. Reduced motion: Sets orb, label contrast, and static active border glow immediately without motion.
- **pointerdown / pointerup / keydown** — 75ms detent, spring bounce; spring(stiffness: 560, damping: 18, mass: 0.72). Reduced motion: Skips scale detent.

### Fallback

Accessible aria-pressed toggle pill switching immediately between recessed tonal well and inverted luminous surface under reduced motion.
