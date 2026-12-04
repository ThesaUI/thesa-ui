# Input

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/input-dark.png">
  <img alt="Input with its 3D effect" src="../../assets/input-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A native input with a settling label, focus trace, error and success choreography, plus a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/input
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Input } from "@/components/ui/input/component";

export function Example() {
  return (
    <Input label="Email" type="email" name="email" hint="We only use it for receipts." required />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — | Visible label tied to the input. |
| `hint` | `ReactNode?` | — | Assistive text, linked with aria-describedby. |
| `error` | `ReactNode?` | — | Replaces the hint, sets aria-invalid and data-state="error". |
| `success` | `ReactNode?` | — | Message, or true for the mark alone (the hint stays visible); sets data-state="success". Ignored while error is set. |
| `effect` | `ReactNode?` | — | Layer behind the field (aria-hidden, no pointer events). Public DOM contract on the field wrapper: data-state (idle\|error\|success), data-focused, data-filled, data-disabled, data-readonly; input events bubble through it. |
| `type` | `string?` | `"text"` | Native input type: text, email, password, search and others. |
| `required` | `boolean?` | `false` | Native required; the label shows an asterisk. |
| `disabled` | `boolean?` | `false` | Native disabled. |
| `readOnly` | `boolean?` | `false` | Native read-only; dashed border. |
| `autoComplete` | `string?` | — | Native autocomplete. All other input attributes except size pass through too. |
| `className` | `string?` | — | Merged onto the root wrapper. |
| `id` | `string?` | `generated` | Input id; also the base of the message id. |
| `value` | `string \| number \| readonly string[]?` | — | Controlled native value. |
| `defaultValue` | `string \| number \| readonly string[]?` | — | Initial uncontrolled value. |
| `placeholder` | `string?` | — | Native placeholder; visible only while the input is focused. |
| `onChange` | `ChangeEventHandler<HTMLInputElement>?` | — | Native change handler. |
| `onInput` | `FormEventHandler<HTMLInputElement>?` | — | Called on input, before the component updates data-filled. |
| `onFocus` | `FocusEventHandler<HTMLInputElement>?` | — | Called on focus, before the border trace starts. |
| `onBlur` | `FocusEventHandler<HTMLInputElement>?` | — | Native blur handler. |
| `aria-describedby` | `string?` | — | Joined with the id of the hint, error or success message. |
| `ref` | `Ref<HTMLInputElement>?` | — | Forwarded to the native input. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--input-edge` | `color-mix(in srgb, var(--foreground) 50%, var(--background))` | Border, focus outline, trace and mark color. Declared on .thesa-input__field; error uses var(--destructive-text), success var(--success-text). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| error \| success | On the root and on .thesa-input__field. |
| `data-focused` | — | On the field while focused. |
| `data-filled` | — | On the field while it has a value. |
| `data-disabled` | — | On the field when disabled. |
| `data-readonly` | — | On the field when read-only. |

- Set --input-edge on the field, not the root: .my-input .thesa-input__field[data-state="idle"] { --input-edge: var(--border); }. The idle focus outline and trace use var(--foreground) directly.
- The root is width: 100% with max-width: 20rem; override max-width through className. The control is 56px high, and the label and mark are positioned for that height.
- There is no size prop; the native size attribute is omitted from the type.
- Colors, radii, spacing and motion come from THESA tokens (--foreground, --background, --motion-*, --ease-out and others), so changing those tokens in your theme restyles the component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **input focus** — --motion-reveal plus three --motion-panel for one border lap; var(--ease-out). Reduced motion: no trace; the focus outline remains.
- **focus or value present** — --motion-panel label settle; var(--ease-out). Reduced motion: label moves at once.
- **data-state change** — --motion-reveal error shake or success ring and check; --motion-panel message entrance; var(--ease-out); var(--ease-linear) for the shake. Reduced motion: static border, mark and message.

### Fallback

Reduced motion runs no Anime.js and no label transition: the label changes position at once, errors show a thick border, mark and message, success shows a colored border and a drawn check.

## 3D effect

A Three.js layer for Input: a liquid membrane around the field with a focus wave, typing pulses, error tension and a success trace.

### Install

```bash
npx shadcn@latest add @thesa/input-fluid-field
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Input } from "@/components/ui/input/component";
import { FluidField } from "@/components/ui/input-fluid-field/component";

export function Example() {
  return (
    <Input label="Email" type="email" effect={<FluidField />} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The effect reads the closest ancestor with data-state, plus data-focused, data-filled, data-disabled, data-readonly, bubbling input events (value length only) and pointerdown position. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--fluid-field-bleed` | `24px` | How far the layer extends outside the field. |
| `--fluid-field-color` | `var(--foreground)` | Membrane and ring color; error uses var(--destructive), success var(--success). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root. The static CSS fallback is hidden only when ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-state` | idle \| error \| success | Mirrored from the host onto the effect root. |
| `data-focused` | — | Mirrored from the host. |
| `data-disabled` | — | Mirrored from the host. |

- Override the effect's variables with a selector more specific than its own, for example .fluid-field.my-effect, and pass className="my-effect" to the effect. To recolor error or success, include [data-state="error"] or [data-state="success"] in the selector.
- The color is re-read on host attribute changes, on class or data-theme changes of <html>, and on color scheme changes.
- The effect extends past the host by its bleed. Leave at least that much free space around it and avoid ancestors with overflow: hidden, which clip it. Input adds extra margin above its message when an effect is present.
- Pass it as the effect prop of Input; it needs an ancestor with data-state.
- WebGL runs on the shared gl-kit stage; three is installed through the gl-kit-three registry dependency.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-focused** — wave settles over 2.2 x --motion-reveal; quadratic ease-out in the frame loop. Reduced motion: no canvas; static ring.
- **host input event** — pulse decays with a --motion-panel time constant; exponential ease-out. Reduced motion: no pulse.
- **host data-state change** — error ripple over 1.4 x --motion-reveal; success trace over 2 x --motion-reveal; quadratic ease-out; linear trace. Reduced motion: static colored ring.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS ring replaces the canvas; it thickens on focus and takes the error or success color. The input stays fully usable.
