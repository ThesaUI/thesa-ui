# Link

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/link-dark.png">
  <img alt="Link with its 3D effect" src="../../assets/link-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A real anchor whose underline draws like a moving trace, with an external-link treatment and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/link
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Link } from "@/components/ui/link/component";

export function Example() {
  return (
    <p>
      Every release is recorded in the <Link href="/changelog">changelog</Link>.{" "}
      <Link href="https://example.com" variant="standalone" external>
        View the source
      </Link>
    </p>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `href` | `string` | — | Destination of the native anchor. |
| `variant` | `"inline" \| "standalone"?` | `"inline"` | Inline keeps a resting underline; sets data-variant. |
| `direction` | `"forward" \| "back"?` | `"forward"` | Way the trace travels; sets data-direction. |
| `external` | `boolean?` | `false` | New tab with rel, icon and announced hint; sets data-external. |
| `highlighted` | `boolean?` | `false` | Holds the trace drawn. |
| `effect` | `ReactNode?` | — | Layer behind the text (aria-hidden, no pointer events). Public DOM contract on the anchor: data-state (idle\|active), data-hover (hover, keyboard focus or highlighted), data-pressed, data-direction, data-external. |
| `className` | `string?` | — | Merged onto the anchor. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--foreground` | — | Theme token for the text and focus outline; the underline follows the text color. |
| `--gold` | — | Theme token for the highlight that trails the drawing underline. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-variant` | inline \| standalone | Layout variant. |
| `data-direction` | forward \| back | Way the trace travels. |
| `data-external` | — | Present when external is set. |
| `data-state` | idle \| active | active for a short moment after a click. |
| `data-hover` | — | Present on hover, keyboard focus or highlighted. |
| `data-pressed` | — | Present while held by pointer or Enter. |

- Recolor by setting color on the link (className or style); the underline uses currentColor.
- Font size is inherited; the font family is var(--font-sans).
- The link is inline-block, so a long inline link does not break across lines like a plain anchor.
- standalone has a 32px minimum height and no resting underline.
- This renders a plain <a>; it does not wrap a framework router link.
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **pointer enter, keyboard focus or highlighted (data-hover)** — draw over --motion-reveal; retract over --motion-panel; highlight over --motion-reveal plus --motion-panel; var(--ease-out). Reduced motion: underline appears and disappears instantly.
- **pointerdown or Enter keydown** — --motion-press compression; return over --motion-panel; var(--ease-out). Reduced motion: thicker underline.
- **activation (click)** — travel over 1.2 x --motion-reveal; var(--ease-out). Reduced motion: thicker underline while active.

### Fallback

Reduced motion runs no Anime.js: the underline appears at once on hover and focus, and thickens while pressed or active.

## 3D effect

A Three.js layer for Link: a light trail and particles running into a small portal, tinted by the link's text color.

### Install

```bash
npx shadcn@latest add @thesa/link-portal-trace
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Link } from "@/components/ui/link/component";
import { PortalTrace } from "@/components/ui/link-portal-trace/component";

export function Example() {
  return (
    <Link href="/docs" variant="standalone" effect={<PortalTrace />}>
      Read the documentation
    </Link>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-hover, data-pressed and data-direction; its text color tints the effect. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--portal-trace-tail` | `12px` | Extension of the layer behind the start of the link. Use px. |
| `--portal-trace-lead` | `36px` | Extension past the destination end, where the portal sits. Use px. |
| `--portal-trace-bleed` | `14px` | Extension above and below the link. Use px. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-gl-effect` | — | Always present on the effect root. |
| `data-status` | pending \| ready \| lost \| fallback | WebGL state on the effect root; the static CSS layer is hidden only when ready. Reduced motion always gives fallback. |
| `data-gl-fallback` | — | Marks the static CSS fallback element inside the root. |
| `data-state` | idle \| active | Mirrored from the host onto the effect root. |
| `data-direction` | forward \| back | Mirrored from the host; back flips the whole layer. |
| `data-hover` | — | Mirrored from the host. |

- Recolor by setting color on the link. --portal-trace-color is written by the component and is not an override.
- Leave about 36px free after the link (before it when direction is back) so neighbouring text is not covered. The effect is decorative: it is inside an aria-hidden, pointer-events: none layer, draws outside the host, and needs ancestors that do not clip (no overflow: hidden) plus free space around the host.
- The three size variables are read by the scene as pixel numbers; other units give wrong geometry.
- Install the Link component too; the effect does not install it. It needs gl-kit and gl-kit-three (which installs three).
- The component uses hooks and ships without a "use client" directive: in React Server Component frameworks, render it from a Client Component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-hover** — portal opens with a 0.35 x --motion-reveal time constant; particles drift for 6 x --motion-reveal; exponential ease-out. Reduced motion: no canvas; static ring.
- **host data-pressed** — 0.15 x --motion-reveal time constant; exponential ease-out. Reduced motion: static ring.
- **host data-state active** — comet over 1.4 x --motion-reveal; linear travel with a sine flash. Reduced motion: brighter static ring.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS portal ring replaces the canvas and brightens on hover, focus and activation.
