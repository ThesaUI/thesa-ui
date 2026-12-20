# Lightbox Frame

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/lightbox-frame-dark.png">
  <img alt="Lightbox Frame" src="../../assets/lightbox-frame-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Lightbox Frame

Cinema-grade specimen lightbox with spring aperture reveal, diagonal glass sheen, directional cross-slide, tactile nav pills, and gliding indicator bar.

### Install

```bash
npx shadcn@latest add @thesa/lightbox-frame
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { LightboxFrame } from "@/components/ui/lightbox-frame/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <LightboxFrame
      open={open}
      onOpenChange={setOpen}
      slides={[{ id: "a", title: "Specimen A", visual: <div /> }]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `slides` | `ReadonlyArray<{ id: string; title: string; caption?: string; aspect?: string; visual: ReactNode }>` | — | Slides to browse; visual is any rendered content. |
| `activeIndex` | `number?` | — | Controlled active slide index. |
| `defaultIndex` | `number?` | `0` | Initial slide when uncontrolled. |
| `onIndexChange` | `((index: number) => void)?` | — | Called when the active slide changes. |
| `open` | `boolean?` | `false` | Whether the lightbox dialog is open. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called when the lightbox requests to close. |
| `inlinePreview` | `boolean?` | `false` | Renders a framed in-page carousel instead of a top-layer dialog. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the frame content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--lf-surface` | `var(--card)` | Frame surface. |
| `--lf-glass` | `color-mix(78% card in transparent)` | Frosted fill for pills and caption. |
| `--lf-sheen` | `linear-gradient(...)` | Diagonal glass sheen sweep on aperture reveal and slide switch. |
| `--lf-indicator-thumb` | `var(--foreground)` | Luminous gliding active indicator pill fill. |
| `--lf-radius` | `var(--radius-dialog)` | Frame corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Current visibility. |
| `data-preview` | inline | Present when rendered as an in-page carousel. |

- ArrowLeft and ArrowRight step through slides; indicator dots jump directly to any slide; Escape closes the dialog and returns focus to the opener.
- Slide visuals are caller supplied, so the frame works for images, charts or live components.

### Motion

- **open** — spring(320, 25) + 740ms arrival glass sheen; spring / outCubic. Reduced motion: frame appears immediately without sheen sweep.
- **active slide change** — 380ms cross-slide + 740ms diagonal glass sheen + 320ms caption rise; out(4) / outCubic / out(3). Reduced motion: slides and captions swap instantly.
- **indicator pill select & nav button click** — spring(420, 28) thumb glide / spring(520, 22) nav bounce; spring. Reduced motion: indicator jumps immediately with no nav bounce.

### Fallback

Opens and changes slides instantaneously with static indicator state and no sheen or spring motion when reduced motion is preferred.
