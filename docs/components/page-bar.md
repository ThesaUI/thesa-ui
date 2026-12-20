# Page Bar

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/page-bar-dark.png">
  <img alt="Page Bar" src="../../assets/page-bar-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Page Bar

Recessed pagination tray with a spring-gliding luminous active box, arrival glint, and directional micro-bounce springs on Prev and Next controls.

### Install

```bash
npx shadcn@latest add @thesa/page-bar
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { PageBar } from "@/components/ui/page-bar/component";

export function Example() {
  const [page, setPage] = useState(3);
  return <PageBar page={page} totalPages={12} onPageChange={setPage} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `page` | `number` | — | Current 1-indexed active page. |
| `totalPages` | `number` | — | Total number of pages (>= 1). |
| `onPageChange` | `(page: number) => void?` | — | Callback invoked with the newly chosen 1-indexed page. |
| `siblingCount` | `number?` | `1` | Number of sibling page numbers displayed on each side of the active page. |
| `compact` | `boolean?` | `false` | Tightens cell geometry and hides prev/next text labels. |
| `ariaLabel` | `string?` | `"Pagination"` | Accessible label for the navigation landmark. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the tray. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--page-bar-tray-bg` | `color-mix(4.5% foreground in background)` | Recessed pagination tray surface. |
| `--page-bar-active-bg` | `var(--foreground)` | Inverted gliding active page box fill. |
| `--page-bar-active-fg` | `var(--background)` | Active page numeral color. |
| `--page-bar-active-glow` | `color-mix(34% foreground in transparent)` | Luminous elevation halo around the sliding active page box. |
| `--page-bar-tray-radius` | `var(--radius-5)` | Outer sculpted tray corner radius. |
| `--page-bar-radius` | `var(--radius-3)` | Concentric inner page tile radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | start \| middle \| end \| single | Boundary state of the current page. |
| `data-page` | number | Clamped 1-indexed active page. |
| `data-total` | number | Total page count. |
| `data-compact` | true \| false | Indicates compact geometry mode. |

- Always provide an accessible ariaLabel when multiple PageBar instances appear on the same screen.
- The sliding active box animates translateX and scaleX with a subtle luminous glint, while Prev and Next buttons fire directional micro-bounce springs.

### Motion

- **page prop changes** — spring(stiffness: 430, damping: 27) + 320ms settle; spring + out(3). Reduced motion: instant transform placement without glide or glint.
- **Prev or Next hover and click** — spring(stiffness: 580, damping: 19); spring. Reduced motion: no translation or bounce scaling.
- **Page tile press** — 70ms detent / spring rebound; outQuad + spring(stiffness: 560, damping: 24). Reduced motion: no scale compression.

### Fallback

With reduced motion enabled, the active page box snaps immediately to the selected page without glide, glint, detent, or Prev/Next micro-bounce.
