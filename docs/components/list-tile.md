# List Tile

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/list-tile-dark.png">
  <img alt="List Tile" src="../../assets/list-tile-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## List Tile

Sculpted rounded item row with cursor-tracking radial glaze, diagonal hover sheen, circular leading medallion, and spring press detent.

### Install

```bash
npx shadcn@latest add @thesa/list-tile
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ListTile } from "@/components/ui/list-tile/component";

export function Example() {
  return (
    <ListTile
      title="Design Tokens"
      description="Porcelain light and graphite dark ramps"
      meta="v2.4"
      badge="Ready"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — | Primary label for the list tile. |
| `description` | `string` | — | Optional secondary description line. |
| `leading` | `ReactNode` | — | Optional icon or monogram rendered inside the 36x36 circular leading medallion. |
| `trailing` | `ReactNode` | — | Optional custom trailing element replacing the default chevron. |
| `meta` | `string` | — | Optional monospace metadata string displayed before the badge. |
| `badge` | `string` | — | Optional status pill rendered in the trailing slot. |
| `selected` | `boolean` | `false` | Applies selected surface elevation and inverted leading medallion. |
| `interactive` | `boolean` | `true` | Enables pointer glaze, hover sheen, spring press detent, and keyboard activation. |
| `onClick` | `() => void` | — | Callback fired on click or Enter/Space activation when interactive. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the tile surface. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--lt-bg` | `var(--card)` | Resting tile surface color. |
| `--lt-medallion-bg` | `color-mix(5.5% foreground in background)` | Circular 36x36 leading medallion surface. |
| `--lt-glaze` | `radial-gradient(240px circle...)` | Cursor-tracking subtle radial glaze gradient. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-selected` | true \| false | Whether the tile is currently selected. |
| `data-interactive` | true \| false | Whether pointer and keyboard activation are enabled. |
| `data-state` | idle \| hovered \| selected \| pressed | Current interaction state. |

- Uses sculpted rounded row surfaces with zero horizontal divider lines.
- Updates radial glaze coordinates directly via CSS custom properties without React re-renders.

### Motion

- **Pointer enter, press, and release** — 520ms hover sheen / 85ms press detent to scale(0.985) + spring(stiffness: 520, damping: 26) release; out(2) / spring. Reduced motion: static hover and selected elevation with no scale detent or sheen.

### Fallback

Highlights hover and selected states statically without diagonal sheen sweeps or spring press detent when reduced motion is active.
