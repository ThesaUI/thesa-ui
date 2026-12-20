# Nav Rail

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/nav-rail-dark.png">
  <img alt="Nav Rail" src="../../assets/nav-rail-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Nav Rail

Collapsible vertical application sidebar rail with a spring-gliding active pill capsule, grouped spacing, hover sheen, and staggered label reveals.

### Install

```bash
npx shadcn@latest add @thesa/nav-rail
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { NavRail } from "@/components/ui/nav-rail/component";

export function Example() {
  return (
    <NavRail
      defaultActiveId="overview"
      items={[
        { id: "overview", label: "Overview", icon: <span>O</span>, group: "Core" },
        { id: "deployments", label: "Deployments", icon: <span>D</span>, badge: "4", group: "Core" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ id: string; label: string; icon: ReactNode; badge?: string; group?: string; disabled?: boolean }>` | — | Navigation entries with icons, optional badges, and quiet group headings. |
| `activeId` | `string` | — | Controlled active item identifier. |
| `defaultActiveId` | `string` | — | Initial uncontrolled active item identifier. |
| `onActiveChange` | `(id: string) => void` | — | Callback fired when a navigation item is selected. |
| `collapsed` | `boolean` | — | Controlled collapsed state of the rail. |
| `defaultCollapsed` | `boolean` | `false` | Initial uncontrolled collapsed state. |
| `onCollapsedChange` | `(collapsed: boolean) => void` | — | Callback fired when the collapse toggle is triggered. |
| `collapsible` | `boolean` | `true` | Displays the rail header with the rotating collapse toggle button. |
| `ariaLabel` | `string` | — | Accessible label for the navigation landmark. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the rail surface. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--nav-rail-width` | `232px` | Expanded rail width. |
| `--nav-rail-collapsed-width` | `64px` | Collapsed icon-only rail width. |
| `--nav-rail-bg` | `var(--card)` | Sculpted vertical card surface. |
| `--nav-rail-pill-bg` | `color-mix(10% foreground in card)` | Elevated gliding active pill background. |
| `--nav-rail-radius` | `var(--radius-6)` | Outer rail container corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | expanded \| collapsed | Current expansion state of the rail. |
| `data-collapsed` | true \| false | Boolean reflection of collapsed state. |
| `data-active-id` | string | Currently selected item ID. |
| `data-active` | true \| false | Applied to the active item button. |

- Groups are separated with quiet vertical rhythm rather than horizontal divider lines.
- Supports ArrowUp, ArrowDown, Home, and End keyboard navigation across enabled items.

### Motion

- **Active navigation item change** — spring(stiffness: 430, damping: 29); spring. Reduced motion: instant integer placement without spring glide.
- **Collapse / expand toggle** — spring(stiffness: 440, damping: 25) + 210ms label stagger; spring + out(3). Reduced motion: static icon orientation and instant label visibility.

### Fallback

Snaps the active pill capsule and collapsed width immediately without spring motion or staggered label transitions when reduced motion is active.
