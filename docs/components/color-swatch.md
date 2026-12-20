# Color Swatch

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/color-swatch-dark.png">
  <img alt="Color Swatch" src="../../assets/color-swatch-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Color Swatch

Tactile color palette selector with a 2D spring-gliding selection ring, createDrawable contrast checkmark, active tile pop, and live pill readout.

### Install

```bash
npx shadcn@latest add @thesa/color-swatch
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ColorSwatch } from "@/components/ui/color-swatch/component";

export function Example() {
  return (
    <ColorSwatch
      label="Surface Finish"
      defaultValue="cobalt"
      options={[
        { value: "obsidian", label: "Obsidian", swatch: "hsl(222 18% 16%)" },
        { value: "cobalt", label: "Cobalt", swatch: "hsl(216 78% 52%)" },
        { value: "amber", label: "Amber", swatch: "hsl(38 88% 56%)" },
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `options` | `ReadonlyArray<ColorSwatchOption>` | — | List of swatches with value, human-readable label, CSS color string, and optional disabled flag. |
| `value` | `string` | — | Controlled selected swatch value. |
| `defaultValue` | `string` | — | Initial uncontrolled swatch value and native form reset target. |
| `onValueChange` | `(value: string) => void` | — | Callback fired when a swatch is selected. |
| `label` | `string` | — | Visible label associated with the swatch radiogroup. |
| `showReadout` | `boolean` | `true` | Displays an animated pill readout with the selected color dot and name. |
| `size` | `"sm" \| "md"` | `"md"` | Controls swatch tile size (32px or 38px). |
| `name` | `string` | — | Field name submitted via the hidden native input. |
| `disabled` | `boolean` | `false` | Disables selection across all swatches. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the swatch tray. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cs-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed swatch tray background. |
| `--cs-ring-border` | `hsl(220 16% 96% / 0.88)` | Floating selection ring stroke color. |
| `--cs-ring-glow` | `hsl(220 18% 94% / 0.22)` | Soft aura around the floating selection ring. |
| `--cs-tile-size` | `38px` | Width and height of each color tile. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-size` | sm \| md | Tile sizing tier. |
| `data-state` | idle \| disabled | Control availability state. |
| `data-value` | string | Currently selected swatch value. |

- Checkmark contrast is derived automatically from HSL/RGB perceptual lightness.
- Supports roving tabIndex with Arrow keys, Home, and End across swatches.

### Motion

- **Swatch selection** — spring(stiffness: 440, damping: 24); spring. Reduced motion: instant selection ring placement.
- **Active swatch checkmark draw and pop** — 230ms draw / spring(stiffness: 540, damping: 20) pop; out(3) + spring. Reduced motion: static checkmark and resting scale.
- **Selected readout pill update** — 200ms; out(3). Reduced motion: instant text update.

### Fallback

Snaps the selection ring, displays the checkmark statically, and updates the color readout immediately when reduced motion is active.
