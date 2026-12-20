# Form Field

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/form-field-dark.png">
  <img alt="Form Field" src="../../assets/form-field-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Form Field

Accessible form field wrapper with focus-within illumination, animated error or success feedback, and coordinated aria-describedby hints.

### Install

```bash
npx shadcn@latest add @thesa/form-field
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { FormField } from "@/components/ui/form-field/component";

export function Example() {
  return (
    <FormField
      label="Deployment slug"
      htmlFor="deploy-slug"
      description="Lowercase letters, numbers, and hyphens."
      required
    >
      <input id="deploy-slug" placeholder="north-edge" />
    </FormField>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode?` | — | Visible field label associated with the control via htmlFor. |
| `htmlFor` | `string?` | — | Explicit input id linked to the label and aria-describedby hints. |
| `description` | `ReactNode?` | — | Supporting helper copy wired to aria-describedby. |
| `error` | `ReactNode?` | — | Validation error message; triggers alert role and subtle horizontal micro-shake. |
| `success` | `ReactNode?` | — | Positive confirmation message shown when no error is active. |
| `required` | `boolean?` | `false` | Displays a luminous required indicator dot next to the label. |
| `optional` | `boolean?` | `false` | Displays a sculpted monospace Optional pill when not required. |
| `disabled` | `boolean?` | `false` | Dims the wrapper and suppresses focus illumination. |
| `elevated` | `boolean?` | `false` | Visually activates the illuminated wrapper state without moving DOM focus. |
| `children` | `ReactNode` | — | Wrapped input or custom form control. |
| `effect` | `ReactNode?` | — | Optional background decorative layer rendered behind the field frame. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ff-surface-active` | `color-mix(in srgb, var(--foreground) 3.5%, var(--card))` | Illuminated wrapper background on focus-within. |
| `--ff-ring-aura` | `color-mix(in srgb, var(--foreground) 9%, transparent)` | Soft outer halo around the active wrapper. |
| `--ff-radius` | `var(--radius-5)` | Corner radius of the field wrapper. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| focused \| invalid \| valid \| disabled | Primary visual state of the field wrapper. |
| `data-focused` | true \| false | Focus-within or elevated state. |
| `data-invalid` | true \| false | Error validation state. |
| `data-valid` | true \| false | Success confirmation state. |

- Automatically wires description and message ids to aria-describedby when wrapping a native HTML input element.

### Motion

- **focus entering or leaving the wrapped control** — spring settle; spring(stiffness: 460, damping: 28, mass: 0.8). Reduced motion: instant illuminated frame and label color change.
- **error or success message appearing** — 220ms; out(3). Reduced motion: message renders immediately at resting opacity.
- **entering validation error state** — 340ms; out(2). Reduced motion: static destructive frame and alert message without shake.

### Fallback

Focus-within wrapper elevation and validation messages appear immediately without spring lift or horizontal micro-shake.
