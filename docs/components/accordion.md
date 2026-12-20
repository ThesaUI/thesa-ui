# Expand Panel

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/accordion-dark.png">
  <img alt="Expand Panel" src="../../assets/accordion-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Silky accordion disclosure cards with spring-rotating plus or chevron icon, rising content reveal, gentle lift, and luminous border sheen.

### Install

```bash
npx shadcn@latest add @thesa/expand-panel
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ExpandPanel } from "@/components/ui/expand-panel/component";

export function Example() {
  return (
    <ExpandPanel
      variant="cards"
      iconStyle="plus"
      defaultValue={["a"]}
      items={[
        { id: "a", title: "Deployment window", meta: "60s", content: "Rolling health checks verify every edge node." },
        { id: "b", title: "Audit retention", meta: "90d", content: "Signed snapshots remain immutable for ninety days." }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `Array<{ id: string; title: string; meta?: string; content: ReactNode; disabled?: boolean }>` | — | Ordered disclosure items rendered as sculpted tonal cards. |
| `type` | `"single" \| "multiple"?` | `"single"` | Controls whether one or multiple panels may remain expanded concurrently; sets data-type. |
| `value` | `string[]?` | — | Controlled array of currently expanded item IDs. |
| `defaultValue` | `string[]?` | `[]` | Initial uncontrolled array of expanded item IDs. |
| `onValueChange` | `((ids: string[]) => void)?` | — | Callback invoked with the next list of expanded item IDs. |
| `variant` | `"cards" \| "recessed"?` | `"cards"` | Tonal surface layout using separated floating cards or a nested recessed tray; sets data-variant. |
| `iconStyle` | `"plus" \| "chevron"?` | `"plus"` | Spring-rotating disclosure glyph rotating 45deg (plus) or 180deg (chevron); sets data-icon-style. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the host with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--expand-panel-surface` | `color-mix(in srgb, var(--foreground) 4.5%, var(--background))` | Resting recessed tonal fill for cards and recessed tray. |
| `--expand-panel-card` | `var(--card)` | Elevated surface fill for expanded disclosure cards. |
| `--expand-panel-sheen` | `color-mix(in srgb, var(--foreground) 24%, transparent)` | Luminous perimeter border sheen tint when a card is expanded. |
| `--expand-panel-fg` | `var(--foreground)` | Header title and active inverted badge fill. |
| `--expand-panel-muted` | `var(--muted-foreground)` | Meta pill and body copy color. |
| `--expand-panel-radius` | `var(--radius-5)` | Outer radius for separated disclosure cards. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | cards \| recessed | Selected sculpted framing style. |
| `data-type` | single \| multiple | Single or multi-item disclosure behavior. |
| `data-icon-style` | plus \| chevron | Active disclosure icon glyph and rotation arc. |
| `data-state` | open \| closed | Open state on host and each individual item. |
| `data-open` | true \| false | Boolean string mirroring each item's expanded state. |

- Supports ArrowUp, ArrowDown, Home, and End keyboard focus traversal across non-disabled headers.
- Collapsed regions use the native inert attribute so hidden controls are skipped by Tab navigation.

### Motion

- **pointer enter on trigger button** — spring(460, 24); spring. Reduced motion: no badge hover scale.
- **header click or Enter/Space activation** — 280ms grid + spring(440, 22) icon + 540ms top glint; spring + cubic-bezier(0.22, 1, 0.36, 1). Reduced motion: instantaneous open/closed state with static 0deg, 45deg, or 180deg icon and zero lift.

### Fallback

Expands and collapses sculpted cards instantaneously with static rotated icons and calm luminous border highlight under reduced motion.

## 3D effect

A Three.js layer for Accordion: shutter blades and stepped boundary layers that open around the active section.

### Install

```bash
npx shadcn@latest add @thesa/accordion-layered-aperture
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Accordion } from "@/components/ui/accordion/component";
import { LayeredAperture } from "@/components/ui/accordion-layered-aperture/component";

const items = [
  { id: "shipping", title: "Shipping", content: <p>Orders leave within two days.</p> },
  { id: "returns", title: "Returns", content: <p>Return items within 30 days.</p> },
];

export function Example() {
  return <Accordion items={items} defaultValue={["shipping"]} effect={<LayeredAperture />} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto every effect root (one per item). |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--aperture-bleed` | `20px` | How far the effect layer reaches past each item. |
