# Copy Trigger

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/copy-trigger-dark.png">
  <img alt="Copy Trigger" src="../../assets/copy-trigger-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Copy Trigger

Sculpted clipboard button with copy-to-checkmark stroke morph, 4-point starlight particle burst, and floating Copied badge pill.

### Install

```bash
npx shadcn@latest add @thesa/copy-trigger
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { CopyTrigger } from "@/components/ui/copy-trigger/component";

export function Example() {
  return (
    <CopyTrigger value="pnpm add @thesa/core" label="Copy" copiedLabel="Copied" />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string` | — | Text payload written to the clipboard on activation. |
| `timeout` | `number` | `1800` | Duration in milliseconds before reverting from copied back to idle. |
| `onCopied` | `() => void` | — | Callback invoked when copy confirmation activates. |
| `copied` | `boolean` | — | Optional controlled copied state override. |
| `label` | `string` | — | Optional resting text label; omit for compact icon-only mode. |
| `copiedLabel` | `string` | `"Copied"` | Confirmation text shown in the floating badge pill, rolled inline, and announced while copied. |
| `variant` | `"outline" \| "surface" \| "ghost"` | `"outline"` | Sculpted capsule surface preset. |
| `size` | `"sm" \| "md"` | `"md"` | Touch-safe size preset (32px or 36px). |
| `effect` | `ReactNode` | — | Optional decorative layer mounted beneath the icon and label. |
| `ref` | `Ref<HTMLButtonElement>` | — | Forwarded reference to the underlying button element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--thesa-copy-trigger-radius` | — | Sets the radius. |
| `--thesa-copy-trigger-bg` | — | Sets the bg. |
| `--thesa-copy-trigger-fg` | — | Sets the fg. |
| `--thesa-copy-trigger-border` | — | Sets the border. |
| `--thesa-copy-trigger-shadow` | — | Sets the shadow. |
| `--thesa-copy-trigger-success` | — | Sets the success. |
| `--thesa-copy-trigger-spark` | — | Sets the spark. |
| `--thesa-copy-trigger-badge-bg` | — | Sets the badge bg. |
| `--thesa-copy-trigger-badge-fg` | — | Sets the badge fg. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | — | Reflects the state. |
| `data-copied` | — | Reflects the copied. |
| `data-variant` | — | Reflects the variant. |
| `data-size` | — | Reflects the size. |
| `data-icon-only` | — | Reflects the icon only. |

- Guards navigator.clipboard.writeText for SSR and non-secure contexts while preserving confirmation feedback.
- Floating confirmation badge pill is absolutely anchored above the trigger so it settles cleanly without layout shift.
- Radiates four 4-point SVG starlight sparks around the checkmark on copy confirmation.

### Motion

- **pointerenter / pointerleave** — 180ms tonal hover lift; outCubic. Reduced motion: Skips hover lift transform.
- **copied=true** — 160ms icon morph / 280ms checkmark draw / 500ms 4-star burst / spring floating badge; inQuad / spring / out(3) / outExpo. Reduced motion: Swaps icon, label, and static floating badge immediately without star burst or vertical roll.
- **pointerdown / pointerup / keydown** — 75ms detent, spring release; spring(stiffness: 540, damping: 24, mass: 0.78). Reduced motion: Skips press scale spring.

### Fallback

Swaps clipboard icon, inline label, and floating confirmation pill immediately with polite aria-live feedback under reduced motion.
