# Month Grid

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/month-grid-dark.png">
  <img alt="Month Grid" src="../../assets/month-grid-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Month Grid

Standalone inline calendar card with directional month slide, integer gliding active date tile, luminous range bridge, and Today pill.

### Install

```bash
npx shadcn@latest add @thesa/month-grid
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { MonthGrid } from "@/components/ui/month-grid/component";

export function Example() {
  return <MonthGrid mode="range" defaultRange={["2026-10-10", "2026-10-18"]} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `mode` | `"single" \| "range"?` | `"single"` | Selection mode for single dates or start/end ranges. |
| `value` | `string?` | — | Controlled ISO date string (YYYY-MM-DD) in single mode. |
| `defaultValue` | `string?` | — | Initial uncontrolled ISO date string. |
| `rangeValue` | `[string \| null, string \| null]?` | — | Controlled start and end ISO tuple in range mode. |
| `defaultRange` | `[string \| null, string \| null]?` | — | Initial uncontrolled ISO range tuple. |
| `onValueChange` | `((iso: string) => void)?` | — | Called when a date is chosen in single mode. |
| `onRangeChange` | `((range: [string \| null, string \| null]) => void)?` | — | Called when range endpoints update in range mode. |
| `defaultMonth` | `string?` | — | Initial visible month (YYYY-MM or YYYY-MM-DD). |
| `disabled` | `boolean?` | `false` | Disables date selection and month navigation. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the calendar card. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--mg-card` | `var(--card)` | Calendar card background surface. |
| `--mg-active-bg` | `var(--foreground)` | Active gliding tile fill. |
| `--mg-range-bg` | `color-mix(in srgb, var(--foreground) 10%, transparent)` | Soft tonal bridge fill for in-range days. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-mode` | single \| range | Current date selection mode. |
| `data-state` | idle \| disabled | Interactive availability state. |

- Positions the gliding active tile with integer offsetLeft/offsetTop coordinates and exact pixel dimensions without scaleX warping.

### Motion

- **selecting a new day** — spring settle; spring(stiffness: 480, damping: 30, mass: 0.8). Reduced motion: active tile snaps immediately with no spring glide.
- **navigating to previous or next month** — 210ms; out(3). Reduced motion: month grid swaps immediately without horizontal slide.

### Fallback

Month navigation and selected date or range tiles update instantaneously without directional slide or spring glide.
