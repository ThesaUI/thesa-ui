# Media Frame

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/media-frame-dark.png">
  <img alt="Media Frame" src="../../assets/media-frame-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Media Frame

Ratio-locked sculpted media frame with cursor spotlight glaze, luminous border shimmer, diagonal glass sheen, 1.04x zoom, lift, and pearlescent loader.

### Install

```bash
npx shadcn@latest add @thesa/media-frame
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { MediaFrame } from "@/components/ui/media-frame/component";

export function Example() {
  return (
    <MediaFrame ratio="16:9" caption="Optical Bench 04" meta="RAW · 16:9">
      <img src="/specimen.jpg" alt="Optical bench specimen" />
    </MediaFrame>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `ratio` | `"16:9" \| "4:3" \| "1:1"` | `"16:9"` | Locks the inner viewport aspect ratio. |
| `caption` | `string` | — | Primary label rendered inside the bottom-left frosted caption pill. |
| `meta` | `string` | — | Optional monospace metadata chip paired beside the caption. |
| `loading` | `boolean` | `false` | Switches the viewport into a pearlescent shimmer skeleton state. |
| `interactive` | `boolean` | `true` | Enables cursor spotlight glaze, border shimmer, visual zoom, frame lift, glass sheen glide, click pulse, and caption lift. |
| `previewActive` | `boolean` | `false` | Controlled active state override for automated showcase loops. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted beneath the inner viewport. |
| `children` | `ReactNode` | — | Media element or specimen visual displayed inside the ratio-locked viewport. |
| `ref` | `Ref<HTMLElement>` | — | Forwarded reference to the semantic figure container. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--media-frame-radius` | `var(--radius-card-well, 14px)` | Outer sculpted bezel corner radius. |
| `--media-frame-inner-radius` | `var(--radius-frame, 10px)` | Inner aspect-locked viewport corner radius. |
| `--media-frame-spotlight` | `color-mix(in srgb, var(--foreground) 11%, transparent)` | Cursor-tracking radial spotlight glaze tint. |
| `--media-frame-border-glow` | `color-mix(in srgb, var(--foreground) 52%, transparent)` | Peak perimeter border shimmer color around the cursor. |
| `--media-frame-caption-bg` | `hsl(220 12% 9% / 0.74)` | Frosted pill background behind caption and metadata. |
| `--media-frame-sheen` | `linear-gradient(...)` | Diagonal glass reflection gradient gliding across on hover. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-ratio` | 16:9 \| 4:3 \| 1:1 | Reflects the active aspect-ratio preset. |
| `data-loading` | true \| false | Indicates whether the pearlescent skeleton state is active. |
| `data-state` | idle \| active \| loading | Current interaction or loading phase. |

- Direct img, video, and picture children automatically fill the locked viewport with object-fit: cover.
- Loading shimmer observes IntersectionObserver and document.hidden to eliminate background CPU work.

### Motion

- **pointerenter / pointermove / focus / previewActive** — spring(400, 26) lift / 380ms 1.04x zoom / 800ms glass sheen / spring(420, 24) caption rise; spring / outCubic. Reduced motion: Skips scale zoom, diagonal sheen, and vertical float while keeping border and static spotlight state.
- **pointerdown / pointerup** — 110ms press / spring(480, 22) release; out(2) / spring. Reduced motion: No click micro-pulse.
- **loading=true while in view** — 1550ms shimmer sweep with 220ms loopDelay; inOutSine. Reduced motion: Shows static tonal skeleton block without moving highlight band.

### Fallback

Renders static aspect-locked media, visible caption pill, and static skeleton surface with no hover zoom, glass sheen, or shimmer loop under reduced motion.
