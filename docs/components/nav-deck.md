# Nav Deck

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/nav-deck-dark.png">
  <img alt="Nav Deck" src="../../assets/nav-deck-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Nav Deck

Horizontal navigation pill rail with a gliding trigger highlight, rotating chevrons, and a morphing floating dropdown viewport.

### Install

```bash
npx shadcn@latest add @thesa/nav-deck
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { NavDeck } from "@/components/ui/nav-deck/component";

export function Example() {
  return (
    <NavDeck
      items={[
        {
          id: "product",
          label: "Product",
          links: [
            { title: "Primitives", description: "Accessible UI building blocks." },
            { title: "Tokens", description: "Graphite and porcelain color system." }
          ]
        },
        { id: "pricing", label: "Pricing", href: "#pricing" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; href?: string; links?: ReadonlyArray<{ title: string; description: string; href?: string; badge?: string }> }>` | — | Top-level navigation links and dropdown menu definitions. |
| `activeMenuId` | `string \| null` | — | Controlled identifier of the currently open dropdown menu. |
| `defaultActiveMenuId` | `string \| null` | `null` | Initial uncontrolled open menu ID. |
| `onActiveMenuChange` | `(id: string \| null) => void` | — | Callback fired when the active menu opens, switches, or closes. |
| `ariaLabel` | `string` | `"Main navigation"` | Accessible label for the navigation landmark. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the navigation deck. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--nav-deck-rail-bg` | `color-mix(4.5% foreground in background)` | Recessed top pill rail surface. |
| `--nav-deck-highlight-bg` | `color-mix(9% foreground in card)` | Gliding trigger highlight capsule color. |
| `--nav-deck-viewport-bg` | `var(--card)` | Detached floating viewport background. |
| `--nav-deck-radius` | `var(--thesa-btn-radius)` | Border radius of the rail and triggers. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Whether a dropdown viewport is visible. |
| `data-open` | true \| false | Boolean open flag on the root landmark. |

- Dismisses cleanly on Escape key or outside pointer click.
- Automatically switches between single-column and two-column link grids based on item count.

### Motion

- **Trigger hover or active menu change** — spring(stiffness: 470, damping: 30); spring. Reduced motion: instant highlight placement.
- **Viewport switch between menus** — spring(stiffness: 420, damping: 30) + 210ms directional cross-slide; spring + out(3). Reduced motion: instant panel swap without slide or morph.

### Fallback

Switches active navigation panels immediately without highlight glides, viewport morphing, or directional cross-slides when reduced motion is active.
