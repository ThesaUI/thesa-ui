# FAB Cluster

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/fab-cluster-dark.png">
  <img alt="FAB Cluster" src="../../assets/fab-cluster-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## FAB Cluster

Expandable floating speed-dial medallion with 45-degree spring rotation and staggered action pill cascade.

### Install

```bash
npx shadcn@latest add @thesa/fab-cluster
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { FabCluster } from "@/components/ui/fab-cluster/component";

export function Example() {
  return (
    <FabCluster
      direction="up"
      actions={[
        { id: "frame", label: "New Frame", icon: <span>+</span> },
        { id: "export", label: "Export Spec", icon: <span>E</span> }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `actions` | `ReadonlyArray<FabClusterAction>` | — | Ordered secondary action pills fanned out when the cluster expands. |
| `open` | `boolean` | — | Controlled expanded state of the action cluster. |
| `defaultOpen` | `boolean` | `false` | Initial expanded state when uncontrolled. |
| `onOpenChange` | `(open: boolean) => void` | — | Callback invoked when the cluster expands or collapses. |
| `direction` | `"up" \| "left"` | `"up"` | Axis along which secondary action pills fan out from the main medallion. |
| `label` | `string` | `"Quick actions"` | Accessible label for the main medallion button and expanded action group. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted inside the main circular medallion. |
| `ref` | `Ref<HTMLDivElement>` | — | Forwarded reference to the root cluster wrapper element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--fab-main-bg` | — | Sets the fab main bg. |
| `--fab-main-fg` | — | Sets the fab main fg. |
| `--fab-glow` | — | Sets the fab glow. |
| `--fab-pill-bg` | — | Sets the fab pill bg. |
| `--fab-pill-fg` | — | Sets the fab pill fg. |
| `--fab-pill-border` | — | Sets the fab pill border. |
| `--fab-icon-well` | — | Sets the fab icon well. |
| `--fab-size` | — | Sets the fab size. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | — | Reflects the open. |
| `data-direction` | — | Reflects the direction. |
| `data-state` | — | Reflects the state. |
| `data-pressed` | — | Reflects the pressed. |

- Dismisses cleanly on Escape or outside pointerdown while only restoring focus when keyboard focus lived inside the cluster.
- Supports vertical upward stacks and horizontal left-expanding tool bars via the direction prop.

### Motion

- **open toggle** — spring 45deg plus-to-close rotation + stagger(38ms) spring cascade; spring(stiffness: 520, damping: 24, mass: 0.68). Reduced motion: Shows and hides action pills immediately with static 45-degree icon rotation.
- **action pill pointerenter / pointerleave** — spring -2px lift + 520ms diagonal shimmer sheen; spring(stiffness: 460, damping: 24, mass: 0.68) / out(2). Reduced motion: Applies static surface hover contrast without vertical lift or shimmer.

### Fallback

Toggles action pills and plus-to-close medallion immediately without staggered cascade or shimmer sweep under reduced motion.
