# Key Cap

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/key-cap-dark.png">
  <img alt="Key Cap" src="../../assets/key-cap-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Key Cap

Sculpted mechanical keycap chord with 2.5px socket depression, disappearing bottom bevel, and luminous backlight rim glow.

### Install

```bash
npx shadcn@latest add @thesa/key-cap
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { KeyCap } from "@/components/ui/key-cap/component";

export function Example() {
  return (
    <KeyCap keys={["⌘", "K"]} variant="tactile" interactive />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `keys` | `string[] \| string` | — | Single key glyph or ordered array of chord keys rendered as kbd elements. |
| `interactive` | `boolean` | `false` | Enables pointer and keyboard actuation with accessible button semantics and >= 32px target. |
| `listenKey` | `string` | — | Optional keyboard key name to mirror physical keydown and keyup depressions. |
| `pressed` | `boolean` | — | Optional controlled depressed state. |
| `variant` | `"flat" \| "tactile"` | `"tactile"` | Controls low-profile flat chiclet styling versus deep mechanical keycap lip. |
| `size` | `"sm" \| "md"` | `"md"` | Compact or standard keycap sizing preset. |
| `separator` | `string` | — | Optional separator character displayed between keys in a chord. |
| `onPress` | `() => void` | — | Callback invoked when pressed interactively or via listenKey. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the chord. |
| `ref` | `Ref<HTMLSpanElement>` | — | Forwarded reference to the host span element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--thesa-key-cap-well-radius` | — | Sets the well radius. |
| `--thesa-key-cap-radius` | — | Sets the radius. |
| `--thesa-key-cap-well-bg` | — | Sets the well bg. |
| `--thesa-key-cap-face-bg` | — | Sets the face bg. |
| `--thesa-key-cap-fg` | — | Sets the fg. |
| `--thesa-key-cap-lip` | — | Sets the lip. |
| `--thesa-key-cap-depth` | — | Sets the depth. |
| `--thesa-key-cap-backlight` | — | Sets the backlight. |
| `--thesa-key-cap-backlight-rim` | — | Sets the backlight rim. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | — | Reflects the variant. |
| `data-size` | — | Reflects the size. |
| `data-state` | — | Reflects the state. |
| `data-pressed` | — | Reflects the pressed. |
| `data-interactive` | — | Reflects the interactive. |

- Uses semantic <kbd> elements inside a concentric sculpted socket well with a 2.5px tactile depression bevel.
- Backlight rim layer illuminates keycap edges subtly on hover pre-tension and brightly on active press.
- listenKey ignores editable input fields automatically (except Escape) and releases cleanly on window blur.

### Motion

- **pointerenter / pointerleave (interactive)** — 140ms pre-tension / 160ms soft backlight glow / spring settle; outCubic / spring(stiffness: 680, damping: 22, mass: 0.62). Reduced motion: Applies static pre-tension offset and subtle rim highlight without interpolation.
- **pointerdown / listenKey / pressed=true** — 55ms 2.5px press, spring backlight rim bloom, 360ms sheen flash, spring rebound; outQuad / spring(stiffness: 680, damping: 22) / spring(stiffness: 520, damping: 20). Reduced motion: Applies instant 2.5px socket depression, inverted surface, and static rim glow without sheen.

### Fallback

Sculpted monospace keyboard keycap with instant depressed contrast inversion and static rim glow under reduced motion.
