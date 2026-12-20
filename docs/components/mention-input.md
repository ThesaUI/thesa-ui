# Mention Input

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/mention-input-dark.png">
  <img alt="Mention Input" src="../../assets/mention-input-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Mention Input

Text field with @ trigger floating suggestion popover, spring-gliding option highlight, keyboard navigation, and spring-popping shimmer mention chips.

### Install

```bash
npx shadcn@latest add @thesa/mention-input
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { MentionInput } from "@/components/ui/mention-input/component";

export function Example() {
  return (
    <MentionInput
      label="Assign Reviewers"
      suggestions={[
        { id: "1", handle: "mira", name: "Mira Vance", role: "Design" },
        { id: "2", handle: "devon", name: "Devon Park", role: "Systems" },
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `suggestions` | `ReadonlyArray<MentionSuggestion>` | — | Array of mentionable entities containing id, handle, name, and optional role. |
| `value` | `string` | — | Controlled input string value. |
| `defaultValue` | `string` | `""` | Initial uncontrolled input value and native form reset target. |
| `onValueChange` | `(value: string) => void` | — | Callback fired when text changes or a mention is inserted or removed. |
| `label` | `string` | — | Visible label associated with the text input. |
| `placeholder` | `string` | `"Type @ to mention a teammate…"` | Placeholder text shown when empty. |
| `previewOpen` | `boolean` | `false` | Displays the floating suggestion popover without requiring DOM focus. |
| `name` | `string` | — | Native form field name on the text input. |
| `disabled` | `boolean` | `false` | Disables editing and mention chip removal. |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the input well. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--mi-well` | `color-mix(4.5% foreground in background)` | Recessed text input well background. |
| `--mi-card` | `var(--card)` | Detached floating suggestion popover surface. |
| `--mi-highlight` | `color-mix(9% foreground in transparent)` | Gliding rounded pill highlight fill. |
| `--mi-ring` | `hsl(220 26% 74% / 0.16)` | Soft outer focus ring halo. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | idle \| focused \| disabled | Interactive state of the input well. |
| `data-open` | true \| false | Whether the floating mention menu is open. |

- Uses container-only scrollTop clamping for long suggestion lists and never calls scrollIntoView.
- Supports ArrowUp, ArrowDown, Enter, Tab, and Escape, plus previewOpen for focus-free showcases.

### Motion

- **Typing @ or toggling previewOpen** — spring(stiffness: 460, damping: 28) / 130ms exit; spring + out(2). Reduced motion: instant popover visibility with no translateY travel.
- **Hovering or Arrow-keying suggestion rows** — spring(stiffness: 480, damping: 28); spring. Reduced motion: instant highlight snap without glide.
- **Inserting a recognized @handle mention** — spring(stiffness: 500, damping: 22) / 620ms sheen; spring + out(2). Reduced motion: renders chips statically without scale pop or shimmer sheen.

### Fallback

Opens the suggestion popover, moves the option highlight, and displays mention chips immediately without spring pop or sheen when reduced motion is active.
