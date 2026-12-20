# Status Banner

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/status-banner-dark.png">
  <img alt="Status Banner" src="../../assets/status-banner-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Status Banner

Line-free slide-down tonal status banner with diagonal glass shimmer sweep, breathing medallion halo, 1:1 SVG stroke draw, and smooth dismiss.

### Install

```bash
npx shadcn@latest add @thesa/status-banner
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { StatusBanner } from "@/components/ui/status-banner/component";

export function Example() {
  return (
    <StatusBanner
      variant="success"
      title="Deployment verified"
      description="All edge regions are serving build v2.4.0."
      code="OK-204"
      dismissible
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `"neutral" \| "success" \| "warning" \| "destructive"?` | `"neutral"` | Semantic tone controlling surface tint, glass shimmer tint, medallion halo, icon glyph, and ARIA live politeness. |
| `title` | `string` | — | Primary concise status headline. |
| `description` | `ReactNode?` | — | Optional supporting copy beneath the headline. |
| `action` | `ReactNode?` | — | Optional trailing action control. |
| `dismissible` | `boolean?` | `false` | Renders an animated dismiss pill button. |
| `onDismiss` | `(() => void)?` | — | Called after the exit animation finishes. |
| `code` | `string?` | — | Optional monospace reference code badge. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind banner content. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sb-surface` | `color-mix(in srgb, var(--sb-accent) 4.5%, var(--card))` | Tonal banner card fill. |
| `--sb-shimmer` | `color-mix(in srgb, var(--sb-accent) 14%, hsl(0 0% 100% / 0.08))` | Peak translucent diagonal glass shimmer color. |
| `--sb-halo` | `color-mix(in srgb, var(--sb-accent) 26%, transparent)` | Soft radial breathing halo behind the status medallion. |
| `--sb-medallion-bg` | `color-mix(in srgb, var(--sb-accent) 12%, var(--background))` | Circular icon medallion background. |
| `--sb-radius` | `var(--radius-5)` | Outer corner radius of the banner. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | neutral \| success \| warning \| destructive | Active semantic variant. |
| `data-state` | open \| exiting \| dismissed | Banner lifecycle state. |
| `data-dismissible` | true \| false | Whether the dismiss button is active. |

- Uses role='alert' and aria-live='assertive' for destructive notices, and role='status' with aria-live='polite' for non-destructive variants.
- Diagonal glass shimmer sweep and radial medallion halo pause automatically when offscreen, hidden, or when reduced motion is active.

### Motion

- **mount / open** — 320ms; out(3). Reduced motion: instant opacity 1 with zero vertical offset.
- **mount or variant change** — 360ms; spring(420, 22) + createDrawable stroke draw. Reduced motion: instant medallion visibility and full SVG glyph stroke.
- **ambient diagonal glass shimmer & breathing medallion halo (in viewport and visible tab)** — 1550ms shimmer every 4.6s + 2400ms alternating halo breath; inOut(2) + inOutSine. Reduced motion: disabled; static soft radial halo behind medallion with zero surface sweep.
- **dismiss action** — 200ms; out(3). Reduced motion: immediate unmount without exit transition.

### Fallback

Renders immediately with static radial medallion halo, full glyph stroke, and instant unmount on dismiss under reduced motion.
