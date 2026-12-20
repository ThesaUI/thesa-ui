# Like Burst

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/like-burst-dark.png">
  <img alt="Like Burst" src="../../assets/like-burst-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Like Burst

Tactile favorite and upvote capsule with hover bloom, heart or star squash-pop, 6-particle starlight ring burst, and odometer counter roll.

### Install

```bash
npx shadcn@latest add @thesa/like-burst
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { LikeBurst } from "@/components/ui/like-burst/component";

export function Example() {
  return <LikeBurst count={41} icon="heart" label="Like" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `liked` | `boolean` | — | Controlled liked toggle state. |
| `defaultLiked` | `boolean` | `false` | Initial liked state when uncontrolled. |
| `onLikedChange` | `(liked: boolean) => void` | — | Callback invoked whenever the liked state toggles. |
| `count` | `number` | — | Optional numeric counter displayed with a vertical odometer roll. |
| `icon` | `"heart" \| "star"` | `"heart"` | Selects between heart favorite and star upvote glyphs. |
| `label` | `string` | — | Optional inline text label placed between the icon and counter. |
| `disabled` | `boolean` | `false` | Disables pointer and keyboard interaction. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted beneath the capsule content. |
| `ref` | `Ref<HTMLButtonElement>` | — | Forwarded reference to the underlying toggle button element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--lb-bg` | — | Sets the lb bg. |
| `--lb-fg` | — | Sets the lb fg. |
| `--lb-border` | — | Sets the lb border. |
| `--lb-accent` | — | Sets the lb accent. |
| `--lb-accent-alt` | — | Sets the lb accent alt. |
| `--lb-liked-bg` | — | Sets the lb liked bg. |
| `--lb-liked-border` | — | Sets the lb liked border. |
| `--lb-radius` | — | Sets the lb radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-liked` | — | Reflects the liked. |
| `data-icon` | — | Reflects the icon. |
| `data-state` | — | Reflects the state. |
| `data-pressed` | — | Reflects the pressed. |

- Six alternating star and diamond particles radiate outside the icon boundary using jewel hues calibrated for both dark and light surfaces.
- Odometer slot uses tabular numerals and a hidden max-width sizer to prevent horizontal layout jitter across digit transitions.

### Motion

- **pointerenter / pointerleave** — 180ms icon micro-lift + radial tint bloom; outCubic. Reduced motion: Shows static hover tint without vertical icon shift.
- **liked transitions to true** — spring squash-pop / 460ms ring / 520ms 6-particle starlight burst; spring(stiffness: 520, damping: 18, mass: 0.66) / out(3). Reduced motion: Switches icon fill immediately without particle burst.
- **count increments or decrements** — 240ms exit / 280ms vertical odometer roll; outExpo. Reduced motion: Updates numeric readout immediately without vertical translation.

### Fallback

Toggles pressed state, filled icon, and numeric counter immediately without particle burst or odometer roll under reduced motion.
