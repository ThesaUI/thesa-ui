# TOC Spy

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/toc-spy-dark.png">
  <img alt="TOC Spy" src="../../assets/toc-spy-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## TOC Spy

Borderless table-of-contents wayfinding panel with a spring-gliding glowing beacon orb, soft active highlight capsule, and subtle hover nudge.

### Install

```bash
npx shadcn@latest add @thesa/toc-spy
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { TocSpy } from "@/components/ui/toc-spy/component";

export function Example() {
  return (
    <TocSpy
      defaultActiveId="architecture"
      items={[
        { id: "architecture", label: "Architecture", depth: 1 },
        { id: "tokens", label: "Design tokens", depth: 2 }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; depth?: 1 \| 2 }>` | — | Heading outline entries with optional nesting depth. |
| `activeId` | `string` | — | Controlled active heading identifier. |
| `defaultActiveId` | `string` | — | Initial uncontrolled active heading identifier. |
| `onSelect` | `(id: string) => void` | — | Callback fired when a table-of-contents item is activated. |
| `title` | `string` | `"On this page"` | Optional eyebrow heading displayed above the list. |
| `ariaLabel` | `string` | — | Accessible label for the navigation landmark. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the panel. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--toc-pill-bg` | `color-mix(8% foreground in transparent)` | Active heading highlight capsule fill. |
| `--toc-beacon` | `var(--gold)` | Gliding beacon orb core color. |
| `--toc-beacon-halo` | `color-mix(42% gold in transparent)` | Soft luminous halo around the beacon orb. |
| `--toc-radius` | `var(--radius-4)` | Corner radius of the active highlight capsule. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | active \| idle | Whether a heading is currently active. |
| `data-active-id` | string | Currently active heading ID. |
| `data-active` | true \| false | Marks the active heading button. |
| `data-depth` | 1 \| 2 | Indentation hierarchy level for each heading. |

- Uses a floating glowing beacon orb and soft pill highlight instead of static vertical border lines.
- Supports ArrowUp, ArrowDown, Home, and End keyboard navigation.

### Motion

- **Active heading change** — spring(stiffness: 420, damping: 28) + 340ms beacon pulse; spring + out(3). Reduced motion: instant integer placement without glide or pulse.
- **Item pointer hover** — spring(stiffness: 480, damping: 26); spring. Reduced motion: no horizontal nudge.

### Fallback

Positions the beacon orb and active highlight capsule immediately on the selected heading without spring glide or hover nudge when reduced motion is active.
