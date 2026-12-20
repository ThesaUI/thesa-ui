# Action Button

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/button-dark.png">
  <img alt="Action Button" src="../../assets/button-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Sculpted button with tactile 0.97 spring press, luminous shimmer sweep, click micro-ripple ring, and glowing loading spinner.

### Install

```bash
npx shadcn@latest add @thesa/action-button
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ActionButton } from "@/components/ui/action-button/component";

export function Example() {
  return (
    <ActionButton variant="primary" size="md">Deploy Release</ActionButton>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `"primary" \| "secondary" \| "ghost" \| "destructive"` | `"primary"` | Sculpted visual surface hierarchy for the action trigger. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Vertical scale and horizontal padding preset. |
| `shape` | `"pill" \| "rounded"` | `"pill"` | Controls capsule pill geometry versus concentric rounded contour. |
| `loading` | `boolean` | `false` | Cross-morphs the label into a visibility-aware circular SVG spinner with a subtle pulsing outer glow and aria-busy. |
| `leadingIcon` | `ReactNode` | — | Optional leading icon slot placed before the kinetic label. |
| `trailingIcon` | `ReactNode` | — | Optional trailing icon slot that gently nudges forward on hover. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted beneath the button surface. |
| `ref` | `Ref<HTMLButtonElement>` | — | Forwarded reference to the underlying button element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--thesa-action-button-radius` | — | Sets the radius. |
| `--thesa-action-button-bg` | — | Sets the bg. |
| `--thesa-action-button-fg` | — | Sets the fg. |
| `--thesa-action-button-border` | — | Sets the border. |
| `--thesa-action-button-shadow` | — | Sets the shadow. |
| `--thesa-action-button-sheen` | — | Sets the sheen. |
| `--thesa-action-button-ripple` | — | Sets the ripple. |
| `--thesa-action-button-glow` | — | Sets the glow. |
| `--thesa-action-button-glow-ring` | — | Sets the glow ring. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | — | Reflects the variant. |
| `data-size` | — | Reflects the size. |
| `data-shape` | — | Reflects the shape. |
| `data-state` | — | Reflects the state. |
| `data-loading` | — | Reflects the loading. |

- Dual-layer slot-roll marks the duplicate label aria-hidden so screen readers announce the label once.
- Micro-ripple ring expands from the pointer click coordinates or button center on keyboard Enter/Space.
- Loading spinner and outer luminous glow pulse automatically suspend when hidden or scrolled out of view.

### Motion

- **pointerenter / focus / pointerleave** — 280ms–320ms slot-roll, 620ms monochrome shimmer sweep; outExpo / out(2). Reduced motion: Keeps label static without slot-roll or luminous shimmer sweep.
- **pointerdown / pointerup / keydown / click** — spring 0.97 press + rebound, 480ms origin-tracked micro-ripple ring; spring(stiffness: 680, damping: 28) / spring(stiffness: 540, damping: 22) / out(3). Reduced motion: Skips scale spring and expanding micro-ripple ring.
- **loading=true** — 180ms cross-morph / 860ms rotation / 1160ms arc / 1550ms outer glow pulse; spring / linear / inOutCubic / inOut(2). Reduced motion: Displays static circular arc and calm static outer halo without continuous loops.

### Fallback

Sculpted high-contrast button with crisp tonal depth, calm static loading halo, and instant focus feedback under reduced motion.

## 3D effect

A Three.js layer for Button: corona, energy shells, a travelling light and outward press waves, tinted by the button's background.

### Install

