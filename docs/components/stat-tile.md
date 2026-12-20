# Stat Tile

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/stat-tile-dark.png">
  <img alt="Stat Tile" src="../../assets/stat-tile-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Stat Tile

Sculpted KPI metric card with cursor-tracking radial spotlight, perimeter border shimmer, smooth numeric count-up, and spring-nudged trend pill.

### Install

```bash
npx shadcn@latest add @thesa/stat-tile
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { StatTile } from "@/components/ui/stat-tile/component";

export function Example() {
  return (
    <StatTile
      label="Monthly Recurring Revenue"
      value={148200}
      prefix="$"
      delta="+12.4%"
      trend="up"
      comparison="Compared to $131,850 last month"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — | Primary KPI label shown at the top-left of the tile. |
| `value` | `number` | — | Numeric metric value animated smoothly via count-up on change. |
| `prefix` | `string?` | `""` | Optional leading unit or currency symbol rendered before the value. |
| `suffix` | `string?` | `""` | Optional trailing unit rendered after the value. |
| `decimals` | `number?` | `0` | Fixed decimal precision used for tabular number formatting. |
| `delta` | `string?` | — | Optional change figure displayed inside the sculpted trend pill. |
| `trend` | `"up" \| "down" \| "flat"?` | `"flat"` | Directional sentiment controlling trend pill tone and arrow icon; sets data-trend. |
| `comparison` | `string?` | — | Optional baseline comparison subtitle below the primary metric. |
| `interactive` | `boolean?` | `false` | Enables button semantics, hover lift, press detent, and keyboard activation. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the tile content with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--stat-tile-bg` | `var(--card)` | Elevated KPI tile surface fill. |
| `--stat-tile-spotlight` | `color-mix(in srgb, var(--foreground) 9%, transparent)` | Cursor-tracking radial spotlight tint. |
| `--stat-tile-border-glow` | `color-mix(in srgb, var(--foreground) 46%, transparent)` | Perimeter border shimmer peak tint. |
| `--stat-tile-well` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Recessed neutral trend delta pill fill. |
| `--stat-tile-radius` | `var(--radius-card)` | Outer tile corner radius. |
| `--stat-tile-padding` | `18px` | Internal tile padding. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-trend` | up \| down \| flat | Trend direction styling hook. |
| `data-interactive` | true \| false | Marks clickable and keyboard-interactive tiles. |
| `data-state` | idle \| active \| pressed | Current spotlight and tactile press state. |

- Passing onClick automatically enables interactive button semantics, hover lift, and keyboard activation.
- Numbers use tabular-nums formatting so digits never shift horizontally during animated count-up.

### Motion

- **value prop change** — 540ms; out(3). Reduced motion: updates formatted number immediately with no count-up.
- **pointer enter, move, or keyboard focus** — 190-270ms; out(3) / spring(460, 18). Reduced motion: static spotlight opacity toggle with no arrow nudge or elevation lift.

### Fallback

Updates formatted metric numbers and trend badges instantaneously with static spotlight highlight on hover or focus under reduced motion.
