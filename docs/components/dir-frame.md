# Direction Frame

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/dir-frame-dark.png">
  <img alt="Direction Frame" src="../../assets/dir-frame-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Direction Frame

Interactive LTR/RTL direction wrapper with a spring-gliding capsule toggle, logical CSS flow propagation, and directional content flip.

### Install

```bash
npx shadcn@latest add @thesa/dir-frame
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { DirFrame } from "@/components/ui/dir-frame/component";

export function Example() {
  return (
    <DirFrame label="Locale Preview">
      <p>Logical margin-inline and text-align: start adapt automatically.</p>
    </DirFrame>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `dir` | `"ltr" \| "rtl"` | — | Controlled text direction applied to the inner frame. |
| `defaultDir` | `"ltr" \| "rtl"` | `"ltr"` | Initial uncontrolled text direction. |
| `onDirChange` | `(dir: "ltr" \| "rtl") => void` | — | Callback fired when direction toggles between LTR and RTL. |
| `showToggle` | `boolean` | `true` | Renders the sculpted gliding LTR/RTL capsule switcher in the frame header. |
| `label` | `string` | — | Optional header label aligned with logical text flow. |
| `children` | `ReactNode` | — | Content rendered inside the directional container. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the frame. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--df-bg` | `var(--card)` | Outer elevated frame surface. |
| `--df-well-bg` | `color-mix(4.5% foreground in background)` | Recessed body well and toggle track background. |
| `--df-glider-bg` | `var(--foreground)` | Active gliding capsule fill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-dir` | ltr \| rtl | Active text direction. |
| `data-state` | ltr \| rtl | Public state mirroring the active direction. |

- Keeps the LTR/RTL toggle track physically LTR so buttons stay anchored under the pointer while toggling.
- Propagates native HTML dir="ltr" | "rtl" to the content well for authentic bidirectional layout testing.

### Motion

- **LTR/RTL toggle click** — spring(stiffness: 460, damping: 28) glider + 240ms directional content slide; spring + out(3). Reduced motion: instant integer glider placement and static direction swap.

### Fallback

Places the active LTR/RTL toggle pill and switches content direction immediately without spring glides or horizontal flip transitions when reduced motion is active.
