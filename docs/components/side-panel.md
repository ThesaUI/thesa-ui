# Side Panel

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/side-panel-dark.png">
  <img alt="Side Panel" src="../../assets/side-panel-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Side Panel

Detached floating drawer with fast ease-out slide-in, blurred backdrop fade, clean sculpted elevation, staggered sections, and rotating close pill.

### Install

```bash
npx shadcn@latest add @thesa/side-panel
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { SidePanel } from "@/components/ui/side-panel/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <SidePanel
      open={open}
      onOpenChange={setOpen}
      side="right"
      title="Deployment settings"
      description="Configure region routing and build hooks."
    >
      <p>Panel body content.</p>
    </SidePanel>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | — | Controls whether the floating side panel is open. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called when dismissal is requested via backdrop, Escape, or close pill. |
| `side` | `"right" \| "left" \| "bottom"?` | `"right"` | Viewport edge from which the detached drawer slides in. |
| `title` | `string` | — | Heading rendered in the panel header and linked via aria-labelledby. |
| `description` | `string?` | — | Optional supporting description linked via aria-describedby. |
| `footer` | `ReactNode?` | — | Optional action bar rendered inside a soft recessed tonal well. |
| `children` | `ReactNode?` | — | Scrollable main panel content. |
| `inlinePreview` | `boolean?` | `false` | Renders an inline miniature stage instead of a top-layer <dialog> without stealing focus. |
| `closeLabel` | `string?` | `"Close panel"` | Accessible label for the close pill button. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind drawer content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sp-surface` | `var(--card)` | Floating drawer card background. |
| `--sp-backdrop` | `color-mix(in srgb, var(--background) 64%, transparent)` | Blurred backdrop tint. |
| `--sp-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed footer bar tonal fill. |
| `--sp-inset` | `12px` | Floating margin from viewport edges. |
| `--sp-radius` | `var(--radius-card)` | Rounded corner radius on all four corners. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | true \| false | Current open state. |
| `data-side` | right \| left \| bottom | Docking edge of the floating drawer. |
| `data-preview` | inline | Present when rendered in inlinePreview mode. |

- Uses native <dialog> modal presentation with fast ease-out slide-in, crisp detached sheet elevation, Escape handling, backdrop dismissal, and focus restoration.

### Motion

- **panel open / close** — 240ms fast ease-out slide-in / 165ms close; out(4) open / out(3) close. Reduced motion: instant show/hide without slide.
- **header, body, and footer entrance** — 230ms + stagger(44ms); out(3). Reduced motion: instant full opacity with no translateY.
- **close pill hover and press** — spring(430, 23); spring. Reduced motion: static icon without rotation or scale.

### Fallback

Drawer mounts immediately at its floating inset coordinates without ease-out slide or content stagger.
