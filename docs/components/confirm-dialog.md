# Confirm Dialog

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/confirm-dialog-dark.png">
  <img alt="Confirm Dialog" src="../../assets/confirm-dialog-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Confirm Dialog

Native dialog for destructive or sensitive confirmations with spring entrance, drawn status glyph, breathing halo and type-to-confirm gate.

### Install

```bash
npx shadcn@latest add @thesa/confirm-dialog
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/confirm-dialog/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={setOpen}
      tone="destructive"
      title="Delete workspace"
      description="All environments and deploy history will be removed."
      confirmLabel="Delete"
      requireText="zurich"
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | — | Controls whether the dialog is shown. |
| `onOpenChange` | `(open: boolean) => void?` | — | Called when the dialog requests to open or close (Escape, backdrop, buttons). |
| `title` | `string` | — | Dialog heading, also used as the accessible name. |
| `description` | `string?` | — | Supporting copy that explains the consequence of the action. |
| `confirmLabel` | `string?` | `"Confirm"` | Label of the confirming action. |
| `cancelLabel` | `string?` | `"Cancel"` | Label of the dismissing action. |
| `tone` | `"neutral" \| "warning" \| "destructive"?` | `"neutral"` | Semantic tone that selects the medallion glyph and confirm color; sets data-tone. |
| `requireText` | `string?` | — | When set, the confirm action stays disabled until this word is typed. |
| `onConfirm` | `(() => void)?` | — | Called when the user confirms. |
| `inlinePreview` | `boolean?` | `false` | Renders a framed in-page stage instead of a top-layer dialog so previews never block the page. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the panel content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cd-surface` | `var(--card)` | Dialog panel surface. |
| `--cd-accent` | `var(--foreground)` | Tone accent used for the medallion and halo. |
| `--cd-confirm-bg` | `var(--foreground)` | Background of the confirming action. |
| `--cd-radius` | `var(--radius-dialog)` | Panel corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Current visibility. |
| `data-tone` | neutral \| warning \| destructive | Semantic tone. |
| `data-preview` | inline | Present when rendered as an in-page preview. |

- Uses a native dialog element with role alertdialog; focus lands on the safe cancel action and returns to the trigger on close.
- Actions sit in a recessed tonal tray instead of a divided footer.

### Motion

- **open becomes true** — spring(380, 26) or 280ms out(4) on narrow screens; spring / out(4). Reduced motion: panel appears immediately with no transform.
- **status medallion mount** — 420ms stroke draw plus spring pop; out(3) / spring. Reduced motion: glyph is fully drawn without animation.
- **dialog open (continuous)** — 1900ms alternate loop; inOut(2). Reduced motion: static halo.

### Fallback

Opens and closes instantly with a static status medallion and no breathing halo when reduced motion is preferred.
