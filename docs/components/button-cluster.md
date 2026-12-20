# Button Cluster

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/button-cluster-dark.png">
  <img alt="Button Cluster" src="../../assets/button-cluster-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Button Cluster

Connected sculpted pill button group with an integer-positioned gliding hover capsule, click shimmer sweep, and spring press detent.

### Install

```bash
npx shadcn@latest add @thesa/button-cluster
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ButtonCluster } from "@/components/ui/button-cluster/component";

export function Example() {
  return (
    <ButtonCluster
      items={[
        { id: "day", label: "Day", active: true },
        { id: "week", label: "Week" },
        { id: "month", label: "Month" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; icon?: ReactNode; active?: boolean; disabled?: boolean; onClick?: () => void }>` | — | Ordered cluster buttons with optional icons, active state, and click handlers. |
| `size` | `"sm" \| "md"` | `"md"` | Vertical density and typography scale of the cluster. |
| `orientation` | `"horizontal" \| "vertical"` | `"horizontal"` | Layout axis of the button tray and arrow-key navigation. |
| `ariaLabel` | `string` | `"Action group"` | Accessible label for the button group container. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the cluster tray. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cluster-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed pill tray surface. |
| `--cluster-hover-bg` | `color-mix(9% foreground in card)` | Gliding hover capsule fill. |
| `--cluster-active-bg` | `var(--card)` | Active button surface color. |
| `--cluster-radius` | `var(--thesa-btn-radius)` | Outer pill radius in horizontal orientation. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-orientation` | horizontal \| vertical | Current axis of the cluster. |
| `data-size` | sm \| md | Density scale of the cluster. |
| `data-state` | idle \| active \| pressed | Current interaction state of the group. |

- Uses clean 2px tonal spacing inside a recessed tray rather than harsh divider lines.
- Supports ArrowLeft/ArrowRight in horizontal mode and ArrowUp/ArrowDown in vertical mode.

### Motion

- **Pointer hover or keyboard focus** — spring(stiffness: 460, damping: 30); spring + out(3). Reduced motion: instant highlight placement without glide.
- **Button click** — spring(stiffness: 520, damping: 22) + 460ms diagonal shimmer; spring + out(2). Reduced motion: no scale detent or shimmer sweep.

### Fallback

Moves the hover highlight immediately and triggers button actions without spring detents or shimmer sweeps when reduced motion is active.
