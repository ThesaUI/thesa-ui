# Popover Card

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/popover-dark.png">
  <img alt="Popover Card" src="../../assets/popover-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Anchored interactive popover with dynamic transform origin, spring pop-out, arrival sheen, rotating close pill, optional recessed footer, and focus return.

### Install

```bash
npx shadcn@latest add @thesa/popover-card
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { PopoverCard } from "@/components/ui/popover-card/component";

export function Example() {
  return (
    <PopoverCard trigger="Deploy settings" title="Deploy settings" side="bottom" align="start">
      Production deploys require one approval.
    </PopoverCard>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactNode` | — | Content of the button that toggles the popover. |
| `title` | `string?` | — | Optional heading; also used as the dialog accessible name. |
| `children` | `ReactNode` | — | Popover body content. |
| `footer` | `ReactNode?` | — | Optional recessed tonal footer strip for metadata chips or compact actions. |
| `side` | `"bottom" \| "top" \| "left" \| "right"?` | `"bottom"` | Edge of the trigger the card opens from; sets data-side. |
| `align` | `"start" \| "center" \| "end"?` | `"start"` | Alignment along the trigger edge; sets data-align. |
| `open` | `boolean?` | — | Controlled open state. |
| `defaultOpen` | `boolean?` | `false` | Initial open state when uncontrolled. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called whenever the popover opens or closes. |
| `autoFocusPanel` | `boolean?` | `true` | Moves focus into the card on open. Pass false for embedded previews. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the card content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--pc-surface` | `var(--card)` | Card surface color. |
| `--pc-well` | `color-mix(4.5% foreground in background)` | Recessed footer surface fill. |
| `--pc-gap` | `10px` | Distance between trigger and card. |
| `--pc-sheen` | `hsl(0 0% 100% / 0.14)` | Arrival sheen tint. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Current visibility. |
| `data-side` | bottom \| top \| left \| right | Opening edge. |
| `data-align` | start \| center \| end | Alignment along the edge. |

- Escape and outside pointer presses close the card; Escape returns focus to the trigger.
- Transform origin follows the side and align props so the card grows from the trigger.

### Motion

- **open** — spring(460, 27); spring. Reduced motion: card appears immediately.
- **open (arrival)** — 640ms; out(2). Reduced motion: sheen is hidden.
- **close pill hover** — spring(420, 20); spring. Reduced motion: no rotation.

### Fallback

Opens and closes instantly without scale, slide, sheen or icon rotation when reduced motion is preferred.

## 3D effect

A Three.js layer for Popover: a shallow back plate, an orbiting marker that settles facing the trigger and an anchor tether.

### Install

```bash
npx shadcn@latest add @thesa/popover-orbiting-surface
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Popover } from "@/components/ui/popover/component";
import { OrbitingSurface } from "@/components/ui/popover-orbiting-surface/component";

