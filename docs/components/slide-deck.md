# Slide Deck

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/slide-deck-dark.png">
  <img alt="Slide Deck" src="../../assets/slide-deck-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Slide Deck

Interactive horizontal carousel with spring track physics, diagonal arrival sheen, pointer swipe gestures, and a gliding dot rail.

### Install

```bash
npx shadcn@latest add @thesa/slide-deck
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SlideDeck } from "@/components/ui/slide-deck/component";

export function Example() {
  return (
    <SlideDeck
      slides={[
        { id: "one", title: "Surface Depth", badge: "01", visual: <div>Slide 1</div> },
        { id: "two", title: "Motion Curves", badge: "02", visual: <div>Slide 2</div> }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `slides` | `ReadonlyArray<{ id: string; title: string; subtitle?: string; badge?: string; visual: ReactNode }>` | — | Ordered collection of slides to display in the carousel. |
| `activeIndex` | `number` | — | Controlled zero-based index of the active slide. |
| `defaultIndex` | `number` | `0` | Initial uncontrolled slide index. |
| `onIndexChange` | `(idx: number) => void` | — | Callback fired when the active slide changes. |
| `loop` | `boolean` | `true` | Wraps navigation from the last slide back to the first and vice versa. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the carousel frame. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sd-bg` | `var(--card)` | Outer carousel card background. |
| `--sd-well-bg` | `color-mix(4% foreground in background)` | Recessed slide stage and dot rail surface. |
| `--sd-glider-bg` | `var(--foreground)` | Active spring-gliding dot pill color. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| swiping | Whether the user is actively swiping the track. |
| `data-index` | 0..N | Zero-based index of the current slide. |

- Supports pointer swipe-to-navigate with rubber-band edge resistance when loop is false.
- Keyboard ArrowLeft, ArrowRight, Home, and End keys navigate slides cleanly.

### Motion

- **Slide change via button, swipe, keyboard, or dot rail** — spring(stiffness: 360, damping: 32) track + 540ms arrival glass sheen + spring dot glider; spring + out(2). Reduced motion: instant integer track placement without sheen or chevron bounce.

### Fallback

Switches slides and repositions the active dot pill immediately without spring track motion, arrival sheen, or chevron bounce when reduced motion is active.
