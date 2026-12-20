# Kinetic Text

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/kinetic-text-dark.png">
  <img alt="Kinetic Text" src="../../assets/kinetic-text-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Sculpted

Screen-reader-safe kinetic typography with 7 modes: blur-rise, slot-roll, stagger-words, shimmer, wave-chars, type-reveal with caret, and split-flip.

### Install

```bash
npx shadcn@latest add @thesa/kinetic-text
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { KineticText } from "@/components/ui/kinetic-text/component";

export function Example() {
  return <KineticText as="h1" mode="wave-chars" text="Precision interfaces built in motion" hoverShimmer />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `text` | `string` | — | Text string split into word or character spans while preserved intact via aria-label for assistive technologies. |
| `mode` | `"blur-rise" \| "slot-roll" \| "stagger-words" \| "shimmer" \| "wave-chars" \| "type-reveal" \| "split-flip"` | `"blur-rise"` | Choreography mode controlling word/character entrance, luminous caret typing, or pearlescent sheen sweep. |
| `as` | `"h1" \| "h2" \| "h3" \| "p" \| "span"` | `"h2"` | Semantic HTML heading or inline text element rendered as host. |
| `triggerKey` | `string \| number` | `0` | Changing this value replays the entrance choreography cleanly. |
| `delay` | `number` | `0` | Initial stagger start offset in milliseconds. |
| `hoverShimmer` | `boolean?` | `false` | Glides a subtle one-shot pearlescent shimmer across the text on pointer hover. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the typographic surface. |
| `ref` | `Ref<HTMLElement>` | — | Forwarded reference to the rendered heading or text element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--kinetic-text-fg` | `var(--foreground)` | Primary ink color for typography. |
| `--kinetic-text-shimmer-base` | `hsl(220 10% 76%)` | Base text ink tint during shimmer mode. |
| `--kinetic-text-shimmer-peak` | `hsl(0 0% 100%)` | Pearlescent highlight peak sweeping across shimmer typography. |
| `--kinetic-text-caret` | `var(--foreground)` | Luminous vertical caret fill in type-reveal mode. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-mode` | blur-rise \| slot-roll \| stagger-words \| shimmer \| wave-chars \| type-reveal \| split-flip | Active choreography mode. |
| `data-tag` | h1 \| h2 \| h3 \| p \| span | Rendered semantic element tag. |
| `data-state` | idle \| running \| settled | Current playback state of the text choreography. |

- The host sets aria-label to the complete text while individual word/character spans carry aria-hidden="true" so screen readers never stutter.
- Resting inline transform is cleared once reveal choreography settles to preserve razor-sharp subpixel text rendering.

### Motion

- **mount / triggerKey / mode change (blur-rise, slot-roll, stagger-words, split-flip)** — 480ms–520ms or spring settle with 44ms–52ms word stagger; outCubic / outExpo / spring(stiffness: 420, damping: 20, mass: 0.72). Reduced motion: Displays static final text immediately with no motion.
- **mount / triggerKey / mode change (wave-chars, type-reveal)** — spring(460, 18) with 22ms char stagger / sequential char reveal + 720ms caret fade; spring / linear. Reduced motion: Displays all characters immediately with caret hidden.
- **mode="shimmer" while in view or hoverShimmer pointerenter** — 2100ms sweep with 900ms loopDelay / 920ms hover sweep; inOutSine. Reduced motion: Renders solid foreground ink without gradient sheen sweep.

### Fallback

Renders full static typography immediately at resting opacity with solid foreground ink, hidden caret, and zero transforms under reduced motion.

## Standard

A token-styled headline that reveals line by line and word by word.

### Install

```bash
npx shadcn@latest add @thesa/split-headline
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { SplitHeadline } from "@/components/ui/split-headline/component";

export function Example() {
  return <SplitHeadline text={"Precision motion\nbuilt for interfaces"} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `text` | `string` | — | Headline copy; split into lines on newlines and revealed word by word. |
| `className` | `string?` | — | Additional class names merged onto the host element. |
| `stagger` | `number?` | `0.08` | Seconds between each word's reveal. |
| `as` | `"h1" \| "h2" \| "h3" \| "p"` | `"h2"` | The rendered host element. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--split-headline-fg` | `var(--foreground)` | Headline text color. |
| `--split-headline-glint` | `hsl(0 0% 100%)` | Specular shimmer highlight color on hover. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-reduced-motion` | true | Disables word reveal transforms when reduced motion is active. |

- Split lines using newline characters in the text prop.
- Hover sweeps a luminous monochrome glint across revealed words.

### Motion

- **mount** — 0.5s per word; var(--ease-out). Reduced motion: static text, no transform or opacity.

### Fallback

Reduced motion renders the full headline as static text with no transform or opacity change.
