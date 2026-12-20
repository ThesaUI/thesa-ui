# Info Tip

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/tooltip-dark.png">
  <img alt="Info Tip" src="../../assets/tooltip-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Feather-light inverted tooltip pill with subtle rim highlight, delayed fade, crisp 4px directional micro-translate, and kbd shortcut chip.

### Install

```bash
npx shadcn@latest add @thesa/info-tip
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { InfoTip } from "@/components/ui/info-tip/component";

export function Example() {
  return (
    <InfoTip content="Synchronize workspace ledger" shortcut="⌘S" side="top">
      <button type="button">Sync</button>
    </InfoTip>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `content` | `ReactNode` | — | Tooltip body copy or structured inline elements. |
| `shortcut` | `string?` | — | Optional monospace keyboard shortcut hint displayed inside a pill kbd chip. |
| `side` | `"top" \| "bottom" \| "left" \| "right"?` | `"top"` | Anchor side for placement and crisp 4px directional micro-translate; sets data-side. |
| `delay` | `number?` | `120` | Hover and focus open delay in milliseconds. |
| `open` | `boolean?` | — | Controlled visibility state. |
| `defaultOpen` | `boolean?` | `false` | Initial uncontrolled visibility state. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Callback invoked when visibility changes. |
| `disabled` | `boolean?` | `false` | Suppresses opening when true. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the host with pointer-events disabled. |
| `children` | `ReactNode` | — | Interactive trigger element described by the tooltip. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--info-tip-bg` | `var(--foreground)` | Inverted tooltip pill fill color. |
| `--info-tip-fg` | `var(--background)` | Inverted tooltip text color. |
| `--info-tip-rim` | `color-mix(in srgb, var(--background) 18%, transparent)` | Subtle rim highlight outline around the inverted pill. |
| `--info-tip-key-bg` | `color-mix(in srgb, var(--background) 15%, transparent)` | Shortcut kbd chip background tint. |
| `--info-tip-gap` | `10px` | Clearance between trigger and tooltip pill. |
| `--info-tip-radius` | `var(--thesa-btn-radius)` | Soft pill corner radius of the tooltip. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Current visibility state of the tooltip. |
| `data-open` | true \| false | Boolean string mirroring open state. |
| `data-side` | top \| bottom \| left \| right | Active placement side and 4px translate axis. |
| `data-disabled` | true | Present when tooltip triggers are disabled. |

- Wrap a natively focusable element such as a button or anchor inside InfoTip so keyboard focus activates the tooltip.
- Pressing Escape dismisses an open tooltip without moving focus away from the trigger.

### Motion

- **pointer enter or keyboard focus after delay** — 145ms; out(3). Reduced motion: instant opacity toggle with identity scale and zero offset.
- **pointer leave, blur, or Escape key** — 95ms; out(2). Reduced motion: immediate unmount without animation.

### Fallback

Renders the inverted tooltip pill instantaneously in place with full opacity and zero translation when reduced motion is enabled.

## 3D effect

A Three.js layer for Tooltip: a small optical lens beside the trigger, a hairline connection and a brief refractive edge.

### Install

```bash
npx shadcn@latest add @thesa/tooltip-signal-lens
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Tooltip } from "@/components/ui/tooltip/component";
import { SignalLens } from "@/components/ui/tooltip-signal-lens/component";

export function Example() {
  return (
    <Tooltip content="Copy link" effect={<SignalLens />}>
      <button type="button">Copy</button>
    </Tooltip>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state (open\|closed), its data-side and --tooltip-arrow / --tooltip-gap; its background color tints the effect. It sets data-owns-pointer, replacing the tooltip's arrow. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--signal-lens-bleed` | `32px` | How far the effect extends past the bubble on every side. Set on .thesa-signal-lens. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | On the effect root; the static CSS lens shows unless ready. |
| `data-side` | top \| bottom \| left \| right | Mirrored from the tooltip. |
| `data-owns-pointer` | — | Always present; hides the tooltip arrow. |
| `data-gl-effect` | — | Marks the effect root. |

- Install tooltip too: this item does not depend on it. Pass the effect through the tooltip effect prop.
- The tint is the bubble's background color: recolor through --tooltip-bg on the tooltip.
- Leave room around the trigger: the lens sits in the 24px gap and the layer bleeds past the bubble.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state open** — lens forms with a 0.7 x --motion-panel time constant; the glint crosses the rim over 1.8 x --motion-reveal; exponential ease-out in the frame loop; linear glint. Reduced motion: no canvas; the static CSS lens shows.
- **host data-state closed** — lens contracts with a 0.4 x --motion-panel time constant; exponential ease-out. Reduced motion: disappears with the tooltip.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS rim and lens replace the canvas. The tooltip stays fully usable.

## Standard

A native popover tooltip for hover, keyboard focus and long press, with a precise pointer and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/tooltip
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Tooltip } from "@/components/ui/tooltip/component";

export function Example() {
  return (
    <Tooltip content="Copy link" side="bottom">
      <button type="button">Copy</button>
    </Tooltip>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `content` | `ReactNode` | — | Short supplementary text; not for essential instructions or interactive content. |
| `children` | `ReactElement<{ "aria-describedby"?: string }>` | — | One focusable trigger; it receives aria-describedby pointing at the tooltip. |
| `side` | `"top" \| "bottom" \| "left" \| "right"?` | `"top"` | Preferred side; flips when there is no room. The resolved side is data-side. |
| `delay` | `number?` | `400` | Hover delay in milliseconds. Keyboard focus shows at once; touch uses a long press. |
| `open` | `boolean?` | — | Controlled visibility. |
| `onOpenChange` | `(open: boolean) => void?` | — | Called when hover, focus, long press, Escape or an outside press asks for a change. |
| `effect` | `ReactNode?` | — | Layer around the bubble (aria-hidden, no pointer events). Public DOM contract on the bubble: data-state (open\|closed), data-open, data-side (top\|bottom\|left\|right), and the CSS variables --tooltip-arrow (anchor centre along the facing edge) and --tooltip-gap (distance to the trigger). An effect root with data-owns-pointer replaces the built-in arrow. Passing an effect also widens the gap to the trigger from 10px to 24px. |
| `className` | `string?` | — | Merged onto the bubble (role=tooltip). |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--tooltip-bg` | `var(--foreground)` | Bubble and arrow color. Set on .thesa-tooltip. |
| `--tooltip-fg` | `var(--background)` | Text color. Set on .thesa-tooltip. |
| `--tooltip-arrow` | — | Read only: written by the component, anchor centre along the facing edge. |
| `--tooltip-gap` | `10px (24px with an effect)` | Read only: written inline by the component, distance to the trigger. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | On the bubble. |
| `data-open` | — | Present on the bubble while open. |
| `data-side` | top \| bottom \| left \| right | Preferred side at first, then the resolved side after flipping. |

- The bubble is as wide as its content, up to min(16rem, viewport minus 16px).
- It is a popover in the top layer, so parent overflow does not clip it. It needs the Popover API.
- The trigger is wrapped in an inline-flex span (.thesa-tooltip-anchor). A custom trigger component must forward aria-describedby to its focusable element.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **tooltip opens (hover after delay, keyboard focus, long press or controlled)** — --motion-panel scale and fade of the bubble; text fades in after --motion-tooltip; var(--ease-out). Reduced motion: appears at once.
- **tooltip closes (leave, blur, Escape or outside press)** — text over --motion-tooltip; bubble contracts over --motion-panel, then leaves the top layer; var(--ease-out). Reduced motion: disappears at once.

### Fallback

Reduced motion runs no Anime.js: the tooltip appears and disappears at once.
