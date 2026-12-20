# Input Cluster

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/input-cluster-dark.png">
  <img alt="Input Cluster" src="../../assets/input-cluster-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Input Cluster

Composite input well with nested tonal prefix, suffix, and shimmering action capsules, luminous focus ring, and native form support.

### Install

```bash
npx shadcn@latest add @thesa/input-cluster
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { InputCluster } from "@/components/ui/input-cluster/component";

export function Example() {
  return (
    <InputCluster
      label="Custom domain"
      prefix="https://"
      suffix=".thesa.app"
      actionLabel="Verify"
      placeholder="north-edge"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string?` | — | Controlled input string value. |
| `defaultValue` | `string?` | — | Initial uncontrolled input value. |
| `onValueChange` | `((value: string) => void)?` | — | Called with the next string value on change or form reset. |
| `placeholder` | `string?` | — | Placeholder text inside the input. |
| `label` | `ReactNode?` | — | Visible label associated with the native input. |
| `error` | `ReactNode?` | — | Validation error message; marks invalid and triggers micro-shake. |
| `prefix` | `ReactNode?` | — | Leading nested tonal capsule inside the recessed well. |
| `suffix` | `ReactNode?` | — | Trailing nested tonal capsule inside the recessed well. |
| `actionLabel` | `string?` | — | Label for the nested tactile action button capsule. |
| `onAction` | `(() => void)?` | — | Callback fired when the action capsule is clicked. |
| `elevated` | `boolean?` | `false` | Visually activates the luminous focus ring without moving browser focus. |
| `name` | `string?` | — | Native form field name. |
| `disabled` | `boolean?` | `false` | Disables the input and action capsule. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the well. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ic-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed resting well color. |
| `--ic-capsule-bg` | `color-mix(in srgb, var(--foreground) 7%, var(--background))` | Nested prefix/suffix capsule surface. |
| `--ic-radius` | `var(--radius-5)` | Outer well corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| focused \| invalid \| disabled | Primary interaction state. |
| `data-focused` | true \| false | Focused or elevated state. |
| `data-invalid` | true \| false | Validation error state. |

- Uses nested tonal capsules instead of vertical divider lines and supports native form submission and reset.

### Motion

- **input focus or elevated state** — spring settle; spring(stiffness: 460, damping: 28, mass: 0.85). Reduced motion: instant luminous focus ring with no vertical lift.
- **action capsule pointer press** — spring settle; spring(stiffness: 560, damping: 24, mass: 0.7). Reduced motion: no scale detent on pointer down.
- **entering validation error state** — 340ms; out(2). Reduced motion: static destructive well and alert message.

### Fallback

Luminous focus ring, elevated well, and invalid styling snap cleanly without spring lift, press detent, or error micro-shake.
