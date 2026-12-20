# Fold Box

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/fold-box-dark.png">
  <img alt="Fold Box" src="../../assets/fold-box-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Fold Box

Standalone collapsible disclosure card that elevates when expanded with smooth grid height choreography, content slide-fade, and a rotating chevron medallion.

### Install

```bash
npx shadcn@latest add @thesa/fold-box
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { FoldBox } from "@/components/ui/fold-box/component";

export function Example() {
  return (
    <FoldBox title="Build environment" summary="Node 22 · pnpm 9" badge="Ready" defaultOpen>
      <p>All workspace packages pass strict TypeScript and SSR checks.</p>
    </FoldBox>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — | Primary disclosure heading. |
| `summary` | `string` | — | Optional secondary subtitle shown below the heading. |
| `badge` | `string` | — | Optional mono pill badge displayed beside the title. |
| `open` | `boolean` | — | Controlled expanded state. |
| `defaultOpen` | `boolean` | `false` | Initial uncontrolled expanded state. |
| `onOpenChange` | `(open: boolean) => void` | — | Callback fired when the disclosure toggles. |
| `children` | `ReactNode` | — | Collapsible body content revealed when open. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the card. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--fold-closed-bg` | `color-mix(3.8% foreground in background)` | Resting card background when collapsed. |
| `--fold-open-bg` | `var(--card)` | Elevated card surface when expanded. |
| `--fold-medallion-bg` | `var(--surface-ghost)` | Circular chevron medallion fill. |
| `--fold-radius` | `var(--radius-card)` | Outer border radius of the disclosure card. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | true \| false | Whether the disclosure is expanded. |
| `data-state` | open \| closed | Current disclosure state. |

- Uses clean tonal elevation rather than horizontal divider lines between the trigger and content.
- Pairs CSS grid-template-rows expansion with Anime.js content slide-fade and chevron spring rotation.

### Motion

- **Toggle open or closed** — 240ms grid-template-rows + 240ms content slide-fade + spring(stiffness: 440, damping: 24) chevron rotation; var(--ease-out) + spring. Reduced motion: instant expand/collapse and static 0deg/180deg chevron.

### Fallback

Expands or collapses immediately and flips the chevron statically without height easing, slide-fade, or spring rotation when reduced motion is active.
