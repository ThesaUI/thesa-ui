# Orbit Loader

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/orbit-loader-dark.png">
  <img alt="Orbit Loader" src="../../assets/orbit-loader-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Orbit Loader

Precision minimalist kinetic loader with orbit, dots, round-cap bars, and starlight triad animations powered by Anime.js.

### Install

```bash
npx shadcn@latest add @thesa/orbit-loader
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { OrbitLoader } from "@/components/ui/orbit-loader/component";

export function Example() {
  return <OrbitLoader variant="starlight" size="md" label="Syncing cluster" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `variant` | `"orbit" \| "dots" \| "bars" \| "starlight"?` | `"orbit"` | Selects the kinetic loader geometry and choreography. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | Controls exact 1:1 SVG dimensions (24px, 36px, or 48px). |
| `label` | `string?` | — | Optional visible status label; falls back to an accessible screen-reader status string when omitted. |
| `tone` | `"neutral" \| "success" \| "warning" \| "destructive"?` | `"neutral"` | Semantic accent palette tuned for both dark and light themes. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the loader stage. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ol-accent` | `var(--foreground)` | Primary kinetic glyph color. |
| `--ol-track` | `hsl(220 14% 96% / 0.14)` | Subtle orbital track stroke color. |
| `--ol-halo` | `color-mix(in srgb, var(--ol-accent) 28%, transparent)` | Soft ambient glow behind the kinetic emblem. |
| `--ol-stage-size` | `36px` | Width and height of the 1:1 loader stage. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | orbit \| dots \| bars \| starlight | Active kinetic loader choreography. |
| `data-size` | sm \| md \| lg | Active size preset. |
| `data-tone` | neutral \| success \| warning \| destructive | Active semantic color tone. |
| `data-state` | running \| paused | Whether the kinetic animation loop is active. |

- Bars variant animates round-cap SVG stroke draw via Anime.js createDrawable so capsule end-caps remain undistorted at every frame.
- Automatically pauses when offscreen, when the browser tab is hidden, or when reduced motion is enabled.

### Motion

- **mounted while in viewport and tab visible** — 760ms–5800ms loop per variant; linear orbit + inOut(2) stagger wave. Reduced motion: renders a calm static geometric emblem without movement.

### Fallback

Displays a poised static geometric emblem with crisp stroke geometry and zero motion under reduced motion.
