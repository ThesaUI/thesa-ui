# Float Menu

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/dropdown-menu-dark.png">
  <img alt="Float Menu" src="../../assets/dropdown-menu-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Anchored floating popover with dynamic transform-origin spring pop-in and a gliding luminous hover highlight capsule.

### Install

```bash
npx shadcn@latest add @thesa/float-menu
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { FloatMenu } from "@/components/ui/float-menu/component";

export function Example() {
  return (
    <FloatMenu
      trigger="Actions"
      side="bottom"
      align="start"
      items={[
        { id: "edit", label: "Rename file", shortcut: "⌘R" },
        { id: "duplicate", label: "Duplicate", shortcut: "⌘D" },
        { id: "delete", label: "Delete", shortcut: "⌘⌫", separator: true, destructive: true }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `trigger` | `ReactNode` | — | Label or content rendered inside the sculpted trigger button. |
| `items` | `ReadonlyArray<FloatMenuItem>` | — | Menu entries supporting shortcuts, group spacing, disabled, and destructive flags. |
| `align` | `"start" \| "end"?` | `"start"` | Horizontal alignment and dynamic transform-origin anchor edge. |
| `side` | `"bottom" \| "top"?` | `"bottom"` | Vertical placement side updating transform-origin across all four anchor corners. |
| `open` | `boolean?` | — | Controlled open state. |
| `defaultOpen` | `boolean?` | `false` | Initial open state when uncontrolled. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Fired when the menu opens or closes. |
| `activeIndex` | `number?` | — | Controlled active item index for previews. |
| `autoFocusMenu` | `boolean?` | `true` | Focuses the menu surface when opened; set false for non-stealing previews. |
| `showChevron` | `boolean?` | `true` | Renders an animated 180-degree rotating chevron in the trigger. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind menu items. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--fm-surface` | `var(--card)` | Floating popover and trigger background. |
| `--fm-capsule` | `color-mix(in srgb, var(--foreground) 9%, transparent)` | Gliding active item capsule fill. |
| `--fm-capsule-sheen` | `color-mix(in srgb, var(--foreground) 24%, transparent)` | Luminous hover sheen sweep inside the active capsule. |
| `--fm-capsule-danger` | `color-mix(in srgb, var(--destructive) 15%, transparent)` | Active capsule tint for destructive items. |
| `--fm-radius` | `var(--radius-5)` | Corner radius of the floating popover. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-open` | true \| false | Current menu visibility. |
| `data-align` | start \| end | Horizontal popover alignment relative to trigger. |
| `data-side` | bottom \| top | Vertical popover placement and transform-origin edge. |
| `data-destructive` | true \| false | Marks destructive rows and capsule tint. |

- Supports all four dynamic transform-origin anchors (top left, top right, bottom left, bottom right) via side and align.
- Supports full arrow/Home/End/Enter/Space/Escape keyboard navigation and outside-pointer dismissal.

### Motion

- **popover open / close** — spring(520, 28) open / 110ms close; spring(stiffness: 520, damping: 28). Reduced motion: instant mount/unmount without scale or translateY.
- **item hover or focus navigation** — spring(520, 30) + 380ms sheen; spring(stiffness: 520, damping: 30). Reduced motion: instant translate3d capsule positioning without sheen sweep.
- **trigger press and chevron toggle** — spring(460, 24); spring. Reduced motion: static button and instant chevron orientation.

### Fallback

Popover appears immediately without scale spring and active capsule highlight snaps directly to the selected row.

## 3D effect

A Three.js layer for Dropdown Menu: depth planes that unfold behind the panel, a refractive edge and a light wake beside the active row.

### Install

```bash
npx shadcn@latest add @thesa/dropdown-menu-folded-space
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { DropdownMenu, type DropdownMenuEntry } from "@/components/ui/dropdown-menu/component";
import { FoldedSpace } from "@/components/ui/dropdown-menu-folded-space/component";

const items: DropdownMenuEntry[] = [
  { id: "rename", label: "Rename", shortcut: "R" },
  { id: "docs", label: "Documentation", href: "/docs" },
  { type: "separator", id: "sep" },
  { id: "delete", label: "Delete", destructive: true },
];

