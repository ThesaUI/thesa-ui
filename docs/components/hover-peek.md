# Hover Peek

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/hover-peek-dark.png">
  <img alt="Hover Peek" src="../../assets/hover-peek-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Hover Peek

Delayed hover and focus entity preview card with directional spring pop, arrival surface shimmer, recessed body well, and staggered content reveal.

### Install

```bash
npx shadcn@latest add @thesa/hover-peek
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { HoverPeek } from "@/components/ui/hover-peek/component";

export function Example() {
  return (
    <HoverPeek
      trigger="@claire-lin"
      title="Claire Lin"
      subtitle="Principal Systems Architect"
      status="ONLINE"
      meta="UTC+1 · 14 active reviews"
    >
      Maintains the core token compiler and overlay accessibility specs.
    </HoverPeek>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactNode` | — | Interactive trigger content that opens the preview card on hover or focus. |
| `title` | `string` | — | Primary entity title shown at the top of the preview card. |
| `subtitle` | `string?` | — | Optional secondary descriptor rendered under the title. |
| `meta` | `string?` | — | Optional monospace metadata footer line. |
| `status` | `string?` | — | Optional status capsule pill displayed beside the heading. |
| `children` | `ReactNode?` | — | Rich preview body rendered inside the recessed tonal well. |
| `side` | `"top" \| "bottom"?` | `"bottom"` | Vertical placement side relative to the trigger. |
| `delay` | `number?` | `180` | Hover and focus open delay in milliseconds. |
| `open` | `boolean?` | — | Controlled visibility state. |
| `defaultOpen` | `boolean?` | `false` | Initial uncontrolled visibility state. |
| `onOpenChange` | `(open: boolean) => void?` | — | Invoked whenever the preview card opens or closes. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the preview card. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--hp-bg` | `var(--card)` | Elevated preview card surface fill. |
| `--hp-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed body container well fill. |
| `--hp-width` | `284px` | Fixed card width for clean centered integer placement. |
| `--hp-radius` | `var(--radius-6)` | Outer preview card corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Current visibility lifecycle state. |
| `data-open` | true \| false | Boolean open indicator for external effects. |
| `data-side` | top \| bottom | Active vertical placement side. |

- Includes a hover bridge and 110ms close grace timer so moving from the trigger onto the card never flickers.
- Pressing Escape or blurring out of the wrapper immediately dismisses the preview card.

### Motion

- **pointer enter or focus after open delay** — spring(460, 26) directional scale(0.94 -> 1) + 8px rise/drop; spring. Reduced motion: instant opacity 1 with zero transform.
- **card arrival surface shimmer and inner stagger** — 540ms diagonal shimmer + 210ms stagger(42ms); out(2) + out(3). Reduced motion: static card without shimmer or staggered offset.

### Fallback

With reduced motion enabled, the preview card opens and closes instantaneously at full opacity without spring scaling, shimmer sweep, or staggered body reveal.
