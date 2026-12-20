# Modal Sheet

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/dialog-dark.png">
  <img alt="Modal Sheet" src="../../assets/dialog-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Responsive native dialog with desktop spring scale-in, mobile bottom spring slide-up, blurred backdrop fade, luminous top rim, and rotating close pill.

### Install

```bash
npx shadcn@latest add @thesa/modal-sheet
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { ModalSheet } from "@/components/ui/modal-sheet/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <ModalSheet open={open} onOpenChange={setOpen} title="Rotate API key">
      <p>Active tokens will expire immediately after rotation.</p>
    </ModalSheet>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | — | Controls whether the modal sheet is visible. |
| `onOpenChange` | `(open: boolean) => void?` | — | Invoked when Escape, backdrop click, or the close pill dismisses the modal. |
| `title` | `string` | — | Accessible heading displayed in the sheet header. |
| `description` | `string?` | — | Optional secondary description linked via aria-describedby. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | Horizontal width preset for the modal sheet. |
| `footer` | `ReactNode?` | — | Optional action bar rendered inside the nested recessed bottom bar. |
| `children` | `ReactNode?` | — | Main scrollable body content. |
| `inlinePreview` | `boolean?` | `false` | Renders a recessed inline preview stage instead of a top-layer modal dialog. |
| `closeLabel` | `string?` | `"Close dialog"` | Accessible label for the top-right dismiss pill. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind sheet content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--modal-sheet-bg` | `var(--card)` | Elevated sheet surface fill. |
| `--modal-sheet-rim` | `hsl(0 0% 100% / 0.34)` | Subtle luminous top inner highlight across the dialog crown. |
| `--modal-sheet-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed tonal footer bar and inline preview stage fill. |
| `--modal-sheet-backdrop` | `color-mix(in srgb, var(--background) 72%, transparent)` | Backdrop blur and dim scrim tint. |
| `--modal-sheet-radius` | `var(--radius-dialog)` | Outer corner radius of the sculpted sheet. |
| `--modal-sheet-footer-radius` | `var(--radius-4)` | Concentric corner radius of the nested footer bar. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | true \| false | Current open state. |
| `data-state` | open \| closed | Overlay lifecycle state. |
| `data-size` | sm \| md \| lg | Active sheet width preset. |
| `data-layout` | dialog \| sheet | Responsive presentation mode (desktop centered dialog vs <=640px bottom sheet). |

- Strictly restores focus to the trigger element that held focus before showModal() was called.
- Automatically switches from desktop spring scale-in to bottom spring slide-up at viewports <= 640px.

### Motion

- **open becomes true (responsive viewport)** — 220ms backdrop blur-dim fade + spring(400, 27) scale(0.94 -> 1) on desktop / spring(360, 28) slide-up on <= 640px mobile; out(3) + spring. Reduced motion: instant opacity 1 and identity transform.
- **header, body, and footer staggered reveal** — 230ms + stagger(45ms); out(3). Reduced motion: static full opacity with zero vertical offset.
- **close pill hover and press** — spring(420, 23); spring. Reduced motion: static close icon with no rotation or press scale.

### Fallback

With reduced motion enabled, the modal sheet and its staggered sections appear and dismiss instantaneously without spring scaling, slide-up, or close-pill rotation.

## 3D effect

A Three.js layer for Dialog: a point of light opens into depth frames around the panel, with a wave on confirm.

### Install

```bash
npx shadcn@latest add @thesa/dialog-dimensional-arrival
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Dialog } from "@/components/ui/dialog/component";
import { DimensionalArrival } from "@/components/ui/dialog-dimensional-arrival/component";

