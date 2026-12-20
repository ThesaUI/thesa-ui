# Keycap Checkbox

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/checkbox-dark.png">
  <img alt="Keycap Checkbox" src="../../assets/checkbox-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Sculpted keycap checkbox with fast SVG checkmark or dash draw, spring tile pop, luminous bevel, and radial starlight sparkle burst.

### Install

```bash
npx shadcn@latest add @thesa/keycap-checkbox
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { KeycapCheckbox } from "@/components/ui/keycap-checkbox/component";

export function Example() {
  return (
    <KeycapCheckbox
      label="Enforce signed commits"
      description="Require verified GPG signatures on protected branches."
      defaultChecked
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode?` | — | Primary label rendered beside the checkbox. |
| `description` | `ReactNode?` | — | Secondary helper text linked via aria-describedby. |
| `error` | `ReactNode?` | — | Validation error text; switches keycap to destructive intent. |
| `checked` | `boolean?` | — | Controlled checked state. |
| `defaultChecked` | `boolean?` | `false` | Initial checked state when uncontrolled. |
| `indeterminate` | `boolean?` | `false` | Sets native indeterminate property and draws horizontal dash. |
| `sparkle` | `boolean?` | `true` | Emits a mini radial starlight and dot sparkle burst around the tile when checked. |
| `onCheckedChange` | `((checked: boolean) => void)?` | — | Called when checked state changes via input or form reset. |
| `effect` | `ReactNode?` | — | Optional background decorative layer behind the control row. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cb-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Unchecked recessed keycap well surface. |
| `--cb-bg-checked` | `var(--foreground)` | Center-out inverted fill bloom surface. |
| `--cb-fg-checked` | `var(--background)` | SVG checkmark and dash stroke color. |
| `--cb-spark-star` | `color-mix(in srgb, var(--foreground) 74%, var(--gold))` | 4-point starlight particle color. |
| `--cb-spark-dot` | `var(--gold)` | Secondary radial burst dot color. |
| `--cb-radius` | `var(--radius-2)` | Keycap corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | unchecked \| checked \| indeterminate | Visual selection state. |
| `data-checked` | true \| false | Native checked flag. |
| `data-indeterminate` | true \| false | Mixed selection flag. |
| `data-invalid` | true \| false | Validation error state. |
| `data-disabled` | true \| false | Disabled or inside disabled fieldset. |

- Hit area maintains a minimum 32x32px target even when rendered without a label.

### Motion

- **pointer hover and press on checkbox row** — spring settle; spring(stiffness: 520, damping: 24). Reduced motion: instant scale change with no spring.
- **checked or indeterminate state toggle** — 180-230ms; spring(stiffness: 560, damping: 19, mass: 0.8). Reduced motion: instant inverted fill and glyph swap.
- **transition into checked state** — 360-440ms; out(3). Reduced motion: burst ring and starlight particles suppressed completely.

### Fallback

Inverted fill and checkmark or indeterminate strokes swap immediately without bloom, spring pop, or sparkle burst.

## 3D effect

A Three.js layer for Checkbox: geometric fragments assemble around the box when checked and disperse when cleared.

### Install

```bash
npx shadcn@latest add @thesa/checkbox-particle-assembly
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Checkbox } from "@/components/ui/checkbox/component";
import { ParticleAssembly } from "@/components/ui/checkbox-particle-assembly/component";

export function Example() {
  return (
    <Checkbox label="Accept terms" effect={<ParticleAssembly />} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The effect reads the closest ancestor with data-state (unchecked\|checked\|indeterminate), its data-disabled, and pointer enter/leave on the surrounding label. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--particle-assembly-bleed` | `28px` | How far the layer extends outside the box. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root. The static CSS fallback is hidden only when ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-state` | unchecked \| checked \| indeterminate | Mirrored from the host onto the effect root. |
| `data-disabled` | — | Mirrored from the host. |

- Fragments and fallback use --foreground as seen by the effect root; set --foreground on the effect's className to recolor only the effect.
- Override the effect's variables with a selector more specific than its own, for example .particle-assembly.my-effect, and pass className="my-effect" to the effect.
- The effect extends past the host by its bleed. Leave at least that much free space around it and avoid ancestors with overflow: hidden, which clip it.
- It widens the checkbox's column gap to var(--space-6) and adds space under a CheckboxGroup legend.
- Pass it as the effect prop of Checkbox.
- WebGL runs on the shared gl-kit stage; three is installed through the gl-kit-three registry dependency.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state change** — fragments converge, regroup or disperse over 1.4 x --motion-reveal with a stagger; cubic ease-out in the frame loop. Reduced motion: no canvas; the static dashed frame shows.
- **pointer enter on the label while unchecked** — a faint cloud gathers over 1.4 x --motion-reveal; cubic ease-out. Reduced motion: no hover motion.

### Fallback

Without WebGL, with a lost context or under reduced motion a static dashed frame replaces the canvas: all sides when checked, two sides when mixed. The checkbox stays fully usable.

## Standard

A native checkbox with drawn check, retract and indeterminate bar choreography, a group fieldset and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/checkbox
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Checkbox, CheckboxGroup } from "@/components/ui/checkbox/component";

export function Example() {
  return (
    <CheckboxGroup legend="Notifications">
      <Checkbox label="Email" description="One summary a day." name="email" defaultChecked />
      <Checkbox label="SMS" name="sms" onCheckedChange={(checked) => console.log(checked)} />
    </CheckboxGroup>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode?` | — | Visible label and accessible name; clicking it toggles the box. |
