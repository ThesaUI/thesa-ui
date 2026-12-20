# Native Picker

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/native-picker-dark.png">
  <img alt="Native Picker" src="../../assets/native-picker-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Native Picker

Styled native select primitive with an elevating sculpted well, luminous focus ring, springing chevron medallion, and full form support.

### Install

```bash
npx shadcn@latest add @thesa/native-picker
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { NativePicker } from "@/components/ui/native-picker/component";

export function Example() {
  return (
    <NativePicker
      label="Compute region"
      defaultValue="fra1"
      options={[
        { value: "iad1", label: "Washington, D.C. (iad1)" },
        { value: "fra1", label: "Frankfurt (fra1)" },
        { value: "sin1", label: "Singapore (sin1)" },
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `options` | `ReadonlyArray<{ value: string; label: string; disabled?: boolean }>` | — | Selectable option items. |
| `value` | `string?` | — | Controlled selected option value. |
| `defaultValue` | `string?` | — | Initial uncontrolled option value. |
| `onValueChange` | `((value: string) => void)?` | — | Called with the newly selected value or on form reset. |
| `label` | `ReactNode?` | — | Visible label associated with the native select. |
| `hint` | `ReactNode?` | — | Helper text linked via aria-describedby. |
| `error` | `ReactNode?` | — | Validation error message; marks invalid and triggers micro-shake. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | Control height scale; sets data-size. |
| `elevated` | `boolean?` | `false` | Visually activates the luminous focus ring without moving browser focus. |
| `name` | `string?` | — | Native form field name. |
| `required` | `boolean?` | `false` | Marks the native select as required. |
| `disabled` | `boolean?` | `false` | Disables selection and hover feedback. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the select well. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--np-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed resting surface color. |
| `--np-medallion-bg` | `color-mix(in srgb, var(--foreground) 7%, transparent)` | Chevron medallion capsule background. |
| `--np-radius` | `var(--radius-4)` | Corner radius of the select well. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| focused \| invalid \| disabled | Primary interaction state. |
| `data-size` | sm \| md \| lg | Active vertical scale. |
| `data-focused` | true \| false | Focused or elevated state. |

- Preserves 100% native select keyboard navigation, mobile OS pickers, fieldset disabled inheritance, and form reset.

### Motion

- **select focus or blur** — spring settle; spring(stiffness: 460, damping: 28, mass: 0.85). Reduced motion: instant focus ring and surface elevation.
- **hover or option value change** — 280ms; out(3). Reduced motion: static chevron medallion.
- **entering validation error state** — 340ms; out(2). Reduced motion: static destructive well and alert message.

### Fallback

Focus ring elevation and validation styles render immediately without spring lift or chevron medallion micro-bounce.