export function Example() {
  return <DropdownMenu label="Actions" items={items} onSelect={(id) => console.log(id)} effect={<FoldedSpace />} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | `theme token` | Ink of the planes, edge and wake. |
| `--folded-space-bleed` | `36px` | How far the effect layer reaches past the panel. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Unfold and wake timing. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Wake tail and selection flash timing. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root: WebGL state; the static CSS layer shows unless ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-gl-fallback` | — | Marks the static CSS layer. |
| `data-side` | bottom \| top | Mirrored from the menu panel onto the effect root. |
| `data-row` | — | On the effect root while a row is highlighted. |

- Pass it as the effect prop of DropdownMenu; it reads data-state, data-side, data-selecting, data-active, --menu-active-y and --menu-active-h from the panel.
- Recolour with --foreground on the menu panel, or color on .thesa-folded-space.
- --folded-space-bleed is declared on .thesa-folded-space itself; override it there with a more specific selector (.thesa-folded-space.my-class).
- Leave about 36px of viewport room around the menu for the full effect.
- --folded-space-ink is written by the component; do not set it.
- Reduced motion or no WebGL shows static CSS planes and bars beside the active row.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state open or closed** — planes unfold with a 0.9 x --motion-panel time constant and fold with 0.5 x; exponential ease-out in the frame loop. Reduced motion: no canvas; static CSS planes.
- **host data-active change** — wake head follows with 0.35 x --motion-panel, its tail with 0.35 x --motion-reveal; exponential ease-out. Reduced motion: static bars jump to the row.
- **host data-selecting** — edge flash over 0.9 x --motion-reveal; linear decay. Reduced motion: no flash.

### Fallback

Without WebGL, with a lost context or under reduced motion static CSS planes and bars beside the active row replace the canvas. The menu stays fully usable.

## Standard

An action menu on the native popover: perspective unfold, staggered rows, a gliding focus marker and a compressing select, with a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/dropdown-menu
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { DropdownMenu, type DropdownMenuEntry } from "@/components/ui/dropdown-menu/component";

const items: DropdownMenuEntry[] = [
  { id: "rename", label: "Rename", shortcut: "R" },
  { id: "docs", label: "Documentation", href: "/docs" },
  { type: "separator", id: "sep" },
  { id: "delete", label: "Delete", destructive: true },
];

export function Example() {
  return <DropdownMenu label="Actions" items={items} onSelect={(id) => console.log(id)} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — | Trigger content; it also names the menu. |
| `items` | `DropdownMenuEntry[]` | — | Items { type?: "item"; id: string; label: string; shortcut?: string; disabled?: boolean; destructive?: boolean; href?: string; onSelect?: () => void } and separators { type: "separator"; id: string }. shortcut is visual only. No submenus. |
| `open` | `boolean?` | — | Controlled visibility. Controlled opening does not move focus. |
| `onOpenChange` | `((open: boolean) => void)?` | — | Called when the trigger, a selection, Escape, Tab, focus leaving or an outside press asks for a change. |
| `activeId` | `string \| null?` | — | Controlled highlighted item id. |
| `onActiveChange` | `((id: string \| null) => void)?` | — | Called when focus or pointer highlights a row. |
| `onSelect` | `((id: string) => void)?` | — | Called with the chosen item id, after the item's own onSelect. |
| `disabled` | `boolean?` | `false` | Disables the trigger. |
| `effect` | `ReactNode?` | — | Decorative layer around the menu panel (aria-hidden, no pointer events), such as <FoldedSpace />. |
| `className` | `string?` | — | Merged onto the menu panel (not the trigger). |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--card` | `theme token` | Panel and trigger surface. |
| `--foreground` | `theme token` | Main ink: text, indicators and focus outlines. |
| `--muted-foreground` | `theme token` | Secondary and disabled text. |
| `--border` | `theme token` | Hairline borders and separators. |
| `--destructive-text` | `theme token` | Destructive item text and marker tint. |
| `--font-sans` | `theme token` | Font family. |
| `--font-mono` | `theme token` | Shortcut font. |
| `--text-body-s` | `theme token` | Text size. |
| `--thesa-ui-weight` | `theme token` | Weight of control labels. |
| `--thesa-btn-radius` | `theme token` | Trigger and button radius. |
| `--radius-5` | `theme token` | Panel radius. |
| `--radius-3` | `theme token` | Row and marker radius. |
| `--shadow-lg` | `theme token` | Panel shadow. |
| `--motion-press` | `theme token (75ms fallback in JS)` | Short step used for exits and staggers. |
| `--motion-menu` | `theme token (140ms fallback in JS)` | Close fade. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Base animation duration. |
| `--ease-out` | `theme token` | Easing of the animations (a cubic-bezier() value). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | On the trigger and the panel. |
| `data-open` | — | On the open panel. |
| `data-side` | bottom \| top | On the panel once placed. |
| `data-selecting` | — | On the panel while a chosen item closes it. |
| `data-active` | highlighted item id | On the panel; on the highlighted item it is an empty attribute. |
| `data-destructive` | — | On destructive items and on the marker over them. |
| `data-id` | item id | On each item. |

- Needs the THESA theme tokens (colours, spacing, radius, type, motion) to be defined in the app.
- className styles the panel only (width: min 13rem, max 20rem). Style the trigger with .thesa-menu-trigger. Component styles are single-class rules, so override with a more specific selector (for example .thesa-menu.my-class) or rely on stylesheet order.
- The panel is a native popover in the top layer, positioned under the trigger, flipped above and kept in the viewport; parent overflow does not clip it. Do not give it a display rule.
- The panel publishes --menu-active-y and --menu-active-h (highlighted row position); read them, do not set them.
- Rows are at least 36px high, 44px on coarse pointers.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **menu opens** — perspective unfold over 2 x --motion-panel; rows fade in over --motion-panel, staggered by half --motion-press; var(--ease-out). Reduced motion: appears at once.
- **highlighted row changes** — marker glides over --motion-panel; var(--ease-out). Reduced motion: marker jumps.
- **menu closes or an item is chosen** — --motion-menu fade; choosing compresses over --motion-panel plus --motion-press; var(--ease-out). Reduced motion: disappears at once.

### Fallback

Reduced motion runs no Anime.js: the menu appears and disappears at once and the marker jumps to the highlighted row.
