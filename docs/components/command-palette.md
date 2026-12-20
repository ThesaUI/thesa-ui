# Command Palette

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/command-palette-dark.png">
  <img alt="Command Palette" src="../../assets/command-palette-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Command Palette

Floating command palette with blur-dim backdrop fade, spring scale(0.96 -> 1) panel entrance, staggered filter results, and sculpted gliding capsule.

### Install

```bash
npx shadcn@latest add @thesa/command-palette
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { CommandPalette } from "@/components/ui/command-palette/component";

export function Example() {
  const [open, setOpen] = useState(false);
  return (
    <CommandPalette
      open={open}
      onOpenChange={setOpen}
      items={[
        { id: "deploy", label: "Deploy production", group: "Workspace", shortcut: "⌘D" },
        { id: "theme", label: "Switch theme", group: "Preferences", shortcut: "⌘J" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `open` | `boolean` | — | Controls whether the command palette is open. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called when the palette requests dismissal or state change. |
| `items` | `ReadonlyArray<CommandPaletteItem>` | — | Selectable command items with optional group, meta, and shortcut. |
| `placeholder` | `string?` | `"Type a command or search..."` | Search input placeholder text. |
| `emptyText` | `string?` | `"No matching commands."` | Message rendered when no items match the query. |
| `inlinePreview` | `boolean?` | `false` | Renders an inline card stage instead of a modal <dialog> without stealing focus. |
| `query` | `string?` | — | Controlled search query string. |
| `onQueryChange` | `((query: string) => void)?` | — | Fired when the search query updates. |
| `activeIndex` | `number?` | — | Optional controlled active row index for previews. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind panel content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cp-surface` | `var(--card)` | Floating panel surface color. |
| `--cp-backdrop` | `color-mix(in srgb, var(--background) 68%, transparent)` | Blurred backdrop dim tint. |
| `--cp-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed search input and footer tonal well. |
| `--cp-pill` | `color-mix(in srgb, var(--foreground) 9.5%, transparent)` | Sculpted gliding active row highlight capsule. |
| `--cp-radius` | `var(--radius-dialog)` | Outer corner radius of the command panel. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | true \| false | Current open state. |
| `data-state` | open \| closed | Lifecycle state. |
| `data-preview` | inline | Present when rendered in inlinePreview mode. |

- Uses native <dialog> top-layer modal behavior with blurred backdrop fade, Escape dismissal, focus restoration, and container-only scrollTop keeping.

### Motion

- **palette open / close** — 220ms backdrop blur-dim fade + spring(stiffness: 420, damping: 28) scale(0.96 -> 1) / 130ms close; out(3) + spring. Reduced motion: instant open and close without scale or translateY.
- **search results filter or open** — 220ms + stagger(28ms); out(3). Reduced motion: instant result list rendering without fade-rise.
- **active row hover or keyboard navigation** — spring(stiffness: 460, damping: 29); spring. Reduced motion: instant translate3d placement.

### Fallback

Panel and backdrop appear immediately without scale spring or staggered list fade-rise, and active row highlight snaps cleanly without glide.
