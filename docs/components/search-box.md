# Search Box

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/search-box-dark.png">
  <img alt="Search Box" src="../../assets/search-box-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Search Box

Sculpted search capsule with luminous focus ring, micro-rotating lens icon, spring clear and result-count pills, and loading shimmer sweep.

### Install

```bash
npx shadcn@latest add @thesa/search-box
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SearchBox } from "@/components/ui/search-box/component";

export function Example() {
  return (
    <SearchBox
      placeholder="Search components, docs, or tokens..."
      shortcut="⌘K"
      clearable
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `value` | `string?` | — | Controlled query string. |
| `defaultValue` | `string?` | — | Initial query string when uncontrolled. |
| `onValueChange` | `((value: string) => void)?` | — | Called whenever the query string changes via typing, clear, or form reset. |
| `onSubmitSearch` | `((value: string) => void)?` | — | Called when the user presses Enter inside the search input. |
| `placeholder` | `string?` | `"Search workspace..."` | Placeholder text shown when empty. |
| `shortcut` | `string?` | `"⌘K"` | Keycap hint displayed at the trailing edge when empty. |
| `loading` | `boolean?` | `false` | Activates the horizontal luminous shimmer sweep inside the capsule. |
| `resultCount` | `number?` | — | Optional live result count rendered in a spring-popping tabular pill. |
| `clearable` | `boolean?` | `true` | Shows a spring-animated clear pill while non-empty. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | Capsule vertical scale; sets data-size. |
| `elevated` | `boolean?` | `false` | Visually activates focus elevation and luminous ring without moving DOM focus. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered inside the capsule behind the input. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sb-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed resting capsule background. |
| `--sb-elevated` | `var(--card)` | Elevated focused capsule background. |
| `--sb-ring-aura` | `color-mix(in srgb, var(--foreground) 14%, transparent)` | Soft outer luminous focus halo. |
| `--sb-shimmer` | `linear-gradient(90deg, transparent, hsl(220 20% 100% / 0.14), transparent)` | Horizontal loading shimmer sweep gradient. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| filled \| focused \| loading | Current search capsule state. |
| `data-size` | sm \| md \| lg | Capsule height preset. |
| `data-focused` | true \| false | Active focus or elevated preview state. |
| `data-loading` | true \| false | Whether the loading shimmer sweep is active. |

- Uses a native <input type="search"> and participates in HTML form submit and reset.
- Loading shimmer automatically pauses when the tab is hidden or scrolled out of view.

### Motion

- **input focus or blur** — spring settle; spring(stiffness: 430, damping: 26, mass: 0.85). Reduced motion: instant luminous focus ring and elevated surface with no spring motion.
- **clear pill appear or result count update** — spring settle; spring(stiffness: 540, damping: 22, mass: 0.72). Reduced motion: instant opacity toggle without scale or rotation.
- **loading prop enabled** — 1280ms loop; inOut(2). Reduced motion: static faint highlight without continuous sweep.

### Fallback

Focus ring, clear pill, result badge, and subtle static loading tint render cleanly without spring or sweep motion.
