# Section Break

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/section-break-dark.png">
  <img alt="Section Break" src="../../assets/section-break-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Section Break

Sculpted horizontal or vertical separator with feathered gradient tapers, tactile micro-dot wave, or floating shimmer label pill.

### Install

```bash
npx shadcn@latest add @thesa/section-break
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SectionBreak } from "@/components/ui/section-break/component";

export function Example() {
  return <SectionBreak variant="pill" label="Specifications" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — | Optional text label displayed inside the centered pill when variant is "pill". |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Axis of the separator; sets aria-orientation and data-orientation. |
| `variant` | `"fade" \| "dots" \| "pill"` | `"fade"` | Visual treatment: feathered gradient with luminous center bead, 3 tactile micro-dots, or floating label pill. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the separator. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sb-taper-peak` | `hsl(220 14% 96% / 0.22)` | Peak inner opacity of the feathered gradient tapers. |
| `--sb-bead-bg` | `hsl(220 16% 96% / 0.68)` | Center luminous bead color in fade variant. |
| `--sb-pill-bg` | `color-mix(88% card, 12% foreground)` | Background surface of the floating pill variant. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | fade \| dots \| pill | Active visual variant. |
| `data-orientation` | horizontal \| vertical | Layout axis of the separator. |
| `data-state` | idle \| hovered | Pointer hover state. |

- Uses feathered gradient tapers instead of stark 1px rules so sections breathe naturally in both dark and daylight themes.
- Emits semantic role="separator" and aria-orientation for assistive technologies.

### Motion

- **Variant arrival or pointer enter** — 260ms–380ms + 620ms pill arrival sheen; out(3) / out(2). Reduced motion: renders immediately with no bead pulse, dot wave, or sheen sweep.

### Fallback

Renders static feathered gradient tapers, sculpted micro-dots, or a floating label pill without wave pops or arrival sheen when reduced motion is active.
