# Toggle Switch

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/switch-dark.png">
  <img alt="Toggle Switch" src="../../assets/switch-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Sculpted pill switch with a spring-physics liquid thumb that stretches mid-flight, pointer-hold compression, and luminous active track glow.

### Install

```bash
npx shadcn@latest add @thesa/toggle-switch
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { ToggleSwitch } from "@/components/ui/toggle-switch/component";

export function Example() {
  return (
    <ToggleSwitch
      label="Strict rate limiting"
      description="Reject burst traffic above 120 requests per second."
      defaultChecked
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `label` | `ReactNode?` | — | Visible label paired with the switch. |
| `description` | `ReactNode?` | — | Secondary description linked via aria-describedby. |
| `size` | `"sm" \| "md"?` | `"md"` | Track and thumb scale; sets data-size. |
| `tone` | `"neutral" \| "success"?` | `"neutral"` | Active track surface and inner luminous glow tone; sets data-tone. |
| `checked` | `boolean?` | — | Controlled switch state. |
| `defaultChecked` | `boolean?` | `false` | Initial switch state when uncontrolled. |
| `onCheckedChange` | `((checked: boolean) => void)?` | — | Called when switch toggles or resets. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the switch row. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--ts-track-off` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Unchecked recessed pill track surface. |
| `--ts-track-on` | `var(--foreground)` | Checked illuminated pill track fill. |
| `--ts-glow-inner` | `hsl(0 0% 100% / 0.48)` | Luminous inset glow inside the active track. |
| `--ts-glow-outer` | `color-mix(in srgb, var(--foreground) 34%, transparent)` | Soft outer halo around the active track. |
| `--ts-thumb-off` | `color-mix(in srgb, var(--foreground) 26%, var(--card))` | Unchecked elevated thumb cap surface. |
| `--ts-thumb-on` | `var(--card)` | Checked elevated thumb cap surface. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | unchecked \| checked | Current switch polarity. |
| `data-checked` | true \| false | Boolean checked flag. |
| `data-size` | sm \| md | Active track size. |
| `data-tone` | neutral \| success | Active track glow tone. |
| `data-disabled` | true \| false | Disabled or inside disabled fieldset. |

- Uses a native input[type=checkbox] with role=switch so forms submit and reset natively.

### Motion

- **pointer press-hold on switch** — spring settle; spring(stiffness: 540, damping: 24). Reduced motion: no press-hold deformation.
- **switch toggle** — 280ms; spring(stiffness: 420, damping: 26, mass: 0.82). Reduced motion: instant translateX snap and static inner glow without liquid stretch.

### Fallback

Thumb snaps immediately between track ends with static luminous active polarity and no stretch motion.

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

| CSS variable | Default | Description |
| --- | --- | --- |
| `--sw-track-off` | `color-mix(in srgb, var(--foreground) 5.5%, var(--background))` | Off-state sculpted track well background. |
| `--sw-track-on` | `var(--foreground)` | On-state track fill. |
| `--sw-thumb-off` | `color-mix(in srgb, var(--foreground) 26%, var(--card))` | Off-state thumb surface. |
| `--sw-thumb-on` | `var(--card)` | On-state thumb surface. |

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
