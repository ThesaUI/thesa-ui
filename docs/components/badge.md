# Badge

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/badge-dark.png">
  <img alt="Badge with its 3D effect" src="../../assets/badge-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A compact status or count label that stamps into place, sweeps to a new material on status change and rolls its count, with a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/badge
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Badge } from "@/components/ui/badge/component";

export function Example() {
  return (
    <>
      <Badge status="success">Published</Badge>
      <Badge status="danger" count={3} role="status">
        Alerts
      </Badge>
    </>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `status` | `"neutral" \| "success" \| "warning" \| "danger"?` | `"neutral"` | Meaning of the badge; sets data-state, the glyph shape and a screen reader prefix. |
| `count` | `number?` | — | Number in a tabular slot at least three characters wide; sets data-count. Add role="status" if changes should be announced. |
| `effect` | `ReactNode?` | — | Layer around the badge (aria-hidden, no pointer events). Public DOM contract an effect can read from the badge: data-state (neutral\|success\|warning\|danger), data-count, and its text color. |
| `className` | `string?` | — | Merged onto the badge. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--badge-tone` | `var(--muted-foreground)` | Tint for the border, fill, bottom edge and divider; changes per status. |
| `--badge-ink` | `var(--foreground)` | Text and glyph color; changes per status. |
| `--badge-fill` | `color-mix(in srgb, var(--badge-tone) 12%, var(--card))` | Background. |
| `--radius-2` | — | Theme token for the corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | neutral \| success \| warning \| danger | The status. |
| `data-count` | — | The count value, present when count is passed. |

- Status selectors are stronger than a single class: override --badge-* with a style prop or a selector including [data-state]. The outgoing wipe layer keeps its own defaults.
- The neutral glyph is always var(--muted-foreground).
- Height is fixed at 26px and the label does not wrap; change height, padding and font-size to resize.
- success, warning and danger prefix the label with "Success: ", "Warning: " and "Error: " for screen readers (English only).
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **mount** — 1.3 x --motion-reveal; opacity over --motion-panel; elastic stamp-in (press feedback); var(--ease-out) for opacity. Reduced motion: appears at rest.
- **status change** — --motion-reveal wipe and glyph press; var(--ease-out). Reduced motion: instant change.
- **count change** — 1.5 x --motion-panel; var(--ease-out). Reduced motion: instant change.

### Fallback

Reduced motion runs no Anime.js: no stamp, wipe or count roll; every status and count is a static change.

## 3D effect

A Three.js layer for Badge: bevel edge, perforated stamp frame, ink flecks and foil bands, tinted by the badge's text color.

### Install

```bash
npx shadcn@latest add @thesa/badge-material-stamp
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Badge } from "@/components/ui/badge/component";
import { MaterialStamp } from "@/components/ui/badge-material-stamp/component";

export function Example() {
  return (
    <Badge status="success" effect={<MaterialStamp />}>
      Published
    </Badge>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-count; that element's text color tints the effect. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--material-stamp-bleed` | `12px` | How far the effect layer extends beyond the badge on every side. |
| `--radius-2` | — | Theme token for the fallback bevel radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-gl-effect` | — | Always present on the effect root. |
| `data-status` | pending \| ready \| lost \| fallback | WebGL state on the effect root; the static CSS layer is hidden only when ready. Reduced motion always gives fallback. |
| `data-gl-fallback` | — | Marks the static CSS fallback element inside the root. |

- Recolor through the badge's text color (--badge-ink). --material-stamp-ink is written by the component and is not an override.
- The color is re-read when the status or theme changes, not on later className or style changes.
- Space badges so that neighbours are not covered by the 12px bleed. The effect is decorative: it is inside an aria-hidden, pointer-events: none layer, draws outside the host, and needs ancestors that do not clip (no overflow: hidden) plus free space around the host.
- Install the Badge component too; the effect does not install it. It needs gl-kit and gl-kit-three (which installs three).
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **mount and host data-state change** — frame and flecks over 1.1 x --motion-reveal after half a --motion-panel; linear progress with fading strength. Reduced motion: no canvas; static bevel edge.
- **mount, data-state or data-count change, mouse or pen entering the host** — one foil pass over 1.5 x --motion-reveal; linear travel with a sine envelope. Reduced motion: no glint.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS bevel edge shows.
