# Step Track

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/step-track-dark.png">
  <img alt="Step Track" src="../../assets/step-track-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Step Track

Circular step medallions joined by shimmering capsule rails, mini starlight completion bursts, animated checkmarks, and an active glow halo.

### Install

```bash
npx shadcn@latest add @thesa/step-track
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { StepTrack } from "@/components/ui/step-track/component";

const steps = [
  { id: "spec", title: "Spec" },
  { id: "build", title: "Build" },
  { id: "verify", title: "Verify" },
  { id: "ship", title: "Ship" }
];

export function Example() {
  const [active, setActive] = useState(1);
  return <StepTrack steps={steps} activeStep={active} onStepSelect={setActive} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `steps` | `ReadonlyArray<{ id: string; title: string; description?: string; status?: "upcoming" \| "current" \| "complete" \| "error" }>` | — | Ordered step definitions. |
| `activeStep` | `number?` | `0` | 0-indexed current step used when an item omits an explicit status. |
| `orientation` | `"horizontal" \| "vertical"?` | `"horizontal"` | Layout axis for step medallions and capsule connectors. |
| `onStepSelect` | `(index: number) => void?` | — | When provided, makes each step medallion an interactive button with tactile hover lift. |
| `ariaLabel` | `string?` | `"Progress steps"` | Accessible label for the navigation landmark. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the track. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--step-track-node-size` | `32px` | Diameter of each circular step medallion. |
| `--step-track-complete-bg` | `var(--foreground)` | Inverted fill color of completed medallions. |
| `--step-track-rail-active` | `var(--foreground)` | Fill color of completed capsule connectors. |
| `--step-track-shine` | `hsl(0 0% 100% / 0.72)` | Flowing luminous shimmer beam inside completed rails. |
| `--step-track-halo` | `color-mix(34% foreground in transparent)` | Glow halo color on the active step and completion burst ring. |
| `--step-track-rail-muted` | `color-mix(8% foreground in background)` | Recessed track surface for pending capsule connectors. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-orientation` | horizontal \| vertical | Axis of the progress track. |
| `data-state` | active \| complete \| error | Overall status derived from step items. |
| `data-active-step` | number | Current 0-indexed active step. |

- Explicit item status overrides activeStep, allowing inline error or completed indicators in any order.
- Completed capsule connectors stream a GPU-translated luminous sheen that pauses automatically offscreen or when the tab is hidden.

### Motion

- **step status transitions to complete** — 300ms stroke draw + 480ms starlight burst + spring(stiffness: 520, damping: 21); outCubic + out(3) + spring. Reduced motion: instant static checkmark medallion with no particle burst.
- **adjacent step completes or reverts + continuous completed rail shimmer** — spring(stiffness: 360, damping: 28) + 2100ms flowing sheen loop; spring + inOut(2). Reduced motion: instant scaleX/scaleY toggle with shimmer paused.
- **active current step halo + selectable step hover or press** — 2400ms halo breathe + spring(stiffness: 500, damping: 24); inOut(2) + spring. Reduced motion: static subtle halo and surface hover without vertical lift.

### Fallback

With reduced motion enabled, completed capsule connectors and checkmarks render immediately without shimmer flow, starlight burst, or active halo pulse.
