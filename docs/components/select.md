# Select

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/select-dark.png">
  <img alt="Select with its 3D effect" src="../../assets/select-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A single-choice select with groups and type-ahead, an unfolding panel, a gliding focus marker and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/select
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Select } from "@/components/ui/select/component";

export function Example() {
  return (
    <Select
      label="Fruit"
      name="fruit"
      options={[
        { value: "apple", label: "Apple" },
        { label: "Citrus", options: [{ value: "lime", label: "Lime" }, { value: "yuzu", label: "Yuzu", disabled: true }] },
      ]}
      onValueChange={(value) => console.log(value)}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — | Visible label naming the control. |
| `options` | `SelectEntry[]` | — | Options {value, label, disabled?} and groups {label, options}. Values must be unique. |
| `value` | `string?` | — | Controlled value. |
| `defaultValue` | `string?` | — | Initial uncontrolled value. |
| `onValueChange` | `(value: string) => void?` | — | Called when a different option is chosen. |
| `placeholder` | `string?` | `"Select an option"` | Shown while nothing is chosen. |
| `name` | `string?` | — | Submits the value with a form. |
| `disabled` | `boolean?` | `false` | Disables the control. |
| `native` | `boolean \| "auto"?` | `"auto"` | Render the platform select; auto does so for coarse pointers. The effect, open and activeValue apply only to the custom listbox. |
| `open` | `boolean?` | — | Controlled listbox visibility. |
| `onOpenChange` | `(open: boolean) => void?` | — | Called when interaction asks to open or close. |
| `activeValue` | `string \| null?` | — | Controlled highlighted option. |
| `onActiveChange` | `(value: string \| null) => void?` | — | Called when keyboard or pointer highlights an option. |
| `effect` | `ReactNode?` | — | Layer around the panel (aria-hidden, no pointer events). Public DOM contract on the panel: data-state (open\|closed), data-open, data-side (bottom\|top), data-selecting (present while a chosen option closes the panel), data-active (highlighted value), and --select-active-y / --select-active-h (highlighted row inside the panel). |
| `className` | `string?` | — | Merged onto the root. |
| `required` | `boolean?` | `false` | The form cannot submit until a value is chosen. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--select-active-y` | — | Read only: top of the highlighted row inside the panel, written by the component. |
| `--select-active-h` | — | Read only: height of the highlighted row, written by the component. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closed | On the trigger button and the panel. |
| `data-open` | — | On the panel while open. |
| `data-side` | bottom \| top | On the panel. |
| `data-selecting` | — | On the panel while a chosen option closes it. |
| `data-active` | option value | On the panel; the highlighted option element also gets an empty data-active. |
| `data-placeholder` | — | On the trigger value while nothing is chosen. |

- Colors use --card, --border, --foreground and --muted-foreground; the trigger radius is --thesa-btn-radius.
- className goes on the root (min-width: 14rem). Style parts with .my-select .thesa-select__trigger, __panel, __option, __marker.
- The panel is a native popover in the top layer, at most min(22rem, 100vw - 16px) wide; the list is at most min(18rem, 50vh) high. Do not set display on .thesa-select__panel.
- The component takes no ref and does not pass other attributes through.
- Colors, radii, spacing and motion come from THESA tokens (--foreground, --background, --motion-*, --ease-out and others), so changing those tokens in your theme restyles the component.
- The ref and any other button attribute (id, onBlur, aria-*, data-*) are forwarded to the trigger, or to the native select on touch devices.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **listbox opens** — unfold over 2 x --motion-panel; rows over --motion-panel, staggered by a third of --motion-press; var(--ease-out). Reduced motion: appears at once.
- **highlighted option changes** — marker glides over --motion-panel; var(--ease-out). Reduced motion: marker jumps.
- **option chosen or listbox closes** — chosen row compresses over 1.5 x --motion-panel, then the panel folds over --motion-menu; var(--ease-out). Reduced motion: disappears at once.

### Fallback

Reduced motion runs no Anime.js: the panel appears and disappears at once and the marker jumps. Touch-first devices get the platform select.

## 3D effect

A Three.js layer for Select: index cards stacked in depth with restrained parallax, an edge ruler and a focus plane with brackets that lock on the chosen row.

### Install

```bash
npx shadcn@latest add @thesa/select-spatial-index
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Select } from "@/components/ui/select/component";
import { SpatialIndex } from "@/components/ui/select-spatial-index/component";

export function Example() {
  return (
    <Select
      label="Fruit"
      options={[{ value: "apple", label: "Apple" }, { value: "lime", label: "Lime" }]}
      effect={<SpatialIndex />}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The effect reads the closest ancestor with data-state (open\|closed), its data-side, data-selecting, data-active, --select-active-y / --select-active-h, and pointer movement over it. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--spatial-index-bleed` | `36px` | How far the layer extends outside the panel. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root. The static CSS fallback is hidden only when ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-row` | — | On the effect root while the host has a highlighted row. |

- The ink is the effect root's CSS color (default var(--foreground)); set color through its className to recolor. --spatial-index-ink is written inline by the component.
- Override the effect's variables with a selector more specific than its own, for example .spatial-index.my-effect, and pass className="my-effect" to the effect.
- The effect extends past the host by its bleed. Leave at least that much free space around it and avoid ancestors with overflow: hidden, which clip it. Here the host is the open listbox panel.
- The effect only appears with the custom listbox. Touch-first devices get the platform select unless native={false}.
- Pass it as the effect prop of Select.
- WebGL runs on the shared gl-kit stage; three is installed through the gl-kit-three registry dependency.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state open or closed** — cards step out with a 0.9 x --motion-panel time constant and fold with 0.5 x; exponential ease-out in the frame loop. Reduced motion: no canvas; static CSS card edges.
- **host data-active change or pointer move** — focus plane follows with 0.35 x --motion-panel; parallax with --motion-panel; exponential ease-out. Reduced motion: static bars jump to the row; no parallax.
- **host data-selecting** — brackets lock with 0.35 x --motion-panel; flash decays over --motion-reveal; exponential ease-out and linear decay. Reduced motion: no lock or flash.

### Fallback

Without WebGL, with a lost context or under reduced motion static CSS card edges and bars beside the active row replace the canvas. The select stays fully usable.