```bash
npx shadcn@latest add @thesa/button-energy-core
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Button } from "@/components/ui/button/component";
import { EnergyCore } from "@/components/ui/button-energy-core/component";

export function Example() {
  return <Button effect={<EnergyCore />}>Deploy release</Button>;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-pressed, disabled and aria-disabled; its background color tints the effect. While live it sets data-owns-trace and data-status="ready", replacing the button's own perimeter trace. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--energy-core-bleed` | `28px` | How far the effect layer extends beyond the host on every side. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-gl-effect` | — | Always present on the effect root. |
| `data-status` | pending \| ready \| lost \| fallback | WebGL state on the effect root; the static CSS layer is hidden only when ready. Reduced motion always gives fallback. |
| `data-gl-fallback` | — | Marks the static CSS fallback element inside the root. |
| `data-owns-trace` | — | Tells Button to hide its own perimeter trace while the effect is ready. |
| `data-state` | idle \| loading \| success | Mirrored from the host button onto the effect root. |
| `data-disabled` | — | Present on the effect root while the host is disabled. |

- Recolor by recoloring the button (--button-bg or its variant): the effect reads the host's computed background color. --energy-core-shell is written by the component and is not an override.
- The static fallback ring is fully rounded (999px) whatever the button radius is, and under reduced motion it uses --foreground, not the button color.
- Leave at least --energy-core-bleed of space around the button. The effect is decorative: it is inside an aria-hidden, pointer-events: none layer, draws outside the host, and needs ancestors that do not clip (no overflow: hidden) plus free space around the host.
- Install the Button component too; the effect does not install it. It needs gl-kit and gl-kit-three (which installs three).
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host pointer enter or keyboard focus** — perimeter lap over 1.6 x --motion-reveal; energy settles with a --motion-panel time constant; cubic ease-out in the frame loop. Reduced motion: no canvas and no animation; the static CSS layer shows.
- **host data-pressed** — spring compression; ripple over 1.1 x --motion-reveal; damped spring (press feedback). Reduced motion: no ripple and no compression.
- **host data-state change** — loading orbits while loading; success wave over 1.4 x --motion-reveal as one ring closes; exponential ease-out; linear orbit while loading. Reduced motion: static ring: dashed for loading, solid for success.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS layer replaces the canvas: a soft halo and outer ring that turns dashed while loading and solid on success. The host button stays fully usable.

## Standard

A semantic button with a perimeter sweep, elastic press, loading and success choreography, and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/button
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
"use client";

import { useState } from "react";
import { Button, type ButtonState } from "@/components/ui/button/component";

export function Example() {
  const [state, setState] = useState<ButtonState>("idle");

  return (
    <Button
      state={state}
      onClick={() => {
        setState("loading");
        window.setTimeout(() => setState("success"), 1500);
      }}
    >
      {state === "loading" ? "Saving" : state === "success" ? "Saved" : "Save changes"}
    </Button>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `"default" \| "destructive"?` | `"default"` | Visual intent; sets data-variant. |
| `state` | `"idle" \| "loading" \| "success"?` | `"idle"` | Progress of the action; sets data-state. Loading sets aria-busy and aria-disabled and ignores clicks. Change children to change the visible label. |
| `effect` | `ReactNode?` | — | Layer behind the label (aria-hidden, no pointer events). Public DOM contract an effect can read from the button: data-state (idle\|loading\|success), data-pressed (present while held), disabled and aria-disabled. An effect root with data-owns-trace and data-status="ready" hides the built-in perimeter trace. |
| `disabled` | `boolean?` | `false` | Native disabled: removed from the tab order and interaction effects stop. |
| `type` | `"button" \| "submit" \| "reset"?` | `"button"` | Native button type. |
| `className` | `string?` | — | Merged onto the button. --button-bg and --button-fg recolor it with tokens. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--button-bg` | `var(--foreground)` | Surface color. The destructive variant sets it to var(--destructive-text). |
| `--button-fg` | `var(--background)` | Label, glyph, seam, trace and ripple color. |
| `--thesa-btn-radius` | `9999px` | Theme token for the corner radius; the perimeter trace follows it. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | default \| destructive | Visual intent. |
| `data-state` | idle \| loading \| success | Progress of the action. |
| `data-pressed` | — | Present while the button is held by pointer, Space or Enter. |

- Recolor with --button-bg and --button-fg. A style prop is the reliable override; a single-class rule competes with .thesa-button by stylesheet order and loses to the destructive variant.
- Size with min-height, min-width, padding and font-size (defaults: 48px high, 8rem wide). The label does not wrap.
- The state glyph sits in the left padding, so keep at least 16px plus a gap of horizontal padding.
- Loading does not set the native disabled attribute: it keeps focus, sets aria-busy and aria-disabled and swallows clicks. "Loading" and "Done" are announced politely.
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **pointer enter or keyboard focus while idle and enabled** — --motion-reveal plus three --motion-panel for the perimeter lap; the highlight settles after one --motion-reveal; var(--ease-out). Reduced motion: no sweep; the focus ring and hover shadow remain.
- **pointerdown or Space/Enter keydown (data-pressed)** — --motion-press compression; elastic return over --motion-reveal; ripple over --motion-reveal; var(--ease-out) in; spring on release (press feedback only). Reduced motion: no scale and no ripple; a static thick inner ring.
- **state change** — --motion-panel label entrance; loading orbits every three --motion-reveal; success ring and check over --motion-reveal; var(--ease-out); var(--ease-linear) for the loading orbit. Reduced motion: each state is a static change: arc and glyph, or full ring and check.

### Fallback

Reduced motion runs no Anime.js: no sweep, ripple, compression or spring. Loading shows a static arc on the perimeter and a static glyph, success shows a full ring and a check, pressing shows a thick inner ring.
