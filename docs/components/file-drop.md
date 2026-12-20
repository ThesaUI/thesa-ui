# File Drop

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/file-drop-dark.png">
  <img alt="File Drop" src="../../assets/file-drop-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## File Drop

Tactile drag-and-drop and file picker well with radial pointer spotlight, floating upload medallion, luminous drag halo, and staggered file pills.

### Install

```bash
npx shadcn@latest add @thesa/file-drop
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { FileDrop } from "@/components/ui/file-drop/component";

export function Example() {
  return (
    <FileDrop
      label="Design assets"
      accept=".png,.svg,.json"
      maxFiles={4}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `files` | `ReadonlyArray<FileDropFile>?` | — | Controlled list of attached files. |
| `defaultFiles` | `ReadonlyArray<FileDropFile>?` | `[]` | Initial attached files when uncontrolled. |
| `onFilesChange` | `((files: FileDropFile[]) => void)?` | — | Called when files are dropped, picked, removed, or reset. |
| `accept` | `string?` | — | Comma-separated file extensions or MIME types forwarded to the native input. |
| `multiple` | `boolean?` | `true` | Allows selecting or dropping multiple files. |
| `maxFiles` | `number?` | — | Caps the total number of attached files and renders a counter. |
| `label` | `ReactNode?` | — | Visible field label associated with the file input. |
| `hint` | `ReactNode?` | — | Helper caption rendered inside the drop surface. |
| `disabled` | `boolean?` | `false` | Disables browsing, dropping, and removing files. |
| `draggingPreview` | `boolean?` | `false` | Activates the luminous drag halo and lifted medallion for live previews. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered inside the drop surface. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--fd-well` | `color-mix(in srgb, var(--foreground) 4%, var(--background))` | Recessed drop well surface. |
| `--fd-halo-aura` | `color-mix(in srgb, var(--foreground) 14%, transparent)` | Airy luminous drag-over halo. |
| `--fd-progress-fill` | `var(--success)` | Attached file pill progress bar fill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| dragging \| populated | Current dropzone state. |
| `data-dragging` | true \| false | Active drag-over or preview state. |
| `data-disabled` | true \| false | Disabled or inherited fieldset disabled state. |

- Uses a clean sculpted tonal surface instead of harsh dashed wireframes or corner brackets.

### Motion

- **pointer hover or drag-over** — spring settle; spring(stiffness: 460, damping: 24, mass: 0.85). Reduced motion: instant surface border and halo highlight without floating motion.
- **adding files via drop or picker** — spring stagger + 540ms progress glide; spring(stiffness: 460, damping: 26, mass: 0.85) + out(3). Reduced motion: immediate pill render with static progress bar.

### Fallback

Surface hover, drag highlight, attached file pills, and progress bars render cleanly without spring or stagger motion.
