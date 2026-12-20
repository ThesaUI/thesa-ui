# Time Picker

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/time-picker-dark.png">
  <img alt="Time Picker" src="../../assets/time-picker-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Time Picker

Precision sculpted hour, minute, and period selector with vertical odometer digit rolls, tactile spring keys, and a gliding AM/PM capsule.

### Install

```bash
npx shadcn@latest add @thesa/time-picker
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { TimePicker } from "@/components/ui/time-picker/component";

export function Example() {
  return <TimePicker label="Standup" defaultValue="09:30" format="12h" minuteStep={5} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string` | — | Controlled time string in 24h HH:MM or 12h HH:MM AM/PM format. |
| `defaultValue` | `string` | `"09:30"` | Initial uncontrolled time and native form reset target. |
| `onValueChange` | `(value: string) => void` | — | Callback fired with canonical 24-hour HH:MM string whenever time changes. |
| `format` | `"12h" \| "24h"` | `"12h"` | Clock display mode; 12h displays the gliding AM/PM period toggle. |
| `minuteStep` | `number` | `1` | Minute increment interval between 1 and 30. |
| `label` | `string` | — | Visible label paired with a live monospace readout badge. |
| `name` | `string` | — | Field name submitted via the hidden native input. |
| `disabled` | `boolean` | `false` | Disables pointer and keyboard interaction. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the time capsule. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--tp-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed outer capsule tray surface. |
| `--tp-key-bg` | `var(--card)` | Elevated stepper button and readout tile surface. |
| `--tp-pill-bg` | `color-mix(12% foreground in card)` | Gliding active AM/PM capsule fill. |
| `--tp-ring` | `color-mix(58% foreground in transparent)` | Soft pulse ring highlight on button press. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| disabled | Operational state of the time selector. |
| `data-format` | 12h \| 24h | Active clock format. |
| `data-period` | AM \| PM | Active meridiem when format is 12h. |
| `data-value` | HH:MM | Canonical 24-hour time string. |

- Both Hour and Minute readouts implement role="spinbutton" with ArrowUp, ArrowDown, Shift+Arrow, PageUp, PageDown, Home, and End.
- Submits canonical 24-hour HH:MM via a hidden native input and resets cleanly on ancestor form reset.

### Motion

- **Hour or minute step change** — spring(stiffness: 490, damping: 27) / 180ms ghost exit; spring + out(3). Reduced motion: instant digit update with no vertical travel.
- **Increment or decrement button tap** — 65ms detent / 360ms pulse ring; outQuad + spring(stiffness: 520, damping: 22). Reduced motion: no button scale bounce or expanding ring.
- **AM/PM period switch** — spring(stiffness: 460, damping: 28); spring. Reduced motion: instant capsule snap to active period.

### Fallback

Updates hours, minutes, and AM/PM selection immediately without odometer roll, ring flash, or spring capsule glide when reduced motion is active.