export function Example() {
  return (
    <Dialog
      trigger="Delete project"
      title="Delete project?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={() => console.log("deleted")}
      effect={<DimensionalArrival />}
    />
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
| `--arrival-bleed` | `56px` | How far the effect layer reaches past the panel. |
| `--radius-dialog` | `theme token` | Radius the fallback outlines follow. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Collapse and parallax timing. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Arrival and confirm wave timing. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root: WebGL state; the static CSS layer shows unless ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-gl-fallback` | — | Marks the static CSS layer. |
| `data-state` | closed \| opening \| open \| closing \| confirmed | Mirrored from the dialog onto the effect root. |

- Pass it as the effect prop of Dialog.
- The light is the dialog's text color: recolour with color (or --foreground) on the Dialog className.
- --arrival-bleed is declared on .thesa-dimensional-arrival itself; override with a more specific selector (.thesa-dimensional-arrival.my-class).
- Moving the pointer over the dialog or its backdrop shifts the depth frames.
- --arrival-light is written by the component; do not set it.
- Reduced motion or no WebGL shows two static outlines, the inner one heavier on confirm.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state opening** — light point and three frames over 1.6 x --motion-reveal; cubic ease-out per frame plane. Reduced motion: no canvas; static outlines.
- **host data-state closing or confirmed** — collapse over 1.4 x --motion-panel; confirm wave over 1.1 x --motion-reveal; cubic ease-out in the shader. Reduced motion: static outlines, heavier on confirm.
- **pointer move over the dialog and its backdrop** — frames settle with a --motion-panel time constant; exponential ease-out. Reduced motion: no parallax.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS layer replaces the canvas: two offset outlines around the panel, the inner one heavier on confirm. The dialog stays fully usable.

## Standard

A native modal dialog that unfolds from a lit seam, staggers its content in, folds away on close and acknowledges confirm.

### Install

```bash
npx shadcn@latest add @thesa/dialog
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Dialog } from "@/components/ui/dialog/component";

export function Example() {
  return (
    <Dialog
      trigger="Delete project"
      title="Delete project?"
      description="This cannot be undone."
      confirmLabel="Delete"
      onConfirm={() => console.log("deleted")}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `title` | `string` | — | Accessible name and visible heading. |
| `description` | `string?` | — | Short explanation, linked with aria-describedby. |
| `children` | `ReactNode?` | — | Body content such as fields. |
| `trigger` | `ReactNode?` | — | Label of the built-in trigger button; focus returns to it on close. Omit when you control open yourself. |
| `open` | `boolean?` | — | Controlled open state. |
| `defaultOpen` | `boolean?` | `false` | Uncontrolled initial state; opens after mount. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called when the dialog asks to open or close. |
| `confirmLabel` | `string?` | — | Adds the primary action. |
| `cancelLabel` | `string?` | `"Cancel"` | Label of the closing action. |
| `onConfirm` | `(() => boolean \| void)?` | — | Runs immediately; return false to keep the dialog open. |
| `dismissible` | `boolean?` | `true` | Whether Escape and a backdrop click close it. |
| `inline` | `boolean?` | `false` | Renders in the page flow without modality or focus movement, for previews. |
| `effect` | `ReactNode?` | — | Decorative layer around the panel (aria-hidden, no pointer events), such as <DimensionalArrival />. |
| `className` | `string?` | — | Merged onto the dialog element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | `theme token` | Main ink: text, indicators and focus outlines. |
| `--background` | `theme token` | Page/surface colour. |
| `--card` | `theme token` | Panel and trigger surface. |
| `--muted-foreground` | `theme token` | Secondary and disabled text. |
| `--border` | `theme token` | Hairline borders and separators. |
| `--font-sans` | `theme token` | Font family. |
| `--text-body-s` | `theme token` | Text size. |
| `--thesa-ui-weight` | `theme token` | Weight of control labels. |
| `--thesa-btn-radius` | `theme token` | Trigger and button radius. |
| `--radius-dialog` | `theme token` | Dialog radius. |
| `--shadow-md` | `theme token` | Panel shadow. |
| `--text-h3` | `theme token` | Title size (with its --font-weight, --line-height and --letter-spacing companions). |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Base animation duration. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Long settle duration. |
| `--ease-out` | `theme token` | Easing of the animations (a cubic-bezier() value). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | closed \| opening \| open \| closing \| confirmed | On the dialog element. |
| `data-open` | — | Present while shown and not closing. |
| `data-inline` | — | Present for inline dialogs. |
| `data-part` | — | On the blocks that stagger in. |
| `data-dialog-confirm` | — | On the confirm button. |

- Needs the THESA theme tokens (colours, spacing, radius, type, motion) to be defined in the app.
- Width is min(28rem, viewport minus margins); change it with a selector like .thesa-dialog.my-class. The panel scrolls when taller than the viewport.
- The visible surface is .thesa-dialog__panel; the dialog element itself is transparent. Style the backdrop with .my-class::backdrop.
- The built-in trigger (.thesa-dialog-trigger) does not receive className.
- The page cannot scroll while a modal dialog is open.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **open** — panel unfolds over --motion-reveal; parts stagger in from --motion-panel; backdrop fades over --motion-panel; var(--ease-out). Reduced motion: appears at once.
- **close** — content retreats, then the panel folds, 1.5 x --motion-panel in total; var(--ease-out). Reduced motion: closes at once.
- **primary action** — check draws over --motion-reveal, then the dialog closes; var(--ease-out). Reduced motion: static check.

### Fallback

Reduced motion runs no Anime.js and no backdrop fade: the dialog appears and disappears at once, and confirm shows a static check.
