# Spotlight Grid

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/spotlight-grid-dark.png">
  <img alt="Spotlight Grid" src="../../assets/spotlight-grid-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Spotlight Grid

Interactive Bento surface grid with unified cross-tile radial spotlight, masked perimeter shimmer, and tactile hover elevation.

### Install

```bash
npx shadcn@latest add @thesa/spotlight-grid
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SpotlightGrid } from "@/components/ui/spotlight-grid/component";

export function Example() {
  return (
    <SpotlightGrid
      columns={3}
      items={[
        { id: "edge", eyebrow: "Runtime", title: "Edge Routing", description: "Sub-10 ms dispatch across 40 regions.", meta: "9.2 ms", span: 2 },
        { id: "cache", eyebrow: "Storage", title: "Atomic Cache", description: "Instant invalidation on every deploy.", meta: "99.9%" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<SpotlightGridItem>` | — | Ordered feature cells with id, title, description, optional eyebrow, meta pill, and 1 or 2 column span. |
| `columns` | `2 \| 3?` | `3` | Grid column count on desktop viewports; collapses gracefully on narrow screens. |
| `onSelect` | `((id: string) => void)?` | — | When provided, renders tiles as keyboard-accessible buttons with tactile press detent. |
| `previewFocusIndex` | `number?` | — | Programmatically glides the unified spotlight onto a specific tile index when no pointer is active. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the grid cells. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sg-tile-bg` | `var(--card)` | Sculpted tile background surface. |
| `--sg-spotlight` | `hsl(220 26% 98% / 0.095)` | Peak radial spotlight fill projected across tiles. |
| `--sg-border-glow` | `hsl(220 30% 98% / 0.56)` | Peak luminous perimeter border shimmer color. |
| `--sg-radius` | `var(--radius-card-well)` | Corner radius of each Bento tile. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-columns` | 2 \| 3 | Configured column count. |
| `data-interactive` | true \| false | Whether tiles act as selectable native buttons. |
| `data-engaged` | true \| false | Whether the unified spotlight field is illuminated. |

- Projects shared container pointer coordinates onto every tile via --sg-x and --sg-y so neighboring tile borders shimmer seamlessly across seams.
- Renders native <button> elements when onSelect is provided and semantic <article> tiles otherwise.

### Motion

- **pointer move across container or previewFocusIndex change** — 220ms fade + 520ms virtual spotlight glide; out(3). Reduced motion: instant spotlight placement without gliding or opacity ramp.
- **tile hover, focus, or press** — 80ms press + spring lift (-2px); out(3) + spring(420, 26). Reduced motion: zero vertical lift or press scaling; static elevation ring only.

### Fallback

Renders static sculpted tiles with crisp elevation and instant focus highlight without lift or gliding transitions.
