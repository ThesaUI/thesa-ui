# Tab Rail

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/tabs-dark.png">
  <img alt="Tab Rail" src="../../assets/tabs-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Line-free sculpted tabs with pixel-sharp spring-gliding tray pill or inverted floating capsule, directional panel slide, and WAI-ARIA navigation.

### Install

```bash
npx shadcn@latest add @thesa/tab-rail
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { TabRail } from "@/components/ui/tab-rail/component";

export function Example() {
  return (
    <TabRail variant="pill" items={[{ value: "overview", label: "Overview", badge: "3", content: <p>System nominal.</p> }]} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<{ value: string; label: string; badge?: string; content: ReactNode; disabled?: boolean }>` | — | Tab definitions pairing labels, optional badges, and panel content. |
| `value` | `string` | — | Controlled active tab value. |
| `defaultValue` | `string` | — | Initial uncontrolled active tab value. |
| `onValueChange` | `(value: string) => void` | — | Callback fired whenever the selected tab changes. |
| `variant` | `"pill" \| "floating"` | `"pill"` | Visual style: recessed tactile tray with floating active capsule (pill) or open borderless row with solid inverted active capsule (floating). |
| `effect` | `ReactNode` | — | Optional decorative layer rendered behind the tab rail. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--tab-rail-tray-bg` | `color-mix(5% foreground in background)` | Recessed tactile rail tray surface for the pill variant. |
| `--tab-rail-pill-bg` | `color-mix(10% foreground in card)` | Elevated floating active capsule surface for the pill variant. |
| `--tab-rail-floating-bg` | `var(--foreground)` | Solid inverted active capsule background for the floating variant. |
| `--tab-rail-radius` | `var(--radius-4)` | Outer pill rail corner radius. |
| `--tab-rail-pill-radius` | `var(--radius-3)` | Concentric active capsule corner radius. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | pill \| floating | Selected visual rail variant. |
| `data-value` | string | Currently active tab value. |
| `data-state` | active \| idle | Selection state of the tablist. |
| `data-direction` | forward \| backward | Direction of the most recent tab index transition. |

- Implements WAI-ARIA tablist, tab, and tabpanel wiring with ArrowLeft, ArrowRight, Home, and End navigation.
- Matches exact integer active tab width via ResizeObserver and animates integer translateX so rounded corners stay pixel-sharp.

### Motion

- **Active tab change** — spring(stiffness: 430, damping: 28) + 220ms width transition; spring + ease-out. Reduced motion: instant transform and width placement without glide.
- **Panel switch** — 280ms; outExpo. Reduced motion: instant content swap without directional slide.

### Fallback

Positions the active pill or floating capsule and swaps panel content immediately without spring glide or directional slide when reduced motion is active.

## 3D effect

A Three.js layer for Tabs: a liquid metal rail that squeezes as it travels and splashes as it lands under the selected tab.

### Install

```bash
npx shadcn@latest add @thesa/tabs-shifting-rail
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Tabs } from "@/components/ui/tabs/component";
import { ShiftingRail } from "@/components/ui/tabs-shifting-rail/component";

const items = [
  { id: "overview", label: "Overview", content: <p>Project summary.</p> },
  { id: "activity", label: "Activity", content: <p>Recent changes.</p> },
  { id: "billing", label: "Billing", content: <p>Not available.</p>, disabled: true },
];

export function Example() {
  return <Tabs label="Project sections" items={items} defaultValue="overview" effect={<ShiftingRail />} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | `theme token` | Metal and fallback strip colour (read from the effect root). |
| `--background` | `theme token` | Second colour passed to the shader. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Scales the landing splash. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root: WebGL state; the static CSS layer shows unless ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-gl-fallback` | — | Marks the static CSS layer. |
| `data-owns-indicator` | — | On the effect root; once ready it hides the tabs' built-in indicator. |

- Pass it as the effect prop of Tabs; it needs a [data-tabs-rail] ancestor and does nothing on its own.
- Recolour by overriding --foreground / --background on the Tabs className; the canvas repaints when the class or data-theme of <html> or the system colour scheme changes.
- The layer extends 24px beyond the tab list on every side; avoid overflow: hidden on close ancestors and leave some room around it.
- --rail-x and --rail-w are written by the component for the static strip; do not set them.
- Reduced motion or no WebGL shows a static strip under the selected tab.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-active change** — spring travel until at rest; landing splash over 1.2 x --motion-reveal; underdamped spring with squeeze and trailing drop, then linear splash fade. Reduced motion: no canvas and no animation; the static strip jumps to the selected tab.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS strip with a soft glow sits under the selected tab. The tabs stay fully usable.

## Standard

Accessible tabs with automatic or manual activation, a compressing travel indicator and a directional panel transition.

### Install

```bash
npx shadcn@latest add @thesa/tabs
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Tabs } from "@/components/ui/tabs/component";

