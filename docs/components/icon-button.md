# Action Icon

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/icon-button-dark.png">
  <img alt="Action Icon" src="../../assets/icon-button-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Sculpted keycap icon button with spring bounce micro-rotation, pointer-tracked magnetic nudge, and blooming radial glow halo.

### Install

```bash
npx shadcn@latest add @thesa/action-icon
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ActionIcon } from "@/components/ui/action-icon/component";

export function Example() {
  return (
    <ActionIcon aria-label="Search workspace" variant="default">...</ActionIcon>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `aria-label` | `string` | — | Required accessible label describing the icon button action. |
| `variant` | `"default" \| "ghost" \| "inverted" \| "destructive"` | `"default"` | Sculpted surface contrast variant. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Square or circular dimensions (32px, 38px, or 44px). |
| `shape` | `"square" \| "round"` | `"square"` | Controls sculpted keycap square radius versus circular pill contour. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the surface halo and icon. |
| `ref` | `Ref<HTMLButtonElement>` | — | Forwarded reference to the underlying button element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--thesa-action-icon-size` | — | Sets the size. |
| `--thesa-action-icon-radius` | — | Sets the radius. |
| `--thesa-action-icon-bg` | — | Sets the bg. |
| `--thesa-action-icon-fg` | — | Sets the fg. |
| `--thesa-action-icon-shadow` | — | Sets the shadow. |
| `--thesa-action-icon-halo-core` | — | Sets the halo core. |
| `--thesa-action-icon-halo-mid` | — | Sets the halo mid. |
| `--thesa-action-icon-halo-rim` | — | Sets the halo rim. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | — | Reflects the variant. |
| `data-size` | — | Reflects the size. |
| `data-shape` | — | Reflects the shape. |
| `data-state` | — | Reflects the state. |

- Requires aria-label at the TypeScript level for WCAG compliance.
- Magnetic translation wrapper is decoupled from the inner glyph scale/rotate spring layer for uninterrupted hover and click micro-rotations.

### Motion

- **pointerenter / pointermove / pointerleave** — 140ms magnetic follow / spring bounce & micro-rotation; outQuad / spring(stiffness: 480, damping: 15, mass: 0.66). Reduced motion: Keeps icon centered and upright while switching radial halo immediately.
- **pointerenter / focus / pointerdown** — spring radial glow halo bloom / 210ms retract; spring(stiffness: 420, damping: 22) / spring(stiffness: 520, damping: 20) / outCubic. Reduced motion: Toggles radial halo opacity immediately without scaling.
- **pointerdown / pointerup / click / keydown** — 75ms squash + coil, spring rebound with alternating micro-rotation; spring(stiffness: 560, damping: 20) / spring(stiffness: 510, damping: 14). Reduced motion: Skips scale and micro-rotation spring animations.

### Fallback

Sculpted monochrome icon button with instant radial glow halo and crisp focus ring when reduced motion is enabled.

## 3D effect

A Three.js layer for Icon Button: an extruded gear and bracket ring that ratchet, sink and spark in the foreground color.

### Install

```bash
npx shadcn@latest add @thesa/icon-button-glyph-mechanism
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { IconButton } from "@/components/ui/icon-button/component";
import { GlyphMechanism } from "@/components/ui/icon-button-glyph-mechanism/component";

export function Example() {
  return (
    <IconButton icon="settings" label="Settings" defaultPressed={false} effect={<GlyphMechanism />} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state (on\|off), plus data-pressed and disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--glyph-mechanism-bleed` | `24px` | How far the effect layer extends beyond the host on every side. |
