# Tag Field

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/tag-field-dark.png">
  <img alt="Tag Field" src="../../assets/tag-field-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Tag Field

Multi-token chip input with spring-popping sculpted pills, diagonal shimmer sheen, two-step Backspace collapse, and duplicate nudge.

### Install

```bash
npx shadcn@latest add @thesa/tag-field
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { TagField } from "@/components/ui/tag-field/component";

export function Example() {
  return (
    <TagField
      label="Release labels"
      defaultTags={["design-system", "v2.4"]}
      maxTags={6}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `tags` | `ReadonlyArray<string>?` | — | Controlled array of tag tokens. |
| `defaultTags` | `ReadonlyArray<string>?` | `[]` | Initial tag list when uncontrolled. |
| `onTagsChange` | `((tags: string[]) => void)?` | — | Called whenever tags are added, removed, or reset. |
| `placeholder` | `string?` | `"Add a tag..."` | Placeholder text displayed when no tags are present. |
| `label` | `ReactNode?` | — | Visible field label associated with the text input. |
| `hint` | `ReactNode?` | — | Helper text linked via aria-describedby. |
| `maxTags` | `number?` | — | Maximum allowed tags; displays a counter and nudges when reached. |
| `allowDuplicates` | `boolean?` | `false` | Allows duplicate tokens when true; otherwise highlights and nudges. |
| `elevated` | `boolean?` | `false` | Visually activates the luminous focus ring without stealing DOM focus. |
| `name` | `string?` | — | Hidden input name for native HTML form submission. |
| `disabled` | `boolean?` | `false` | Disables editing and tag removal. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the tag tokens. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--tag-well` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Recessed resting surface. |
| `--tag-chip-bg` | `color-mix(in srgb, var(--foreground) 10%, var(--card))` | Sculpted tag pill background. |
| `--tag-ring-aura` | `color-mix(in srgb, var(--foreground) 14%, transparent)` | Luminous focus ring halo. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| filled \| focused | Current field state. |
| `data-at-max` | true \| false | Whether maxTags capacity has been reached. |
| `data-disabled` | true \| false | Disabled state. |

- Includes a hidden input element so comma-separated values submit and reset natively inside HTML forms.

### Motion

- **inserting a tag via Enter or comma** — spring settle + 500ms sheen; spring(stiffness: 520, damping: 22, mass: 0.78). Reduced motion: instant chip render without scale pop or shimmer sweep.
- **removing a tag via click or Backspace** — 145ms; in(2). Reduced motion: immediate removal without pinch collapse.
- **duplicate or maxTags rejection** — 320ms; out(2). Reduced motion: static duplicate highlight without horizontal nudge.

### Fallback

Tag chips add, highlight on Backspace, and remove cleanly without spring pop, shimmer, or rubber-band nudge.
