# Scroll Well

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/scroll-well-dark.png">
  <img alt="Scroll Well" src="../../assets/scroll-well-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Scroll Well

Recessed smooth scroll area with dynamic CSS edge fade masks and a floating GPU-translated draggable capsule scrollbar thumb.

### Install

```bash
npx shadcn@latest add @thesa/scroll-well
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ScrollWell } from "@/components/ui/scroll-well/component";

export function Example() {
  return (
    <ScrollWell height={200} aria-label="Activity log">
      <p>Scrollable items...</p>
    </ScrollWell>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `height` | `number` | `220` | Height in pixels for vertical scroll wells. |
| `orientation` | `"vertical" \| "horizontal"` | `"vertical"` | Scroll axis and floating thumb orientation. |
| `children` | `ReactNode` | — | Scrollable content rendered inside the sculpted well. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the scroll viewport. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sw-bg` | `color-mix(3.5% foreground in background)` | Recessed well surface color. |
| `--sw-thumb-bg` | `hsl(220 14% 96% / 0.28)` | Floating capsule scrollbar thumb fill. |
| `--sw-fade-size` | `28px` | Depth of the dynamic edge fade masks. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-orientation` | vertical \| horizontal | Scroll axis. |
| `data-overflow` | true \| false | Whether content overflows the viewport. |
| `data-fade-start` | true \| false | Whether the leading edge mask is active. |
| `data-fade-end` | true \| false | Whether the trailing edge mask is active. |
| `data-state` | idle \| hovered \| scrolling \| dragging | Current interaction state. |

- Hides native scrollbars and synchronizes the floating capsule thumb via ResizeObserver and passive scroll listeners.
- Supports pointer-capture thumb dragging, track-click jumping, and keyboard scrolling via focusable viewport.

### Motion

- **Pointer hover, scroll activity, or thumb drag** — 150ms fade-in / 280ms idle fade-out; out(2). Reduced motion: instant opacity toggle without transition.

### Fallback

Updates edge masks and thumb position immediately without opacity fade animations or smooth track jumps when reduced motion is active.