| `--radius-4` | `theme token` | Item radius the fallback outlines follow. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Closing and strength timing. |
| `--motion-reveal` | `theme token (500ms fallback in JS)` | Opening timing. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root: WebGL state; the static CSS layer shows unless ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-gl-fallback` | — | Marks the static CSS layer. |
| `data-state` | open \| closing \| closed | Mirrored from the item onto the effect root. |
| `data-active` | — | Mirrored from the active item. |

- Pass it as the effect prop of Accordion; one instance renders inside every item.
- The light is the item's text color: recolour with --foreground (or color) on the Accordion className.
- --aperture-bleed is declared on .thesa-layered-aperture itself; override with a more specific selector (.thesa-layered-aperture.my-class).
- Leave about 20px around the accordion and avoid overflow: hidden on close ancestors.
- --layered-aperture-ink is written by the component; do not set it.
- Reduced motion or no WebGL shows static offset outlines on open items.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state open** — blades part and layers step out over 1.2 x --motion-reveal; cubic ease-out in the frame loop. Reduced motion: no canvas; static outlines.
- **host data-state closing or closed** — aperture closes over 1.5 x --motion-panel; cubic curve in the frame loop. Reduced motion: outlines removed.
- **host data-active change** — strength settles with a --motion-panel time constant; exponential ease-out. Reduced motion: heavier static outline on the active section.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS layer replaces the canvas: two offset outlines around each open section, heavier on the active one. The accordion stays fully usable.

## Standard

An accessible disclosure list with single or multiple open panels, a shutter reveal, staggered content and a rotating iris indicator.

### Install

```bash
npx shadcn@latest add @thesa/accordion
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Accordion } from "@/components/ui/accordion/component";

const items = [
  { id: "shipping", title: "Shipping", content: <p>Orders leave within two days.</p> },
  { id: "returns", title: "Returns", content: <p>Return items within 30 days.</p> },
];

export function Example() {
  return <Accordion items={items} defaultValue={["shipping"]} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `AccordionItem[]` | — | Sections in order: { id: string; title: ReactNode; content: ReactNode; disabled?: boolean }. |
| `type` | `"single" \| "multiple"?` | `"single"` | How many panels may be open. |
| `value` | `string[]?` | — | Open item ids (controlled). |
| `defaultValue` | `string[]?` | `[]` | Open item ids on first render (uncontrolled). |
| `onValueChange` | `((value: string[]) => void)?` | — | Called with the new open ids. |
| `headingLevel` | `2 \| 3 \| 4 \| 5 \| 6?` | `3` | Heading level around each trigger. |
| `effect` | `ReactNode?` | — | Decorative layer inside every item, behind its content (aria-hidden, no pointer events), such as <LayeredAperture />. |
| `className` | `string?` | — | Merged onto the root. |
| `...props` | `Omit<HTMLAttributes<HTMLDivElement>, "defaultValue" \| "onChange">?` | — | Other div attributes (id, style, aria-*, data-*) are spread onto the root. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | `theme token` | Main ink: text, indicators and focus outlines. |
| `--background` | `theme token` | Page/surface colour. |
| `--muted-foreground` | `theme token` | Secondary and disabled text. |
| `--font-sans` | `theme token` | Font family. |
| `--text-body-s` | `theme token` | Text size. |
| `--thesa-ui-weight` | `theme token` | Weight of control labels. |
| `--radius-4` | `theme token` | Item radius. |
| `--shadow-md` | `theme token` | Item shadow. |
| `--space-5` | `theme token` | Gap between items and inner padding; --space-4 sets vertical padding. |
| `--motion-panel` | `theme token (180ms fallback in JS)` | Base animation duration. |
| `--motion-reveal` | `theme token` | Indicator rotation duration. |
| `--ease-out` | `theme token` | Easing of the animations (a cubic-bezier() value). |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | open \| closing \| closed | On each .thesa-accordion__item. |
| `data-open` | — | On open items. |
| `data-active` | — | On the most recently opened item. |
| `data-disabled` | — | On disabled items. |
| `data-id` | item id | On each item. |
| `data-moving` | — | On the root while items slide. |

- Needs the THESA theme tokens (colours, spacing, radius, type, motion) to be defined in the app.
- The root is full width up to max-width 36rem; change it through className. Component styles are single-class rules, so override with a more specific selector (for example .thesa-accordion.my-class) or rely on stylesheet order.
- Recolour with --foreground, --background and --muted-foreground on the root.
- Style parts with .thesa-accordion__item, .thesa-accordion__trigger, .thesa-accordion__body and .thesa-accordion__iris. Triggers are at least 52px high.
- Arrow Up/Down, Home and End move between headers.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **a panel opens** — following items slide over 1.5 x --motion-panel; content staggers in over 1.6 x --motion-panel each; var(--ease-out). Reduced motion: instant.
- **a panel closes** — content settles over --motion-panel, then following items slide over 1.5 x --motion-panel; var(--ease-out). Reduced motion: instant.
- **item open state (indicator)** — --motion-reveal; var(--ease-out). Reduced motion: no transition.

### Fallback

Reduced motion runs no Anime.js: panels open and close instantly, with no sliding, stagger or indicator transition.
