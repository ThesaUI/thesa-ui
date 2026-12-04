# Switch

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/switch-dark.png">
  <img alt="Switch with its 3D effect" src="../../assets/switch-light.png" width="480">
</picture>

Two registry items: the standard component, and an optional Three.js effect that plugs into its `effect` prop. Set up the registry first ([installation](../installation.md)).

## Standard

A native switch whose thumb travels a shallow orbital channel, with bar and ring marks and a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/switch
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Switch } from "@/components/ui/switch/component";

export function Example() {
  return (
    <>
      <label htmlFor="sync">Sync automatically</label>
      <Switch id="sync" defaultChecked onCheckedChange={(checked) => console.log(checked)} />
    </>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `checked` | `boolean?` | — | Controlled state; sets aria-checked and data-state (checked\|unchecked). |
| `defaultChecked` | `boolean?` | `false` | Initial state when uncontrolled. |
| `onCheckedChange` | `(checked: boolean) => void?` | — | Called with the next state on click, Space or Enter. |
| `disabled` | `boolean?` | `false` | Native disabled: not focusable, no motion, reduced contrast. |
| `effect` | `ReactNode?` | — | Layer behind the thumb (aria-hidden, no pointer events). It can read data-state (checked\|unchecked), data-pressed, disabled and [data-switch-thumb]; data-owns-thumb with data-status="ready" hides the built-in thumb. |
| `className` | `string?` | — | Merged onto the button. |
| `id` | `string?` | — | Native button id, used by a label's htmlFor. |
| `aria-label` | `string?` | — | Accessible name when there is no visible label. |
| `onClick` | `MouseEventHandler<HTMLButtonElement>?` | — | Called first; preventDefault() stops the toggle. |
| `ref` | `Ref<HTMLButtonElement>?` | — | Forwarded to the button. Other button attributes pass through; children, type and role are omitted. It renders no form input, so name and value do not submit the state. |

### Customization

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | checked \| unchecked | On the button. |
| `data-pressed` | — | On the button while pressed by pointer, Space or Enter. |
| `data-switch-thumb` | — | On the thumb element. |
| `data-owns-thumb` | — | Set by an effect; with data-status="ready" on the same element the built-in thumb is hidden. |

- No component-specific CSS variables. Colors use --foreground, --background and --muted-foreground; override .thesa-switch, .thesa-switch[data-state="checked"] and .thesa-switch__thumb to recolor.
- The size is fixed at 56 x 32px with a 24px thumb and a checked translateX(24px). When resizing, override the thumb, its checked transform and the marks too.
- Name it with <label htmlFor> or aria-label.
- Colors, radii, spacing and motion come from THESA tokens (--foreground, --background, --motion-*, --ease-out and others), so changing those tokens in your theme restyles the component.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **checked change** — --motion-reveal turning on; two --motion-panel turning off; var(--ease-out). Reduced motion: no travel animation; the thumb is placed at once.
- **data-pressed** — instant; none. Reduced motion: same static size change.

### Fallback

Reduced motion and disabled run no Anime.js: the thumb is placed on its resting side and the marks change.

## 3D effect

A Three.js layer for Switch: a lit 3D thumb and an outer orbit that carries a satellite across on every change.

### Install

```bash
npx shadcn@latest add @thesa/switch-orbit-toggle
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Switch } from "@/components/ui/switch/component";
import { OrbitToggle } from "@/components/ui/switch-orbit-toggle/component";

export function Example() {
  return (
    <Switch aria-label="Email alerts" effect={<OrbitToggle />} />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The effect reads the closest ancestor with data-state (checked\|unchecked), data-pressed, disabled and the background color of [data-switch-thumb]. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--orbit-toggle-bleed` | `22px` | How far the layer extends outside the switch. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | Set on the effect root. The static CSS fallback is hidden only when ready. |
| `data-gl-effect` | — | Marks the effect root. |
| `data-owns-thumb` | — | Tells Switch to hide its thumb once the effect is ready. |
| `data-state` | checked \| unchecked | Mirrored from the host onto the effect root. |
| `data-disabled` | — | Set when the host matches :disabled. |

- The 3D thumb takes the background color of the switch's own thumb, so recolor .thesa-switch__thumb. The orbit uses --foreground.
- --orbit-toggle-thumb is written inline by the component; do not set it yourself.
- Override the effect's variables with a selector more specific than its own, for example .orbit-toggle.my-effect, and pass className="my-effect" to the effect.
- The effect extends past the host by its bleed. Leave at least that much free space around it and avoid ancestors with overflow: hidden, which clip it.
- Pass it as the effect prop of Switch.
- WebGL runs on the shared gl-kit stage; three is installed through the gl-kit-three registry dependency.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-state change** — --motion-reveal turning on; two --motion-panel turning off; cubic ease-out in the frame loop. Reduced motion: no canvas; the static CSS orbit shows.
- **host data-pressed** — time constant of a third of --motion-panel; exponential ease-out. Reduced motion: no canvas.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS orbit shows, its satellite left when off and right when on. The host thumb stays visible.
