# Card

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/card-dark.png">
  <img alt="Card with its 3D effect" src="../../assets/card-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A content surface with header, content and footer parts, slight pointer tilt, a corner edge light and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/card
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Card, CardContent, CardFooter, CardHeader } from "@/components/ui/card/component";

export function Example() {
  return (
    <Card variant="interactive">
      <CardHeader>
        <span data-card-stagger="">Updated 12 minutes ago</span>
        <h3>Storage usage</h3>
      </CardHeader>
      <CardContent>
        <p>68.4 GB of 100 GB used.</p>
      </CardContent>
      <CardFooter>
        <a href="/storage">Review files</a>
      </CardFooter>
    </Card>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `"default" \| "interactive"?` | `"default"` | Interactive adds tilt, edge light and press response; sets data-variant. The card is never a click target itself. |
| `effect` | `ReactNode?` | — | Layer around the surface (aria-hidden, no pointer events). Public DOM contract an effect can read from the card: data-state (idle) and data-pressed (present while the surface is held). An effect root with data-owns-trace and data-status="ready" hides the built-in edge light. |
| `className` | `string?` | — | Merged onto the card. CardHeader, CardContent and CardFooter take the usual div props. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--card` | — | Theme token for the surface color. |
| `--border` | — | Theme token for the border. |
| `--foreground` | — | Theme token for text and the edge light. |
| `--radius-card` | — | Theme token for the corner radius; the edge light follows it. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | default \| interactive | Interactive enables tilt, edge light and press. |
| `data-state` | idle | Always idle. |
| `data-pressed` | — | Present while the surface of an interactive card is held (mouse or pen, not on a control). |
| `data-card-stagger` | — | Put it on your own elements to have them arrive one by one with the footer items. |

- Recolor and reshape with className or style (background, border-color, padding, gap, border-radius). If you change the radius, override --radius-card so the edge light matches.
- --card-rx, --card-ry, --card-scale and --card-light-at are animation values written by the component; do not set them.
- The card is a flex column and CardFooter is pushed to the bottom, so equal-height grid cards align their footers.
- Direct children of CardHeader and CardContent have their margins reset.
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **mouse or pen over an interactive card** — --motion-panel tilt following the pointer; edge light travel and the return over --motion-reveal; var(--ease-out). Reduced motion: no tilt and no light; darker border.
- **keyboard focus inside an interactive card** — --motion-reveal light travel; var(--ease-out). Reduced motion: darker border only.
- **pointerdown on the card surface, not on a control** — --motion-press compression; elastic return over --motion-reveal; var(--ease-out) in; spring on release (press feedback only). Reduced motion: static inner ring.
- **first time the card is visible** — --motion-reveal per item, staggered by --motion-press; var(--ease-out). Reduced motion: items are simply visible.

### Fallback

On touch and under reduced motion the card is still: no tilt, edge light or compression, and no stagger under reduced motion. Under reduced motion hover and focus darken the border instead.

## 3D effect

A Three.js layer for Card: material strata, depth edges, a travelling edge light and a press wave, tinted by the card's text color.

### Install

```bash
npx shadcn@latest add @thesa/card-living-artifact
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Card, CardContent, CardHeader } from "@/components/ui/card/component";
import { LivingArtifact } from "@/components/ui/card-living-artifact/component";

export function Example() {
  return (
    <Card variant="interactive" effect={<LivingArtifact />}>
      <CardHeader>
        <h3>Field recorder</h3>
      </CardHeader>
      <CardContent>
        <p>Move across the surface, then press an empty part of the card.</p>
      </CardContent>
    </Card>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-pressed; its text color tints the effect. While live it sets data-owns-trace and data-status="ready", replacing the card's own edge light. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--living-artifact-bleed` | `44px` | How far the effect layer extends beyond the card on every side. |
| `--foreground` | — | Theme token for the static fallback's edges and strata. |
| `--radius-card` | — | Theme token for the fallback outline radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-gl-effect` | — | Always present on the effect root. |
| `data-status` | pending \| ready \| lost \| fallback | WebGL state on the effect root; the static CSS layer is hidden only when ready. Reduced motion always gives fallback. |
| `data-gl-fallback` | — | Marks the static CSS fallback element inside the root. |
| `data-owns-trace` | — | Tells Card to hide its own edge light while the effect is ready. |

- Recolor the live effect with the card's text color (color on the Card). --living-artifact-ink is written by the component and is not an override. The static fallback uses --foreground instead.
- The press wave needs variant="interactive", because only that variant sets data-pressed.
- Space cards at least a few spacing steps apart; the layer reaches 44px beyond each card. The effect is decorative: it is inside an aria-hidden, pointer-events: none layer, draws outside the host, and needs ancestors that do not clip (no overflow: hidden) plus free space around the host.
- Install the Card component too; the effect does not install it. It needs gl-kit and gl-kit-three (which installs three).
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **mouse or pen over the host, or keyboard focus inside it** — depth, light and its travel to the corner settle with --motion-panel time constants; exponential ease-out in the frame loop. Reduced motion: no canvas; static depth edges.
- **host data-pressed** — spring compression; wave over 1.3 x --motion-reveal; damped spring (press feedback). Reduced motion: no wave and no compression.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS layer shows two depth edges, an outer hairline and faint strata in the top-right corner. On touch the effect keeps its resting look.
