# Autosize Textarea

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/textarea-dark.png">
  <img alt="Autosize Textarea" src="../../assets/textarea-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Auto-resizing sculpted textarea with an animated luminous focus ring, gliding label, glowing threshold counter pill, and error micro-shake.

### Install

```bash
npx shadcn@latest add @thesa/autosize-textarea
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { AutosizeTextarea } from "@/components/ui/autosize-textarea/component";

export function Example() {
  return (
    <AutosizeTextarea
      label="Release notes"
      placeholder="Summarize breaking changes and migration steps."
      maxLength={160}
      autoResize
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode?` | — | Visible label associated with the native textarea. |
| `hint` | `ReactNode?` | — | Helper copy linked via aria-describedby. |
| `error` | `ReactNode?` | — | Validation error text; turns well destructive and triggers a crisp micro-shake. |
| `maxLength` | `number?` | — | Native maxLength; enables the glowing counter pill with 80% warning and 100% limit states. |
| `showCount` | `boolean?` | — | Explicitly show or hide the floating counter pill. |
| `autoResize` | `boolean?` | `true` | Smoothly auto-resizes height to content between minRows and maxRows. |
| `minRows` | `number?` | `3` | Minimum visible row count when autoResize is enabled. |
| `maxRows` | `number?` | `10` | Maximum visible row count before scrolling when autoResize is enabled. |
| `resize` | `"none" \| "vertical" \| "both"?` | — | Controls native textarea resize handle behavior (defaults to none with autoResize). |
| `elevated` | `boolean?` | `false` | Visually activates the luminous focus ring and elevation without stealing DOM focus. |
| `onValueChange` | `((value: string) => void)?` | — | Called with the next string value on input or form reset. |
| `effect` | `ReactNode?` | — | Optional background decorative layer rendered behind the textarea. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ta-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Resting recessed textarea well surface. |
| `--ta-bg-focus` | `var(--card)` | Elevated focused surface and floating counter pill background. |
| `--ta-ring-core` | `color-mix(in srgb, var(--foreground) 48%, transparent)` | Crisp luminous perimeter focus ring stroke. |
| `--ta-warn` | `var(--gold)` | Warning accent and soft glow past 80% capacity. |
| `--ta-radius` | `var(--radius-4)` | Corner radius of the sculpted textarea well. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| filled \| focused \| warning \| invalid | Primary control state. |
| `data-focused` | true \| false | Native focus or elevated state. |
| `data-counter-tone` | neutral \| warning \| destructive | Active counter pill visual threshold tier. |
| `data-near-limit` | true \| false | True once length reaches 80% of maxLength. |
| `data-at-limit` | true \| false | True when length reaches maxLength. |
| `data-auto-resize` | true \| false | Whether smooth auto-resize is enabled. |
| `data-invalid` | true \| false | Validation error state. |
| `data-disabled` | true \| false | Disabled or inside disabled fieldset. |

- Participates natively in HTML forms including required validation, fieldset disabled propagation, and form reset.

### Motion

- **textarea focus, blur, or fill** — spring settle; spring(stiffness: 420, damping: 26, mass: 0.85). Reduced motion: instant focus ring and static label placement.
- **content line growth or shrink (autoResize)** — 170ms; out(3). Reduced motion: immediate clamped height resize without tween.
- **character count crossing 80% warning or 100% destructive threshold** — 210-300ms; spring(stiffness: 540, damping: 18). Reduced motion: counter pill tone updates cleanly without scale pop.
- **entering validation error state** — 360ms; out(2). Reduced motion: static destructive well, ring, and alert message without shake.

### Fallback

Height, focus ring, counter pill tone, and error states update immediately without spring motion.

## 3D effect

A Three.js layer for Textarea: layered sheets under the field with a contour wave on focus and a depth that follows the field height.

### Install

```bash
npx shadcn@latest add @thesa/textarea-expanding-canvas
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Textarea } from "@/components/ui/textarea/component";
import { ExpandingCanvas } from "@/components/ui/textarea-expanding-canvas/component";

export function Example() {
  return (
    <Textarea label="Message" effect={<ExpandingCanvas />} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The effect reads the closest ancestor with data-state: its size, data-focused, data-disabled, data-readonly and data-limit. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--expanding-canvas-bleed` | `26px` | How far the layer extends outside the field. |
