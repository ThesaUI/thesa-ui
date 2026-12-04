# Drawer

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/drawer-dark.png">
  <img alt="Drawer with its 3D effect" src="../../assets/drawer-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A native dialog panel for any edge, with sequenced sections, drag to dismiss, modal and non-modal modes and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/drawer
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Drawer } from "@/components/ui/drawer/component";

export function Example() {
  return (
    <Drawer title="Filters" description="Narrow the list." trigger="Open filters" side="right" footer={<button type="button">Apply</button>}>
      <p>Filter controls go here.</p>
    </Drawer>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `ReactNode` | — | Heading and accessible name. |
| `description` | `ReactNode?` | — | Supporting text, linked with aria-describedby. |
| `trigger` | `ReactNode?` | — | Content of the built-in trigger button; focus returns to it. Omit it to drive the drawer with open only. |
| `footer` | `ReactNode?` | — | Actions at the end of the panel. |
| `open` | `boolean?` | — | Controlled open state. |
| `defaultOpen` | `boolean?` | `false` | Uncontrolled initial state. |
| `onOpenChange` | `(open: boolean) => void?` | — | Fires on trigger, close button, Escape, backdrop and drag dismissal. |
| `side` | `"left" \| "right" \| "top" \| "bottom"?` | `"right"` | Edge the panel slides from. |
| `sheetOnMobile` | `boolean?` | `false` | Bottom sheet up to 640px. |
| `modal` | `boolean?` | `true` | showModal with backdrop and scroll lock; false leaves the page usable. |
| `focusOnOpen` | `boolean?` | `true` | Move focus into the panel and back on close. |
| `effect` | `ReactNode?` | — | Layer behind the panel (aria-hidden, no pointer events). Public DOM contract on the dialog: data-state (closed\|open\|closing), data-open, data-side (resolved edge), data-modal, data-dragging. |
| `children` | `ReactNode?` | — | Body of the panel; scrolls when it is taller than the space. |
| `className` | `string?` | — | Merged onto the <dialog>. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--drawer-size` | `22rem` | Width of a left or right drawer (capped by the viewport). Not used by top or bottom. |
| `--drawer-radius` | `var(--radius-card)` | Radius of the inner corners. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | closed \| open \| closing | On the dialog. |
| `data-open` | — | Present while open. |
| `data-side` | left \| right \| top \| bottom | Resolved edge (bottom when sheetOnMobile applies). |
| `data-modal` | — | Present when modal. |
| `data-dragging` | — | Present during a header drag. |
| `data-drawer-section` | — | Header, body and footer; these are staggered in. |

- Other <dialog> attributes and handlers (id, style, onCancel, onClose, onKeyDown, onClick) are forwarded to the dialog.
- The surface is .thesa-drawer__panel (var(--card), var(--border)); the built-in trigger is .thesa-drawer-trigger.
- Top and bottom drawers are full width and size to their content.
- The component has no portal. A modal drawer uses the top layer; a non-modal one is position: fixed with z-index 50, so a transformed ancestor changes where it sits.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **open** — --motion-reveal slide; sections stagger from --motion-panel; backdrop fades over --motion-panel; var(--ease-out). Reduced motion: instant.
- **close** — sections fade over --motion-panel; panel retracts over 1.5 x --motion-panel; var(--ease-out). Reduced motion: instant.
- **header drag** — tracks the pointer; snaps back over --motion-panel, or dismisses past 35 percent or on a flick; var(--ease-out). Reduced motion: tracks and snaps without animation.

### Fallback

Reduced motion runs no Anime.js: the panel and backdrop appear and disappear instantly; dragging still follows the pointer.

## 3D effect

A Three.js layer for Drawer: shallow side planes behind the panel and a light seam that travels along its inner edge.

### Install

```bash
npx shadcn@latest add @thesa/drawer-spatial-slide
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Drawer } from "@/components/ui/drawer/component";
import { SpatialSlide } from "@/components/ui/drawer-spatial-slide/component";

export function Example() {
  return (
    <Drawer title="Details" trigger="Open details" effect={<SpatialSlide />}>
      <p>Panel content.</p>
    </Drawer>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-side and data-dragging; --drawer-slide-tint (a token) colors the effect and --drawer-slide-reach sizes it. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--drawer-slide-tint` | `var(--foreground)` | Color of the planes, seam and static fallback. Set on .thesa-spatial-slide. |
| `--drawer-slide-reach` | `56px` | How far the strip extends outward from the panel's inner edge. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | On the effect root. |
| `data-side` | left \| right \| top \| bottom | Mirrored from the drawer. |
| `data-gl-effect` | — | Marks the effect root. |

- Install drawer too: this item does not depend on it. Pass the effect through the drawer effect prop.
- The strip is drawn outside the panel, so it needs visible space beside the inner edge.
- A new tint is picked up on mount and on theme or color-scheme changes.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **drawer data-state open** — planes unfold with a time constant of 0.3 x --motion-reveal; the seam light runs the edge over 2 x --motion-reveal; cubic ease-out in the frame loop. Reduced motion: no canvas; static seam.
- **pointer move over the drawer, or data-dragging** — highlight follows with a --motion-panel time constant; exponential ease-out. Reduced motion: no movement.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS seam and two soft side layers replace the canvas. The drawer stays fully usable.