const items = [
  { id: "overview", label: "Overview", content: <p>Project summary.</p> },
  { id: "activity", label: "Activity", content: <p>Recent changes.</p> },
  { id: "billing", label: "Billing", content: <p>Not available.</p>, disabled: true },
];

export function Example() {
  return <Tabs label="Project sections" items={items} defaultValue="overview" />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `readonly TabItem[]` | — | Tabs and panels: { id: string; label: ReactNode; content: ReactNode; disabled?: boolean }. id is stable and has no spaces. |
| `label` | `string` | — | Accessible name of the tab list. |
| `value` | `string?` | — | Selected id (controlled). |
| `defaultValue` | `string?` | `first enabled item` | Initial id (uncontrolled). |
| `onValueChange` | `((id: string) => void)?` | — | Called when the user selects another tab. |
| `activation` | `"automatic" \| "manual"?` | `"automatic"` | Whether arrow, Home and End keys select, or only move focus until Enter or Space. |
| `effect` | `ReactNode?` | — | Decorative layer behind the tab list (aria-hidden, no pointer events), such as <ShiftingRail />. |
| `id` | `string?` | `generated, SSR-stable id` | Prefix for tab and panel ids. |
| `className` | `string?` | — | Merged onto the root. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | `theme token` | Main ink: text, indicators and focus outlines. |
| `--muted-foreground` | `theme token` | Secondary and disabled text. |
| `--border` | `theme token` | Hairline borders and separators. |
| `--font-sans` | `theme token` | Font family. |
| `--text-body-s` | `theme token` | Text size. |
| `--thesa-ui-weight` | `theme token` | Weight of control labels. |
| `--radius-frame` | `theme token` | Radius of tabs and panel. |
| `--space-1` | `theme token` | Gap between tabs. |
| `--space-5` | `theme token` | Gap between tab list and panel; --space-2/3/4 set tab padding. |
| `--motion-press` | `theme token (75ms fallback in JS)` | Short step used for exits and staggers. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Base animation duration. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Long settle duration. |
| `--ease-out` | `theme token` | Easing of the animations (a cubic-bezier() value). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-tabs-rail` | — | On the wrapper of the tab list; the host an effect reads. |
| `data-active` | selected id | On the rail. |
| `data-direction` | forward \| backward | On the rail: direction of the last change. |
| `aria-selected` | true \| false | On each role="tab" button. |
| `data-owns-indicator` | — | Set by an effect root; with data-status="ready" it hides the built-in indicator. |

- Needs the THESA theme tokens (colours, spacing, radius, type, motion) to be defined in the app.
- Recolour by overriding --foreground, --muted-foreground and --border on the root through className.
- Style parts with .thesa-tabs__list, .thesa-tabs__tab, .thesa-tabs__indicator (3px bar) and .thesa-tabs__panel. Component styles are single-class rules, so override with a more specific selector (for example .thesa-tabs.my-class) or rely on stylesheet order.
- The tab list scrolls horizontally when tabs do not fit; the root fills its container.
- Direct children of a panel are displayed as blocks and animate in one after another, so wrap content in a few top-level elements.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **selection change** — --motion-panel compression, then 0.7 x --motion-reveal expansion; var(--ease-linear) in, var(--ease-out) out. Reduced motion: the indicator jumps to the selected tab.
- **selection change (panel)** — --motion-press exit, then 1.6 x --motion-panel entrance with a short stagger; var(--ease-linear) out, var(--ease-out) in. Reduced motion: the panel swaps immediately.

### Fallback

Reduced motion runs no Anime.js: the indicator jumps to the selected tab and the panel swaps immediately.
