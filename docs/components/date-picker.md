# Date Picker

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/date-picker-dark.png">
  <img alt="Date Picker" src="../../assets/date-picker-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Date Picker

Sculpted calendar date selector with floating or inline preview card, directional month slide, pixel-crisp gliding active tile, and Today pill.

### Install

```bash
npx shadcn@latest add @thesa/date-picker
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { DatePicker } from "@/components/ui/date-picker/component";

export function Example() {
  return (
    <DatePicker
      label="Release date"
      defaultValue="2026-10-18"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string?` | — | Controlled selected date in ISO YYYY-MM-DD format. |
| `defaultValue` | `string?` | `""` | Initial ISO YYYY-MM-DD date when uncontrolled. |
| `onValueChange` | `((iso: string) => void)?` | — | Called with the next ISO YYYY-MM-DD date string on selection or reset. |
| `label` | `ReactNode?` | — | Visible field label linked to the trigger button. |
| `placeholder` | `string?` | `"Select a date"` | Placeholder text shown when no date is selected. |
| `minDate` | `string?` | — | Minimum selectable ISO YYYY-MM-DD date. |
| `maxDate` | `string?` | — | Maximum selectable ISO YYYY-MM-DD date. |
| `inlinePreview` | `boolean?` | `false` | Renders a framed inline calendar card instead of a floating popover. |
| `name` | `string?` | — | Hidden input name for native HTML form submission. |
| `disabled` | `boolean?` | `false` | Disables opening and date selection. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered inside the trigger capsule. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--dp-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed trigger capsule background. |
| `--dp-panel-bg` | `color-mix(in srgb, var(--card) 96%, var(--foreground))` | Floating or inline calendar surface. |
| `--dp-active-bg` | `var(--foreground)` | Gliding selected date tile fill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | true \| false | Whether the calendar is currently open. |
| `data-inline` | true \| false | Whether the calendar renders inline. |
| `data-filled` | true \| false | Whether a date is currently selected. |

- Uses integer pixel positioning for the gliding active tile to prevent subpixel blur or border-radius distortion.
- Includes a hidden input element for native HTML form submission and reset.

### Motion

- **opening or closing the calendar popover** — spring settle / 130ms exit; spring(stiffness: 480, damping: 28, mass: 0.82). Reduced motion: instant popover mount and unmount without transform motion.
- **navigating previous or next month** — 220ms; out(3). Reduced motion: instant month grid swap without horizontal slide.
- **selecting a date within the calendar grid** — spring settle; spring(stiffness: 480, damping: 30, mass: 0.85). Reduced motion: instant tile placement without glide.

### Fallback

Calendar popover, month navigation, and selected date highlight snap cleanly without spring or slide motion.
