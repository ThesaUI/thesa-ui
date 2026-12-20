# OTP Field

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/otp-field-dark.png">
  <img alt="OTP Field" src="../../assets/otp-field-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## OTP Field

Luminous key-tile OTP input with active scale-pop glow, auto-advance typing, staggered invalid wave-shake, and celebratory completion shimmer.

### Install

```bash
npx shadcn@latest add @thesa/otp-field
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { OtpField } from "@/components/ui/otp-field/component";

export function Example() {
  return (
    <OtpField
      length={6}
      name="passcode"
      onComplete={(code) => console.log(code)}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `length` | `number?` | `6` | Number of numeric key-tile slots (1 to 12). |
| `value` | `string?` | — | Controlled numeric string value. |
| `defaultValue` | `string?` | `""` | Initial uncontrolled code value. |
| `onValueChange` | `((value: string) => void)?` | — | Fired whenever the sanitized digit string changes. |
| `onComplete` | `((value: string) => void)?` | — | Fired once when all slots are filled. |
| `masked` | `boolean?` | `false` | Masks entered digits as monochrome dots. |
| `invalid` | `boolean?` | `false` | Applies destructive luminous glow and triggers a synchronized staggered wave-shake across all tiles. |
| `name` | `string?` | — | Hidden input name for native HTML form submission. |
| `disabled` | `boolean?` | `false` | Disables all digit inputs and hidden form field. |
| `activeSlot` | `number \| null?` | `null` | Visually highlights and scale-pops a slot without moving DOM focus. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the slots. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--otp-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Empty recessed tile surface. |
| `--otp-cap` | `var(--card)` | Elevated filled/focused tile surface. |
| `--otp-glow` | `color-mix(in srgb, var(--foreground) 34%, transparent)` | Luminous border aura on the active key-tile. |
| `--otp-slot-w` | `44px` | Width of each key-tile. |
| `--otp-slot-h` | `52px` | Height of each key-tile. |
| `--otp-radius` | `var(--radius-4)` | Corner radius of each tile. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| focused \| complete \| invalid \| disabled | Aggregate state of the verification group. |
| `data-complete` | true \| false | Whether every slot contains a digit. |
| `data-invalid` | true | Present when invalid is true. |
| `data-masked` | true | Present when masked is true. |

- Supports single-digit typing with smooth auto-advance, full clipboard paste, arrow/Home/End navigation, Backspace step-back, and native form submission via hidden input.

### Motion

- **slot focus or activeSlot change** — spring(stiffness: 480, damping: 22); spring. Reduced motion: instant elevated state with static caret.
- **digit entry or multi-digit paste** — spring(stiffness: 480, damping: 24); spring + stagger(40ms). Reduced motion: instant glyph render with no roll or stagger.
- **all slots filled** — 420-560ms; out(3) + stagger(42-52ms). Reduced motion: static success border glow without ripple or shimmer.
- **invalid becomes true** — 430ms; out(2) + stagger(32ms). Reduced motion: static destructive border glow without wave-shake.

### Fallback

Digits appear immediately inside elevated tiles without active scale-pop, staggered invalid wave-shake, or completion shimmer sweep.
