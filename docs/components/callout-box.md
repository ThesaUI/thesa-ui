# Callout Box

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/callout-box-dark.png">
  <img alt="Callout Box" src="../../assets/callout-box-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Callout Box

Line-free full-surface tonal documentation callout with a popping circular medallion, hover sheen, and collapsible body.

### Install

```bash
npx shadcn@latest add @thesa/callout-box
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { CalloutBox } from "@/components/ui/callout-box/component";

export function Example() {
  return (
    <CalloutBox tone="tip" title="Optimize cold starts" collapsible>
      Bundle static schema maps at build time to keep edge handlers under 12 ms.
    </CalloutBox>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `tone` | `"note" \| "tip" \| "caution" \| "important"?` | `"note"` | Semantic documentation tone controlling surface tint, medallion glyph, halo, and hover sheen. |
| `title` | `string` | — | Concise callout heading displayed beside the circular glyph medallion. |
| `children` | `ReactNode` | — | Rich inline documentation copy or elements shown inside the callout body. |
| `collapsible` | `boolean?` | `false` | Enables an accessible collapsible disclosure header with a spring-rotating chevron. |
| `defaultOpen` | `boolean?` | `true` | Initial expanded state when collapsible is enabled. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the callout content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--cb-accent` | `hsl(214 78% 64%)` | Primary semantic tone accent. |
| `--cb-surface` | `color-mix(in srgb, var(--cb-accent) 8.5%, var(--card))` | Softly tinted full-surface card fill. |
| `--cb-halo` | `color-mix(in srgb, var(--cb-accent) 36%, transparent)` | Ambient radial halo behind the circular glyph medallion. |
| `--cb-radius` | `var(--radius-card-well)` | Outer corner radius of the callout card. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-tone` | note \| tip \| caution \| important | Active semantic tone. |
| `data-collapsible` | true \| false | Whether disclosure toggling is enabled. |
| `data-open` | true \| false | Whether the callout body is expanded. |
| `data-state` | open \| closed | Current visibility state of the body. |

- Replaces dated vertical left accent bars with a sculpted full-surface tinted card and circular glyph medallion.
- Uses native button semantics with aria-expanded and aria-controls when collapsible is enabled.

### Motion

- **mount or tone change** — spring settle; spring(430, 22). Reduced motion: instant medallion placement without scale or rotation.
- **pointer enter** — 640ms sheen + 260ms halo bloom; out(2) + out(3). Reduced motion: sheen disabled; static subtle halo contrast only.
- **collapsible header click or keyboard toggle** — 260ms grid collapse + spring chevron; var(--ease-out) + spring(440, 22). Reduced motion: instant open/close toggle without transition.

### Fallback

Renders static pastel or dark-glass tinted card with immediate open/close disclosure and zero motion under reduced motion.
