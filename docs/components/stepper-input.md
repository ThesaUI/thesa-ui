# Stepper Input

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/stepper-input-dark.png">
  <img alt="Stepper Input" src="../../assets/stepper-input-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Stepper Input

Tactile numeric stepper with slot-machine odometer digit roll, luminous key pulse rings, rubber-band bound shake, and native form reset.

### Install

```bash
npx shadcn@latest add @thesa/stepper-input
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { StepperInput } from "@/components/ui/stepper-input/component";

export function Example() {
  return (
    <StepperInput label="Aperture" defaultValue={2.8} min={1.4} max={16} step={0.2} unit="f" />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `number` | — | Controlled numeric value. |
| `defaultValue` | `number` | `0` | Initial uncontrolled value and native form reset target. |
| `min` | `number` | `-Infinity` | Lower numeric boundary. |
| `max` | `number` | `Infinity` | Upper numeric boundary. |
| `step` | `number` | `1` | Increment and decrement interval. |
| `unit` | `string` | — | Optional monospace unit suffix displayed beside the value. |
| `label` | `string` | — | Visible label associated with the spinbutton. |
| `onValueChange` | `(value: number) => void` | — | Callback fired whenever the numeric value changes. |
| `name` | `string` | — | Field name submitted via the hidden native input. |
| `disabled` | `boolean` | `false` | Disables pointer and keyboard interaction. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the capsule controller. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--stepper-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed capsule tray surface. |
| `--stepper-key-bg` | `var(--card)` | Elevated decrement/increment key surface. |
| `--stepper-glow` | `color-mix(42% foreground in transparent)` | Luminous pulse ring aura around active +/- keys. |
| `--stepper-radius` | `var(--radius-4)` | Outer capsule corner radius. |
| `--stepper-key-radius` | `var(--radius-3)` | Concentric inner key corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| boundary \| disabled | Current operational state of the capsule. |
| `data-boundary` | min \| max | Set briefly when a step attempt hits a clamped bound. |
| `data-at-min` | true \| false | Indicates value equals min. |
| `data-at-max` | true \| false | Indicates value equals max. |

- Supports ArrowUp, ArrowDown, Shift+Arrow (10x step), PageUp, PageDown, Home, and End on the spinbutton readout.
- Submits via a hidden native input and restores defaultValue on ancestor form reset.

### Motion

- **Value increment or decrement** — spring(stiffness: 500, damping: 28) / 185ms ghost exit; spring + out(3). Reduced motion: instant value replacement without vertical slot-machine roll.
- **Key button hover, press, and step pulse** — 68ms detent / 380ms concentric glow ring; outQuad + spring(stiffness: 540, damping: 22). Reduced motion: no scale transform or expanding glow ring.
- **Step attempt at min or max boundary** — 360ms; out(2). Reduced motion: static tonal boundary state without shake.

### Fallback

Updates numeric readout immediately without odometer slot roll, luminous key pulse rings, or boundary shake when reduced motion is active.
