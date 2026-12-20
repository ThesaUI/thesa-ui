# Zero State

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/zero-state-dark.png">
  <img alt="Zero State" src="../../assets/zero-state-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Zero State

Calm recessed empty-state card with an ambient circular emblem medallion, hover sheen lift, and tactile pill actions.

### Install

```bash
npx shadcn@latest add @thesa/zero-state
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ZeroState } from "@/components/ui/zero-state/component";

export function Example() {
  return (
    <ZeroState
      title="No deployments yet"
      description="Connect a repository to trigger your first automated edge build."
      actionLabel="Connect repository"
      secondaryLabel="Read docs"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — | Sentence-case primary heading describing the empty state. |
| `description` | `string?` | — | Concise supporting explanation or guidance. |
| `icon` | `ReactNode?` | — | Custom icon rendered inside the sculpted circular medallion. |
| `actionLabel` | `string?` | — | Label for the tactile primary pill CTA button. |
| `onAction` | `(() => void)?` | — | Click handler for the primary action pill. |
| `secondaryLabel` | `string?` | — | Optional secondary ghost pill button label. |
| `onSecondaryAction` | `(() => void)?` | — | Click handler for the secondary action pill. |
| `compact` | `boolean?` | `false` | Reduces padding, medallion size, and CTA height for tighter panels. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the card content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--zs-surface` | `color-mix(in srgb, var(--foreground) 3.5%, var(--background))` | Recessed empty-state card surface. |
| `--zs-medallion-bg` | `var(--card)` | Circular emblem medallion fill. |
| `--zs-halo` | `hsl(220 24% 88% / 0.18)` | Ambient radial glow behind the medallion. |
| `--zs-radius` | `var(--radius-card)` | Outer card border radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-compact` | true \| false | Whether compact density is active. |
| `data-state` | idle \| hovered | Interactive hover or focus-within state of the card. |

- Avoids idle bouncing animations; the emblem responds calmly on pointer hover or focus-within.
- Supports custom ReactNode icons while providing a crisp 1:1 round-cap default tray glyph.

### Motion

- **card pointer enter or focus-within** — 280ms–580ms; spring(380, 24) + out(2) sheen. Reduced motion: no lift or sheen; subtle static halo contrast change only.
- **primary pill CTA hover and press** — 75ms press + spring rebound + 540ms shimmer; out(3) press + spring(460, 22). Reduced motion: instant static feedback with zero scale or shimmer.

### Fallback

Displays a static recessed surface, centered circular medallion, and instant button interaction with zero motion.