| `--foreground` | — | Theme token read for the gear color and the static ring; redefine it on the effect root via className to recolor only the effect. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-gl-effect` | — | Always present on the effect root. |
| `data-status` | pending \| ready \| lost \| fallback | WebGL state on the effect root; the static CSS layer is hidden only when ready. Reduced motion always gives fallback. |
| `data-gl-fallback` | — | Marks the static CSS fallback element inside the root. |
| `data-state` | on \| off | Mirrored from the host onto the effect root. |
| `data-disabled` | — | Present on the effect root while the host is disabled. |

- The color is re-read on theme changes (class or data-theme on <html>, or the system color scheme), not on later className changes.
- Leave at least --glyph-mechanism-bleed of space around the button. The effect is decorative: it is inside an aria-hidden, pointer-events: none layer, draws outside the host, and needs ancestors that do not clip (no overflow: hidden) plus free space around the host.
- Install the Icon Button component too; the effect does not install it. It needs gl-kit and gl-kit-three (which installs three).
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host pointer enter or keyboard focus** — one tooth step and the brackets lift, time constant a quarter of --motion-reveal; exponential ease-out. Reduced motion: static CSS ring, no canvas.
- **host data-pressed** — spring sink; release steps one tooth with sparks over 1.3 x --motion-reveal; damped spring (press feedback). Reduced motion: no sink and no sparks.
- **host data-state change** — quarter turn and sparks over 1.3 x --motion-reveal; exponential ease-out. Reduced motion: dashed ring becomes solid.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS ring replaces the canvas: dashed when off, solid when on. The host button stays fully usable.

## Standard

An icon-only button with five built-in glyphs whose parts shift and rearrange between toggle states, with a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/icon-button
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
"use client";

import { useState } from "react";
import { IconButton } from "@/components/ui/icon-button/component";

export function Example() {
  const [saved, setSaved] = useState(false);

  return (
    <IconButton icon="favourite" label="Favourite" pressed={saved} onPressedChange={setSaved} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `string` | — | Accessible name (aria-label). |
| `icon` | `"close" \| "settings" \| "favourite" \| "share" \| "more"` | — | Built-in glyph; sets data-icon. |
| `pressed` | `boolean?` | — | Controlled toggle state; sets aria-pressed and data-state (on\|off). |
| `defaultPressed` | `boolean?` | — | Initial state of an uncontrolled toggle. |
| `onPressedChange` | `(pressed: boolean) => void?` | — | Called when a toggle is activated. |
| `effect` | `ReactNode?` | — | Layer around the button (aria-hidden, no pointer events). Public DOM contract: data-state (on\|off), data-pressed (present while held), data-icon and disabled. |
| `disabled` | `boolean?` | `false` | Native disabled. |
| `type` | `"button" \| "submit" \| "reset"?` | `"button"` | Native button type. |
| `className` | `string?` | — | Merged onto the button. --icon-button-bg and --icon-button-fg recolor it with tokens. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--icon-button-bg` | `var(--background)` | Face color; var(--foreground) while data-state is on. |
| `--icon-button-fg` | `var(--foreground)` | Glyph color; var(--background) while data-state is on. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-icon` | close \| settings \| favourite \| share \| more | Which glyph is shown. |
| `data-state` | on \| off | Toggle state; always off when the button is not a toggle. |
| `data-pressed` | — | Present while held. |

- It is a toggle only when pressed or defaultPressed is passed.
- The face border, focus ring and hover border use --foreground, not --icon-button-fg.
- Size is fixed at 48px by 48px and the glyph at 24px; change width and height of the button and of .thesa-icon-button__glyph together.
- The focus ring extends 5px outside the button.
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **pointer enter or keyboard focus** — parts drift over --motion-panel and settle over --motion-reveal; focus ring closes in over --motion-reveal; var(--ease-out). Reduced motion: no drift; static focus ring.
- **pointerdown or Space/Enter keydown** — --motion-press inward; elastic return over --motion-reveal; var(--ease-out) in; spring on release (press feedback only). Reduced motion: no scale; static inner ring.
- **toggle state change** — glyph kick over --motion-reveal; parts rearrange over --motion-panel; spring kick; var(--ease-out) for parts. Reduced motion: instant switch.

### Fallback

Reduced motion runs no Anime.js and no CSS transitions: toggle states switch instantly, pressing shows a thick inner ring and focus shows a static ring.
