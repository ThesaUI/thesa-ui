# Step Wizard

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/step-wizard-dark.png">
  <img alt="Step Wizard" src="../../assets/step-wizard-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Step Wizard

Multi-step workflow card with shimmer capsule connectors, createDrawable checkmarks, 4-star medallion bursts, directional slides, and completion starlight.

### Install

```bash
npx shadcn@latest add @thesa/step-wizard
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { StepWizard } from "@/components/ui/step-wizard/component";

export function Example() {
  return (
    <StepWizard
      completeLabel="Launch"
      steps={[
        { id: "region", title: "Region", content: <p>Select primary edge region.</p> },
        { id: "review", title: "Review", content: <p>Confirm deployment policy.</p> }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `steps` | `ReadonlyArray<{ id: string; title: string; subtitle?: string; content: ReactNode }>` | — | Ordered step definitions with titles, optional subtitles, and body content. |
| `activeStep` | `number` | — | Controlled zero-based active step index. |
| `defaultStep` | `number` | `0` | Initial uncontrolled step index. |
| `onStepChange` | `(idx: number) => void` | — | Callback fired when navigating to a different step. |
| `onComplete` | `() => void` | — | Callback fired when the final completion action is pressed. |
| `completeLabel` | `string` | `"Complete"` | Label for the primary button on the final step. |
| `ariaLabel` | `string` | — | Accessible label for the workflow region. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the workflow card. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--wizard-card-bg` | `var(--card)` | Outer elevated workflow card surface. |
| `--wizard-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed top stepper header well. |
| `--wizard-connector-fill` | `luminous emerald capsule gradient` | Completed connector bar fill. |
| `--wizard-stage-bg` | `color-mix(3.2% foreground in transparent)` | Soft recessed step content stage. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | active \| completed | Overall completion state of the wizard. |
| `data-step` | number | Zero-based index of the current step. |
| `data-completed` | true \| false | Whether the final completion action was triggered. |

- Uses recessed tonal surfaces rather than horizontal divider lines between header, stage, and footer.
- Ambient connector shimmer automatically pauses when offscreen or when the browser tab is hidden.

### Motion

- **Step index change** — spring(stiffness: 400, damping: 29) + capsule connector fill + createDrawable checkmark + 4-star medallion burst; spring + out(3). Reduced motion: instant connector fill and direct content swap without sparkles.
- **Filled capsule connector ambient shimmer** — 1650ms looping luminous sheen; inOut(2). Reduced motion: static filled capsule with sheen hidden.
- **Final step completion** — 600ms multi-tone 4-point starlight burst + CTA hover shimmer; out(3). Reduced motion: marks workflow complete without particle sparks.

### Fallback

Switches steps and fills connectors immediately without flowing shimmer, directional slide transitions, checkmark draws, or starlight bursts when reduced motion is active.
