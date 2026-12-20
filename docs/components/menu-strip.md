# Menu Strip

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/menu-strip-dark.png">
  <img alt="Menu Strip" src="../../assets/menu-strip-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Menu Strip

Desktop-style compact menubar with a gliding trigger pill, instant cross-menu hover switching, spring pop-out panels, and a gliding row capsule.

### Install

```bash
npx shadcn@latest add @thesa/menu-strip
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { MenuStrip } from "@/components/ui/menu-strip/component";

export function Example() {
  return (
    <MenuStrip
      menus={[
        {
          id: "file",
          label: "File",
          items: [
            { id: "new", label: "New Document", shortcut: "⌘N" },
            { id: "save", label: "Save Snapshot", shortcut: "⌘S" }
          ]
        }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `menus` | `ReadonlyArray<{ id: string; label: string; items: ReadonlyArray<{ id: string; label: string; shortcut?: string; destructive?: boolean; disabled?: boolean; onSelect?: () => void }> }>` | — | Top-level menubar menus and their actionable command rows. |
| `activeMenuId` | `string \| null` | — | Controlled identifier of the currently open menu. |
| `defaultActiveMenuId` | `string \| null` | `null` | Initial uncontrolled open menu ID. |
| `onActiveMenuChange` | `(id: string \| null) => void` | — | Callback fired whenever the open menu changes or closes. |
| `autoFocusMenu` | `boolean` | `true` | Focuses the open menu surface automatically for keyboard navigation. |
| `ariaLabel` | `string` | `"Application menu"` | Accessible label for the menubar role. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the menubar. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--menu-strip-bar-bg` | `color-mix(4.5% foreground in background)` | Recessed menubar pill background. |
| `--menu-strip-trigger-pill` | `color-mix(10% foreground in card)` | Gliding top trigger highlight capsule. |
| `--menu-strip-panel-bg` | `var(--card)` | Floating dropdown menu surface. |
| `--menu-strip-row-capsule` | `var(--surface-ghost-hover)` | Gliding active row highlight fill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | Whether a menu panel is open. |
| `data-open` | true \| false | Boolean open flag on the root wrapper. |

- Supports ArrowLeft/ArrowRight across menus, ArrowUp/ArrowDown across rows, Enter to select, and Escape to dismiss.
- Set autoFocusMenu={false} for non-interactive previews so focus is not stolen.

### Motion

- **Menubar trigger hover or switch** — spring(stiffness: 490, damping: 31); spring. Reduced motion: instant trigger highlight placement.
- **Menu panel open and row highlight glide** — spring(stiffness: 520, damping: 28) + row spring(stiffness: 500, damping: 32); spring. Reduced motion: instant panel reveal and integer row highlight.

### Fallback

Opens menus and moves active row highlights immediately without spring pop-outs or gliding capsules when reduced motion is active.
