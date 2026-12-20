# Pulse Skeleton

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/skeleton-dark.png">
  <img alt="Pulse Skeleton" src="../../assets/skeleton-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Sculpted recessed loading placeholder with concentric radii and a coordinated pearlescent shimmer wave.

### Install

```bash
npx shadcn@latest add @thesa/pulse-skeleton
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { PulseSkeleton } from "@/components/ui/pulse-skeleton/component";

export function Example() {
  return <PulseSkeleton preset="card" lines={3} label="Loading project summary" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `preset` | `"card" \| "list" \| "profile" \| "text"?` | `"card"` | Structural layout preset for the placeholder blocks. |
| `lines` | `number?` | `3` | Number of text bars or list rows (clamped to 1..8). |
| `animated` | `boolean?` | `true` | Enables or pauses the pearlescent shimmer wave. |
| `label` | `string?` | `"Loading content"` | Accessible visually hidden status text announced by screen readers. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the placeholder surface. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ps-surface` | `var(--card)` | Outer sculpted placeholder card background. |
| `--ps-block` | `color-mix(in srgb, var(--foreground) 8.5%, var(--background))` | Primary recessed skeleton bone fill. |
| `--ps-shimmer-peak` | `hsl(220 28% 100% / 0.13)` | Peak pearlescent highlight of the diagonal wave. |
| `--ps-radius` | `var(--radius-card)` | Outer card border radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-preset` | card \| list \| profile \| text | Active layout preset. |
| `data-animated` | true \| false | Whether shimmer motion is enabled. |
| `data-state` | loading \| static | Whether the shimmer wave is actively running. |

- Exposes semantic role='status', aria-live='polite', aria-busy='true', and a visually hidden loading label.
- Shimmer motion pauses automatically when offscreen, when the browser tab is hidden, or when prefers-reduced-motion is enabled.

### Motion

- **mounted while animated, in viewport, and tab visible** — 1550ms; inOut(2). Reduced motion: shimmer wave disabled; static sculpted recessed blocks remain legible.

### Fallback

Renders calm recessed skeleton blocks with crisp tonal hierarchy and zero shimmer motion under reduced motion.

## 3D effect

A Three.js layer for Skeleton: a scanning plane crosses the placeholder and raises depth contours around each shape.

### Install

```bash
npx shadcn@latest add @thesa/skeleton-volumetric-scan
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Skeleton } from "@/components/ui/skeleton/component";
import { VolumetricScan } from "@/components/ui/skeleton-volumetric-scan/component";

export function Example() {
  return <Skeleton shape="card" effect={<VolumetricScan />} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state (loading\|loaded\|error), data-shape and its [data-skeleton-shape] elements (the first 8 are mapped). While live it sets data-owns-scan and data-status="ready", replacing the skeleton's own light band. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--volumetric-scan-bleed` | `24px` | How far the effect extends past the skeleton. Set on .thesa-volumetric-scan. |
| `--foreground` | `theme token` | Contour line color, read from the effect root. |
| `--gold` | `theme token` | Scan plane and corner mark color, read from the effect root. Your theme must define it. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | On the effect root. |
| `data-state` | loading \| loaded \| error | Mirrored from the skeleton. |
| `data-owns-scan` | — | With data-status="ready" it hides the skeleton's light band. |
| `data-gl-effect` | — | Marks the effect root. |

- Install skeleton too: this item does not depend on it. Pass the effect through the skeleton effect prop.
- Recolor by overriding --foreground or --gold on .thesa-volumetric-scan; WebGL picks colors up on mount and on theme changes.
- Only the first 8 shapes are mapped. Leave about 24px free around the skeleton.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state loading** — one pass every 4.8 x --motion-reveal; linear. Reduced motion: no canvas; static contours.
- **host data-state loaded or error** — contours fade with a 0.4 x (loaded) or 0.25 x (error) --motion-reveal time constant; exponential ease-out. Reduced motion: static layer is hidden.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS layer replaces the canvas: survey corner marks and stepped contours behind each shape.

## Standard

A loading placeholder shaped like text, an image, an avatar row or a card, with assemble, scan, handover and error states and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/skeleton
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Skeleton } from "@/components/ui/skeleton/component";

export function Example({ name }: { name?: string }) {
  return (
    <Skeleton shape="card" state={name ? "loaded" : "loading"}>
      <p>{name}</p>
    </Skeleton>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `shape` | `"text" \| "image" \| "avatar" \| "card"?` | `"text"` | Silhouette preset; sets data-shape. |
| `lines` | `number?` | `3` | Line count of the text preset, 1 to 6. |
| `state` | `"loading" \| "loaded" \| "error"?` | `"loading"` | Sets data-state. Loading sets aria-busy; loaded renders children; error renders the error slot as an alert. |
| `label` | `string?` | `"Loading content"` | Single polite announcement while loading; the shapes are hidden from assistive technology. |
| `error` | `ReactNode?` | `"This content could not be loaded."` | Message and recovery action shown in the error state. |
| `effect` | `ReactNode?` | — | Layer behind the silhouette (aria-hidden, no pointer events). Public DOM contract: host data-state and data-shape; shapes are [data-skeleton-shape][data-kind=line\|image\|avatar]. An effect root with data-owns-scan and data-status="ready" hides the built-in light band. |
| `children` | `ReactNode?` | — | Real content, shown in the same grid cell as the silhouette, which keeps reserving its height. |
| `className` | `string?` | — | Merged onto the root. Other div attributes are forwarded to the root too. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--skeleton-fill` | `color-mix(in srgb, var(--foreground) 7%, var(--card))` | Base tonal surface of each sculpted placeholder block. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | loading \| loaded \| error | On the root. |
| `data-shape` | text \| image \| avatar \| card | On the root. |
| `data-skeleton-shape` | — | On every placeholder shape. |
| `data-kind` | line \| image \| avatar | On every placeholder shape. |

- There are no component-specific CSS variables. Restyle .thesa-skeleton__shape (fill, radius, height); the light band is its ::after.
- It fills its container width. Fixed heights: line 14px, image 144px, avatar 48px.
- The silhouette keeps its height after loading (it is only hidden), so match it to your content.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **state becomes loading (including mount)** — 0.7 x --motion-reveal per shape with a short stagger; var(--ease-out). Reduced motion: shapes appear at once.
- **while loading** — four --motion-reveal per pass; var(--ease-linear). Reduced motion: no light band.
- **loading to loaded** — --motion-panel retract; content enters over --motion-reveal; var(--ease-out). Reduced motion: instant swap.

### Fallback

Reduced motion shows static muted shapes with no assemble, scan or retract; loaded swaps to content at once and error shows the dimmed silhouette with the message.
