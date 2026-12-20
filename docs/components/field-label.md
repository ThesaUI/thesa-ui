# Field Label

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/field-label-dark.png">
  <img alt="Field Label" src="../../assets/field-label-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Field Label

Standalone accessible label primitive with subtle hover or active lift, glowing indicator dot, and sculpted monospace optional or badge pills.

### Install

```bash
npx shadcn@latest add @thesa/field-label
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { FieldLabel } from "@/components/ui/field-label/component";

export function Example() {
  return (
    <FieldLabel htmlFor="api-token" required badge="AES-256">
      Signing secret
    </FieldLabel>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `htmlFor` | `string?` | — | ID of the associated native form control. |
| `children` | `ReactNode` | — | Label text content. |
| `required` | `boolean?` | `false` | Shows a glowing required indicator dot. |
| `optional` | `boolean?` | `false` | Shows a sculpted monospace Optional pill when not required. |
| `badge` | `string?` | — | Optional monospace metadata badge pill. |
| `active` | `boolean?` | `false` | Elevates the label and illuminates the active indicator dot. |
| `disabled` | `boolean?` | `false` | Dims the label and suppresses hover lift. |
| `size` | `"sm" \| "md"?` | `"md"` | Typography scale; sets data-size. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the label. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--fl-dot-required` | `var(--destructive)` | Color of the required indicator dot. |
| `--fl-dot-active` | `var(--foreground)` | Color of the active indicator dot. |
| `--fl-pill-bg` | `var(--surface-ghost)` | Background fill of the optional pill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| active \| disabled | Primary interaction state. |
| `data-size` | sm \| md | Active typography scale. |
| `data-active` | true \| false | Whether the associated control is active. |

- Pairs directly with native inputs or custom controls via htmlFor.

### Motion

- **pointer hover or active state change** — spring settle; spring(stiffness: 480, damping: 28, mass: 0.8). Reduced motion: instant color transition with no vertical translation.
- **required or active indicator dot appearing** — spring settle; spring(stiffness: 520, damping: 22, mass: 0.75). Reduced motion: static indicator dot without scale entrance.

### Fallback

Active text contrast, indicator dot, and monospace pills render statically without spring lift.