| `--expanding-canvas-color` | `var(--foreground)` | Sheet color; error and a full character limit use var(--destructive), success var(--success). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root. The static CSS fallback is hidden only when ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-state` | idle \| error \| success | Mirrored onto the effect root; error also when the host has data-limit="full". |
| `data-focused` | — | Mirrored from the host. |
| `data-disabled` | — | Mirrored from the host. |

- Override the effect's variables with a selector more specific than its own, for example .expanding-canvas.my-effect, and pass className="my-effect" to the effect. To recolor error or success, include the data-state selector.
- The static fallback draws its sheets with var(--background), so it expects to sit on the page background.
- The effect extends past the host by its bleed. Leave at least that much free space around it and avoid ancestors with overflow: hidden, which clip it. Textarea adds extra margin above its footer when an effect is present.
- Pass it as the effect prop of Textarea; it needs an ancestor with data-state.
- WebGL runs on the shared gl-kit stage; three is installed through the gl-kit-three registry dependency.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-focused** — contour wave over 2.4 x --motion-reveal; depth eases with a --motion-panel time constant; exponential ease-out; linear wave travel. Reduced motion: no canvas; static sheets.
- **host height change** — drawn height trails with 0.6 x --motion-panel time constant; exponential ease-out. Reduced motion: static sheets resize at once.

### Fallback

Without WebGL, with a lost context or under reduced motion static CSS sheets replace the canvas; they deepen on focus and take the error or success color. The textarea stays fully usable.

## Standard

A native textarea with auto resize, a focus line that draws in, a character limit arc, error and success states, plus a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/textarea
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Textarea } from "@/components/ui/textarea/component";

export function Example() {
  return (
    <Textarea label="Message" name="message" hint="Markdown is not supported." maxLength={280} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode` | — | Visible label tied to the textarea. |
| `hint` | `ReactNode?` | — | Assistive text, linked with aria-describedby. |
| `error` | `ReactNode?` | — | Replaces the hint, sets aria-invalid and data-state="error". |
| `success` | `ReactNode?` | — | Message; sets data-state="success". Ignored while error is set. |
| `resize` | `"auto" \| "vertical" \| "none"?` | `"auto"` | Grow with the text, native vertical handle, or fixed. |
| `rows` | `number?` | `3` | Native rows; the smallest height. |
| `maxRows` | `number?` | `8` | Tallest auto height; the text scrolls after it. |
| `maxLength` | `number?` | — | Native limit; shows the count and arc. |
| `showCount` | `boolean?` | `true when maxLength is set` | Show or hide the character count. |
| `effect` | `ReactNode?` | — | Layer behind the field (aria-hidden, no pointer events). Public DOM contract on the field wrapper: data-state (idle\|error\|success), data-focused, data-filled, data-disabled, data-readonly, data-limit (near\|full), data-resize. |
| `disabled` | `boolean?` | `false` | Native disabled. |
| `readOnly` | `boolean?` | `false` | Native read-only; dashed border. |
| `className` | `string?` | — | Merged onto the root wrapper. Other textarea attributes pass through to the textarea. |
| `id` | `string?` | `generated` | Textarea id; also the base of the message and count ids. |
| `value` | `string \| number \| readonly string[]?` | — | Controlled native value. |
| `defaultValue` | `string \| number \| readonly string[]?` | — | Initial uncontrolled value. |
| `placeholder` | `string?` | — | Native placeholder. |
| `required` | `boolean?` | `false` | Native required; the label shows an asterisk. |
| `onChange` | `ChangeEventHandler<HTMLTextAreaElement>?` | — | Native change handler. |
| `onInput` | `FormEventHandler<HTMLTextAreaElement>?` | — | Called on input, before the count and height update. |
| `onFocus` | `FocusEventHandler<HTMLTextAreaElement>?` | — | Called on focus, before the focus line draws. |
| `onBlur` | `FocusEventHandler<HTMLTextAreaElement>?` | — | Native blur handler. |
| `aria-describedby` | `string?` | — | Joined with the message and count ids. |
| `ref` | `Ref<HTMLTextAreaElement>?` | — | Forwarded to the native textarea. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--textarea-edge` | `color-mix(in srgb, var(--foreground) 50%, var(--background))` | Border and focus line color. Declared on .thesa-textarea__field; error uses var(--destructive-text), success var(--success-text). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| error \| success | On the root and on .thesa-textarea__field. |
| `data-focused` | — | On the field while focused. |
| `data-filled` | — | On the field while it has text. |
| `data-disabled` | — | On the field when disabled. |
| `data-readonly` | — | On the field when read-only. |
| `data-limit` | near \| full | On the field and the count near maxLength (last 10 percent) and at it. |
| `data-resize` | auto \| vertical \| none | On the field. |

- Set --textarea-edge on the field: .my-area .thesa-textarea__field[data-state="idle"] { --textarea-edge: var(--border); }. The idle focus line uses var(--foreground) directly.
- The root is width: 100% with max-width: 24rem; override it through className. Control the height with rows and maxRows.
- The border and background are drawn by .thesa-textarea__surface, not by the textarea element.
- Colors, radii, spacing and motion come from THESA tokens (--foreground, --background, --motion-*, --ease-out and others), so changing those tokens in your theme restyles the component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **textarea focus** — --motion-reveal; var(--ease-out). Reduced motion: the full focus line shows at once.
- **auto height change** — --motion-panel; var(--ease-out). Reduced motion: height changes at once.
- **character count change with maxLength** — --motion-panel; var(--ease-out). Reduced motion: arc jumps to the value.
- **data-state change** — --motion-reveal error shake; --motion-panel message entrance; var(--ease-out); var(--ease-linear) for the shake. Reduced motion: static border and message.

### Fallback

Reduced motion runs no Anime.js: the height, focus line and limit arc change at once; errors keep a thick border and message.
