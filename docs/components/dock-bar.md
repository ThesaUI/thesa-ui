# Dock Bar

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/dock-bar-dark.png">
  <img alt="Dock Bar" src="../../assets/dock-bar-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Dock Bar

Floating sculpted icon dock with Gaussian proximity magnification, luminous floor glow, frosted tooltip pill, spring click hop, and gliding active rail orb.

### Install

```bash
npx shadcn@latest add @thesa/dock-bar
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { DockBar } from "@/components/ui/dock-bar/component";

export function Example() {
  return (
    <DockBar
      defaultActiveId="canvas"
      items={[
        { id: "canvas", label: "Canvas", icon: <span>C</span> },
        { id: "tokens", label: "Tokens", icon: <span>T</span> }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<DockBarItem>` | — | Ordered navigation items rendered as sculpted icon tiles inside the dock tray. |
| `activeId` | `string` | — | Controlled active item identifier. |
| `defaultActiveId` | `string` | — | Initial active item identifier in uncontrolled mode. |
| `onActiveChange` | `(id: string) => void` | — | Callback invoked when the user activates a dock item. |
| `previewHoverIndex` | `number` | — | Optional hovered index override for automated showcases and previews. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind dock items inside the tray. |
| `ref` | `Ref<HTMLElement>` | — | Forwarded reference to the root nav element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--dock-tray-bg` | — | Sets the dock tray bg. |
| `--dock-tray-border` | — | Sets the dock tray border. |
| `--dock-tile-bg` | — | Sets the dock tile bg. |
| `--dock-tile-active-bg` | — | Sets the dock tile active bg. |
| `--dock-floor-glow` | — | Sets the dock floor glow. |
| `--dock-orb-bg` | — | Sets the dock orb bg. |
| `--dock-tooltip-bg` | — | Sets the dock tooltip bg. |
| `--dock-radius` | — | Sets the dock radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | — | Reflects the state. |
| `data-active-id` | — | Reflects the active id. |
| `data-active` | — | Reflects the active. |
| `data-hovered` | — | Reflects the hovered. |

- Computes Gaussian proximity against each icon's static resting offset center relative to the tray so icons never shift sideways.
- Active orb, floor glow, and centered frosted tooltip use Math.round integer pixel translate3d coordinates for crisp rendering.

### Motion

- **pointermove / pointerleave across tray** — continuous Gaussian proximity spring wave + luminous floor glow; spring(stiffness: 470, damping: 25, mass: 0.64). Reduced motion: Applies subtle static elevation without scale magnification.
- **item click** — playful spring hop + diagonal tile sheen sweep; spring(stiffness: 520, damping: 18, mass: 0.62). Reduced motion: Activates item immediately without hop or sheen.
- **hover / focus item change** — spring frosted tooltip glide and pop-in; spring(stiffness: 520, damping: 30, mass: 0.68). Reduced motion: Snaps tooltip directly above focused or hovered icon.
- **activeId change** — spring rail pill glide + micro-stretch; spring(stiffness: 500, damping: 26, mass: 0.68). Reduced motion: Moves indicator orb immediately to the active tile.

### Fallback

Highlights active and focused dock icons immediately with static tooltip and orb placement under reduced motion.