export function Example() {
  return (
    <Popover label="Share options" trigger={<button type="button">Share</button>} effect={<OrbitingSurface />}>
      <p>Anyone with the link can view.</p>
      <button type="button" data-popover-close="">Done</button>
    </Popover>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | `theme token` | Ink of the plate, orbit, marker and tether. |
| `--orbit-bleed` | `40px` | How far the effect layer reaches past the panel. |
| `--radius-5` | `theme token` | Radius the fallback follows. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Form and fold timing. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Marker lap timing. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root: WebGL state; the static CSS layer shows unless ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-gl-fallback` | — | Marks the static CSS layer. |
| `data-owns-pointer` | — | On the effect root; replaces the popover's arrow. |
| `data-side` | top \| bottom \| left \| right | Mirrored from the panel onto the effect root. |

- Pass it as the effect prop of Popover; the popover then sits 32px from its trigger to leave room for the tether.
- Recolour with --foreground on the Popover className, or color on .thesa-orbiting-surface.
- --orbit-bleed is declared on .thesa-orbiting-surface itself; override with a more specific selector (.thesa-orbiting-surface.my-class).
- --orbit-ink is written by the component; do not set it.
- Reduced motion or no WebGL shows a static depth edge, orbit and marker.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state open** — plate and tether form with a 0.9 x --motion-panel time constant; the marker laps once over 2.4 x --motion-reveal; exponential ease-out; cubic ease-out lap. Reduced motion: no canvas; the static CSS layer shows.
- **host data-state closed** — folds with a 0.4 x --motion-panel time constant; exponential ease-out. Reduced motion: disappears with the popover.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS depth edge, orbit and marker replace the canvas. The popover stays fully usable.

## Standard

A click-activated popover that unfolds from its trigger, flips at viewport edges and closes on Escape or an outside press, with a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/popover
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Popover } from "@/components/ui/popover/component";

export function Example() {
  return (
    <Popover label="Share options" trigger={<button type="button">Share</button>}>
      <p>Anyone with the link can view.</p>
      <button type="button" data-popover-close="">Done</button>
    </Popover>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactElement<TriggerProps>` | — | One button. It receives onClick, aria-expanded, aria-controls and, when interactive, aria-haspopup; its own onClick runs first and preventDefault() stops the toggle. It must forward these props to a DOM element. |
| `children` | `ReactNode` | — | Panel content. Pressing an element with data-popover-close closes the panel and focuses the trigger. |
| `label` | `string` | — | Accessible name of the panel. |
| `interactive` | `boolean?` | `true` | True: role=dialog (non-modal), focus moves in when the user opens it. False: role=note, focus stays on the trigger. |
| `side` | `"top" \| "bottom" \| "left" \| "right"?` | `"bottom"` | Preferred side; flips when there is no room. |
| `open` | `boolean?` | — | Controlled visibility. |
| `defaultOpen` | `boolean?` | `false` | Initial visibility when uncontrolled. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called on trigger press, Escape, outside press, focus leaving or a close control. |
| `effect` | `ReactNode?` | — | Decorative layer around the panel (aria-hidden, no pointer events), such as <OrbitingSurface />. It widens the gap to the trigger from 10px to 32px. |
| `className` | `string?` | — | Merged onto the panel. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--card` | `theme token` | Panel and trigger surface. |
| `--foreground` | `theme token` | Main ink: text, indicators and focus outlines. |
| `--border` | `theme token` | Hairline borders and separators. |
| `--ring` | `theme token` | Panel focus outline. |
| `--font-sans` | `theme token` | Font family. |
| `--text-body-s` | `theme token` | Text size. |
| `--radius-5` | `theme token` | Panel radius. |
| `--shadow-md` | `theme token` | Panel shadow. |
| `--space-5` | `theme token` | Body padding. |
| `--motion-tooltip` | `theme token (100ms fallback in JS)` | Delay and stagger of content blocks. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Base animation duration. |
| `--ease-out` | `theme token` | Easing of the animations (a cubic-bezier() value). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | On the panel. |
| `data-open` | — | On the open panel. |
| `data-side` | top \| bottom \| left \| right | Resolved side. |
| `data-popover-close` | — | Add to an element inside the panel to make it close the popover. |
| `data-owns-pointer` | — | Set by an effect root; hides the built-in arrow. |

- Needs the THESA theme tokens (colours, spacing, radius, type, motion) to be defined in the app.
- The panel is max-width min(18rem, viewport - 16px); change it with .thesa-popover.my-class. Do not give it a display rule.
- className styles the panel; style the trigger on the element you pass in.
- It is a native popover in the top layer, so parent overflow does not clip it. Side placement falls back to above or below on narrow screens.
- The panel publishes --popover-arrow and --popover-gap; read them, do not set them.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **popover opens** — 1.6 x --motion-panel unfold from the anchor point; multi-block content staggers after --motion-tooltip; var(--ease-out). Reduced motion: appears at once.
- **popover closes** — --motion-panel fold toward the anchor, then leaves the top layer; var(--ease-out). Reduced motion: disappears at once.

### Fallback

Reduced motion runs no Anime.js: the panel appears and disappears at once.
