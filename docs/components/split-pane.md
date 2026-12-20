# Split Pane

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/split-pane-dark.png">
  <img alt="Split Pane" src="../../assets/split-pane-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Split Pane

Interactive resizable split panels with a floating sculpted pill grip handle, pointer-capture dragging, and full keyboard navigation.

### Install

```bash
npx shadcn@latest add @thesa/split-pane
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SplitPane } from "@/components/ui/split-pane/component";

export function Example() {
  return (
    <SplitPane
      defaultSplit={45}
      first={<div>Inspector</div>}
      second={<div>Canvas</div>}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `direction` | `"horizontal" \| "vertical"` | `"horizontal"` | Split axis for the two sculpted panels. |
| `defaultSplit` | `number` | `50` | Initial uncontrolled split percentage for the first panel. |
| `minSplit` | `number` | `25` | Minimum split percentage for the first panel. |
| `maxSplit` | `number` | `75` | Maximum split percentage for the first panel. |
| `value` | `number` | — | Controlled split percentage. |
| `onSplitChange` | `(pct: number) => void` | — | Callback fired whenever the split percentage changes. |
| `first` | `ReactNode` | — | Content rendered inside the first panel. |
| `second` | `ReactNode` | — | Content rendered inside the second panel. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the split tray. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sp-tray-bg` | `color-mix(3.5% foreground in background)` | Outer recessed split-pane tray background. |
| `--sp-panel-bg` | `var(--card)` | Elevated panel surface color. |
| `--sp-handle-bg` | `color-mix(14% foreground in card)` | Floating pill grip handle fill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-direction` | horizontal \| vertical | Split layout direction. |
| `data-state` | idle \| hovered \| dragging | Interaction state of the grip handle. |
| `data-dragging` | true \| false | Whether the handle is actively being dragged. |

- Supports Arrow keys (2% step, Shift+Arrow for 10%), Home, End, and Enter or double-click to reset to defaultSplit.
- Emits WAI-ARIA Window Splitter attributes (role="separator", aria-valuenow, aria-valuemin, aria-valuemax).

### Motion

- **Grip hover, pointer drag, or double-click reset** — 120ms handle expansion / spring(stiffness: 500, damping: 24) reset pulse; var(--ease-out) / spring. Reduced motion: instant resize and static handle without scale pulse.

### Fallback

Resizes panels immediately via pointer or keyboard without spring handle bounce or flex-basis transitions when reduced motion is active.
