# Code Snippet

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/code-snippet-dark.png">
  <img alt="Code Snippet" src="../../assets/code-snippet-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Code Snippet

Sculpted layered code block with pill header, recessed inner code well, cursor-tracked glaze, and copy-to-checkmark burst confirmation.

### Install

```bash
npx shadcn@latest add @thesa/code-snippet
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { CodeSnippet } from "@/components/ui/code-snippet/component";

export function Example() {
  return (
    <CodeSnippet
      filename="tokens.ts"
      language="ts"
      code={"export const radius = 14;\nexport const motionMs = 180;"}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `code` | `string` | — | Source text displayed inside the recessed monospace well and written to the clipboard on copy. |
| `language` | `string` | — | Optional language tag displayed in a capsule pill inside the header. |
| `filename` | `string` | — | Optional filename or command label anchored on the left of the header. |
| `showLineNumbers` | `boolean` | `true` | Toggles the right-aligned tabular line number gutter. |
| `copyable` | `boolean` | `true` | Displays the integrated sculpted Copy trigger button in the header. |
| `copied` | `boolean` | — | Optional controlled copied state override for automated showcase loops. |
| `onCopied` | `() => void` | — | Callback invoked when copy confirmation triggers. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted beneath the glaze and code well. |
| `ref` | `Ref<HTMLDivElement>` | — | Forwarded reference to the outer sculpted card. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--code-snippet-bg` | `var(--card)` | Outer sculpted card background surface. |
| `--code-snippet-well-bg` | `color-mix(in srgb, var(--foreground) 3.5%, var(--background))` | Recessed inner code well surface. |
| `--code-snippet-spark` | `color-mix(in srgb, var(--success-text) 70%, hsl(0 0% 100%))` | Primary emerald starlight spark tint on copy confirmation. |
| `--code-snippet-spark-alt` | `color-mix(in srgb, var(--gold) 82%, hsl(0 0% 100%))` | Secondary gold starlight spark tint for crisp visibility in light and dark modes. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| hover \| copied | Reflects the current hover or copy confirmation state. |
| `data-copied` | true \| false | Indicates active copy confirmation state on both host and copy trigger. |
| `data-language` | string | Mirrors the optional language identifier for custom styling. |

- Surface glaze is isolated inside its own clipped container so the floating Copied pill and 4-star particle burst never clip at the top card edge.
- Clipboard writes guard navigator.clipboard for SSR and non-secure contexts while preserving full visual and aria-live confirmation.

### Motion

- **pointerenter / pointermove / pointerleave** — 200ms–260ms radial glaze opacity fade; outCubic. Reduced motion: Toggles glaze opacity statically without fade transition.
- **copy activation / copied=true** — 150ms icon cross-morph / 280ms checkmark draw / 500ms 4-star burst / spring Copied pill; inQuad / outCubic / spring(stiffness: 520, damping: 18, mass: 0.68). Reduced motion: Swaps icon and displays static Copied pill immediately with zero starlight burst.

### Fallback

Swaps the copy button icon, inline label, and floating Copied pill immediately with polite aria-live status and static hover glaze under reduced motion.