| `description` | `ReactNode?` | — | Secondary text linked with aria-describedby. |
| `checked` | `boolean?` | — | Controlled checked value. |
| `defaultChecked` | `boolean?` | `false` | Initial value when uncontrolled. |
| `indeterminate` | `boolean?` | `false` | Mixed state; stays mixed while true. |
| `onCheckedChange` | `(checked: boolean) => void?` | — | Called with the new value after a user change. |
| `disabled` | `boolean?` | `false` | Native disabled. |
| `effect` | `ReactNode?` | — | Layer around and behind the box (aria-hidden, no pointer events). Public DOM contract on the .thesa-checkbox__control host: data-state (unchecked\|checked\|indeterminate) and data-disabled (set by the disabled prop; a disabled fieldset shows only through :disabled). |
| `className` | `string?` | — | Merged onto the wrapping label. |
| `CheckboxGroup` | `{ legend: ReactNode } & FieldsetHTMLAttributes` | — | Named export: fieldset and legend for related checkboxes. |
| `onChange` | `ChangeEventHandler<HTMLInputElement>?` | — | Native change handler, called before onCheckedChange. |
| `aria-labelledby` | `string?` | — | Replaces the label text as the accessible name. |
| `aria-describedby` | `string?` | — | Joined with the description id. |
| `ref` | `Ref<HTMLInputElement>?` | — | Forwarded to the native input. Other input attributes (name, value, required, id) pass through; type and children are omitted. |
| `legend` | `ReactNode` | — | CheckboxGroup only: required name of the fieldset. CheckboxGroup also accepts fieldset attributes, including disabled and className. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cb-well` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Unchecked sculpted well background. |
| `--cb-checked-bg` | `var(--foreground)` | Checked and indeterminate box fill. |
| `--cb-checked-mark` | `var(--background)` | Checkmark and indeterminate bar stroke color. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | unchecked \| checked \| indeterminate | On .thesa-checkbox__control. |
| `data-disabled` | — | On .thesa-checkbox__control when the disabled prop is set (not for a disabled fieldset; use :disabled). |

- No component-specific CSS variables. The box and mark use --foreground and --background; override those on .thesa-checkbox__control to recolor only the box.
- Label weight comes from --thesa-ui-weight; the description uses --muted-foreground.
- className goes on the root label. The box is 22px and the mark SVG is sized to match, so resizing means overriding .thesa-checkbox__control, __mark and __input together.
- Without a visible label, pass aria-label.
- Colors, radii, spacing and motion come from THESA tokens (--foreground, --background, --motion-*, --ease-out and others), so changing those tokens in your theme restyles the component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **state change to checked** — box settles over --motion-reveal; the check draws over --motion-reveal after a --motion-panel delay; var(--ease-out); spring for the box settle (press feedback). Reduced motion: instant fill and mark.
- **state change to indeterminate** — bar grows from the centre over two --motion-panel; box settles over --motion-reveal; var(--ease-out); spring for the box settle. Reduced motion: instant bar.
- **state change away from checked** — mark retracts over --motion-panel; var(--ease-out). Reduced motion: mark disappears instantly.

### Fallback

Reduced motion runs no Anime.js: the box fill, check mark and indeterminate bar change instantly.
