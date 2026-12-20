# Toggle Strip

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/toggle-strip-dark.png">
  <img alt="Toggle Strip" src="../../assets/toggle-strip-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Toggle Strip

Connected toggle toolbar with an integer-positioned gliding capsule in single mode and spring-popping inverted tiles with sparkles in multiple mode.

### Install

```bash
npx shadcn@latest add @thesa/toggle-strip
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ToggleStrip } from "@/components/ui/toggle-strip/component";

export function Example() {
  return (
    <ToggleStrip
      type="single"
      defaultValue="left"
      items={[
        { id: "left", label: "Left" },
        { id: "center", label: "Center" },
        { id: "right", label: "Right" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; icon?: ReactNode; disabled?: boolean }>` | — | Toggle items rendered in the recessed strip. |
| `type` | `"single" \| "multiple"` | `"single"` | Switches between exclusive gliding selection and multi-select inverted tiles. |
| `value` | `string \| string[]` | — | Controlled active item ID or array of IDs. |
| `defaultValue` | `string \| string[]` | — | Initial uncontrolled selection value. |
| `onValueChange` | `(val: string \| string[]) => void` | — | Callback fired when selection changes. |
| `size` | `"sm" \| "md"` | `"md"` | Height and spacing scale of the toolbar. |
| `ariaLabel` | `string` | `"Toggle options"` | Accessible label for the toggle group. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the toolbar. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--toggle-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed toolbar tray background. |
| `--toggle-glider-bg` | `var(--card)` | Single-mode elevated gliding capsule fill. |
| `--toggle-active-bg` | `var(--foreground)` | Multiple-mode inverted active tile fill. |
| `--toggle-radius` | `var(--radius-5)` | Outer toolbar border radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-type` | single \| multiple | Selection behavior mode. |
| `data-size` | sm \| md | Toolbar size variant. |
| `data-state` | selected \| idle | Whether any toggle is active. |

- Implements roving tabindex and ArrowLeft, ArrowRight, Home, and End keyboard navigation.
- Single mode uses integer pixel coordinates without scaleX distortion.

### Motion

- **Single-mode selection change** — spring(stiffness: 460, damping: 29) + 480ms arrival shimmer; spring + out(2). Reduced motion: instant integer placement without sheen.
- **Multiple-mode tile toggle** — spring(stiffness: 520, damping: 21) + 440ms 4-star burst + 460ms diagonal shimmer; spring + out(3). Reduced motion: static inverted tile with no pop or sparkles.

### Fallback

Updates active toggle states immediately without spring gliding, tile pop, diagonal sheen, or sparkle bursts when reduced motion is active.
