# Password Field

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/password-field-dark.png">
  <img alt="Password Field" src="../../assets/password-field-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Password Field

Sculpted password input with animated eye-slash reveal toggle, luminous focus ring, error micro-shake, and 4-segment strength gauge with sparkle pop.

### Install

```bash
npx shadcn@latest add @thesa/password-field
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { PasswordField } from "@/components/ui/password-field/component";

export function Example() {
  return (
    <PasswordField
      label="Account passphrase"
      placeholder="Enter a strong passphrase"
      showStrength
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string?` | — | Controlled password string. |
| `defaultValue` | `string?` | — | Initial password value when uncontrolled. |
| `onValueChange` | `((value: string) => void)?` | — | Called with the updated password value on change or form reset. |
| `label` | `ReactNode?` | — | Visible field label associated with the native password input. |
| `hint` | `ReactNode?` | — | Helper text linked via aria-describedby. |
| `error` | `ReactNode?` | — | Validation message that activates destructive styling and micro-shake. |
| `showStrength` | `boolean?` | `true` | Displays the 4-segment luminous strength gauge below the field. |
| `revealed` | `boolean?` | — | Controlled visibility toggle state. |
| `defaultRevealed` | `boolean?` | `false` | Initial reveal state when uncontrolled. |
| `onRevealedChange` | `((revealed: boolean) => void)?` | — | Called when visibility is toggled. |
| `elevated` | `boolean?` | `false` | Visually activates focus ring and elevation without stealing browser focus. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the input inside the well. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--pf-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed input well background. |
| `--pf-elevated` | `var(--card)` | Elevated focused surface background. |
| `--pf-ring-aura` | `color-mix(in srgb, var(--foreground) 14%, transparent)` | Outer luminous focus ring halo. |
| `--pf-strength-fill` | `var(--muted-foreground)` | Active strength segment fill color. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| filled \| focused \| invalid | Current input state. |
| `data-strength` | idle \| weak \| fair \| strong \| fortified | Evaluated password strength tier. |
| `data-revealed` | true \| false | Whether plaintext is currently visible. |
| `data-disabled` | true \| false | Disabled or inherited from fieldset. |

- Uses native <input type="password"|"text"> with full form validation, reset, and fieldset disabled support.

### Motion

- **visibility toggle click** — 220ms draw + spring bounce; out(3) + spring(stiffness: 540, damping: 20, mass: 0.78). Reduced motion: instant eye-slash toggle without stroke draw or bounce.
- **password strength segment change** — spring settle + 520ms sheen; spring(stiffness: 430, damping: 28, mass: 0.82). Reduced motion: instant segment fills and tone labels with no shimmer or sparks.
- **entering validation error state** — 360ms; out(2). Reduced motion: static destructive border and ring without horizontal shake.

### Fallback

Focus ring, visibility slash, 4-segment strength bar, and error styling update cleanly without spring or sparkle motion.
