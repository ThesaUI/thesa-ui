# Crumb Trail

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/crumb-trail-dark.png">
  <img alt="Crumb Trail" src="../../assets/crumb-trail-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Crumb Trail

Sculpted capsule breadcrumbs with staggered mount fade-in, hover capsule shimmer sweep, chevron nudge, and spring ellipsis expansion.

### Install

```bash
npx shadcn@latest add @thesa/crumb-trail
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { CrumbTrail } from "@/components/ui/crumb-trail/component";

export function Example() {
  return (
    <CrumbTrail separator="chevron" maxItems={4} items={[{ label: "Workspace", href: "#" }, { label: "Telemetry" }]} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ label: string; href?: string; onClick?: () => void }>` | — | Ordered breadcrumb path segments ending with the current page. |
| `maxItems` | `number` | — | Maximum visible segments before collapsing middle levels into an interactive ellipsis capsule. |
| `separator` | `"chevron" \| "dot"` | `"chevron"` | Separator glyph rendered between sculpted crumb capsules. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the breadcrumb list. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--crumb-chip-bg` | `color-mix(4.5% foreground in background)` | Soft tonal surface for ancestor crumb pills. |
| `--crumb-current-bg` | `var(--card)` | Elevated chip surface for the current page crumb. |
| `--crumb-sheen` | `hsl(0 0% 100% / 0.2)` | Diagonal hover and arrival shimmer tint inside crumb capsules. |
| `--crumb-radius` | `var(--thesa-btn-radius)` | Capsule pill corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-separator` | chevron \| dot | Active separator glyph style. |
| `data-truncated` | true \| false | Indicates middle items are collapsed into ellipsis. |
| `data-expanded` | true \| false | Indicates collapsed items have been expanded. |
| `data-state` | truncated \| expanded \| complete | Current disclosure state of the trail. |

- Uses semantic <nav aria-label="Breadcrumb"> and <ol> markup with aria-current="page" on the final elevated chip.
- Line-free sculpted pills sweep a diagonal specular sheen on hover and nudge the adjacent separator cleanly.

### Motion

- **Mount and breadcrumb path change** — 300ms + 46ms stagger; out(3). Reduced motion: renders all breadcrumb segments immediately at full opacity.
- **Ancestor crumb hover and press** — 520ms capsule sheen + spring(stiffness: 480, damping: 25); out(2) + spring. Reduced motion: instant surface elevation without transform lift or sheen.
- **Ellipsis capsule click** — spring(stiffness: 460, damping: 25) + 38ms stagger; spring. Reduced motion: instant full-path reveal without stagger.

### Fallback

Renders static sculpted chips and reveals collapsed segments immediately without stagger, shimmer sweep, or chevron nudge under reduced motion.
