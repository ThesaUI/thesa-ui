# Avatar Stack

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/avatar-dark.png">
  <img alt="Avatar Stack" src="../../assets/avatar-light.png" width="480">
</picture>

Registry items: the Sculpted component, an optional Three.js effect that plugs into its `effect` prop, and the standard component. Set up the registry first ([installation](../installation.md)).

## Sculpted

Overlapping circular user medallions that fan apart smoothly on hover or focus with a floating name-and-role pill and live status dots.

### Install

```bash
npx shadcn@latest add @thesa/avatar-stack
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { AvatarStack } from "@/components/ui/avatar-stack/component";

export function Example() {
  return (
    <AvatarStack
      items={[
        { id: "1", name: "Nadia K.", initials: "NK", role: "Design", status: "online", tone: "emerald" },
        { id: "2", name: "Marcus T.", initials: "MT", role: "Systems", status: "busy", tone: "gold" }
      ]}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `ReadonlyArray<AvatarStackItem>` | — | Ordered user medallion descriptors with id, name, initials, optional role, status, and tonal preset. |
| `max` | `number` | `5` | Maximum number of medallions displayed before summarizing remaining entries in a +N counter pill. |
| `size` | `"sm" \| "md" \| "lg"` | `"md"` | Medallion diameter preset (32px, 40px, or 48px). |
| `previewHoverIndex` | `number` | — | Optional controlled hover index for non-intrusive automated showcase previews. |
| `onSelectItem` | `(item: AvatarStackItem, index: number) => void` | — | Callback invoked when a medallion button is activated. |
| `effect` | `ReactNode` | — | Optional decorative layer mounted behind the medallion cluster. |
| `ref` | `Ref<HTMLDivElement>` | — | Forwarded reference to the root cluster container. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--avatar-stack-size` | `40px` | Diameter of each circular medallion. |
| `--avatar-stack-overlap` | `-10px` | Negative horizontal overlap applied between adjacent medallions. |
| `--avatar-stack-cutout` | `var(--background)` | Outer cutout halo color separating overlapping medallions cleanly. |
| `--avatar-stack-tooltip-bg` | `var(--card)` | Background surface for the floating name-and-role pill. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-size` | sm \| md \| lg | Reflects the active medallion size scale. |
| `data-state` | idle \| active | Indicates whether any medallion is currently hovered, focused, or previewed. |
| `data-tone` | slate \| emerald \| gold \| rose | Tonal medallion surface preset on each avatar button. |

- Provide at least 48px of clear headroom above the stack when rendering inside tight containers so floating tooltip pills never clip.
- Online status halo animations automatically observe viewport visibility and document.hidden.

### Motion

- **pointerenter / focus / previewHoverIndex** — spring settle; spring(stiffness: 480, damping: 21, mass: 0.74). Reduced motion: Positions medallions and floating tooltip statically with zero spring animation.
- **online status dot while in view** — 1650ms pulse with 650ms loopDelay; outCubic. Reduced motion: Displays steady solid status indicator with no pulsing halo.

### Fallback

Applies static horizontal separation, elevated z-index, and immediate floating tooltip visibility without spring transforms or status pulses under reduced motion.

## 3D effect

A Three.js layer for Avatar: a tilted orbit, particle halo and depth rim that react to presence, selection and hover.

### Install

```bash
npx shadcn@latest add @thesa/avatar-orbit-halo
```

### Dependencies

- npm: `cn@0.2.6`
- registry: `@thesa/gl-kit`, `@thesa/gl-kit-three`
- peer: React 19

### Usage

```tsx
import { Avatar } from "@/components/ui/avatar/component";
import { OrbitHalo } from "@/components/ui/avatar-orbit-halo/component";

export function Example() {
  return <Avatar name="Ada Lovelace" presence="online" size="lg" effect={<OrbitHalo />} />;
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `className` | `string?` | — | Merged onto the effect root. The root reads the closest ancestor with data-state, plus data-presence and data-selected; that element's text color tints the effect. While live it sets data-owns-ring and data-status="ready", replacing the avatar's own selection ring. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--orbit-halo-bleed` | `calc(var(--thesa-avatar-size, 48px) * 0.2 + 12px)` | How far the effect extends past the avatar. Set on .thesa-orbit-halo. |
| `--orbit-halo-ink` | — | Read only: written inline from the avatar's text color. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-status` | pending \| ready \| lost \| fallback | On the effect root. |
| `data-presence` | online \| away \| busy \| offline \| none | Mirrored from the avatar. |
| `data-selected` | — | Mirrored from the avatar. |
| `data-owns-ring` | — | With data-status="ready" it hides the avatar's selection ring. |
| `data-gl-effect` | — | Marks the effect root. |

- Install avatar too: this item does not depend on it. Pass the effect through the avatar effect prop.
- Recolor by setting color on the avatar, for example .thesa-avatar.my-avatar { color: var(--primary); }.
- Leave room around the avatar for the orbit and do not clip it.
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **host data-presence change** — one orbit lap over 2.4 x --motion-reveal and a pulse over 1.4 x --motion-reveal; cubic ease-out in the frame loop. Reduced motion: no canvas; static ring shaped by presence.
- **host data-selected** — ring flattens and closes with a --motion-panel time constant; exponential ease-out. Reduced motion: static solid ring.
- **host pointer enter or keyboard focus** — one lap; halo brightens with a --motion-panel time constant; ease-out. Reduced motion: none.

### Fallback

Without WebGL, with a lost context or under reduced motion a static CSS ring shows: dashed for away and offline, double for busy, solid when selected.

## Standard

A person or account avatar with image, initials, shaped presence badge, selection ring and group, plus a slot for a visual effect.

### Install

```bash
npx shadcn@latest add @thesa/avatar
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { Avatar, AvatarGroup } from "@/components/ui/avatar/component";

export function Example() {
  return (
    <AvatarGroup label="Project team">
      <Avatar name="Ada Lovelace" presence="online" />
      <Avatar name="Alan Turing" presence="away" size="md" />
    </AvatarGroup>
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `name` | `string` | — | Accessible name (with the presence word appended) and source of the initials. |
| `src` | `string?` | — | Image URL; initials show while loading or when it fails. |
| `initials` | `string?` | — | Overrides the derived initials. |
| `fallback` | `ReactNode?` | — | Shown instead of initials when there is no image. |
| `presence` | `"online" \| "away" \| "busy" \| "offline"?` | — | Sets data-presence; badge glyph shape and accessible name carry it, not color. |
| `size` | `"sm" \| "md" \| "lg"?` | `"md"` | 32, 48 or 72px; sets data-size. |
| `selected` | `boolean?` | `false` | Sets data-selected and shows the ring. |
| `onSelectedChange` | `(selected: boolean) => void?` | — | Renders a button with aria-pressed instead of an image role. |
| `effect` | `ReactNode?` | — | Layer behind the face (aria-hidden, no pointer events). Public DOM contract an effect can read from the avatar: data-state (loading\|image\|fallback), data-presence, data-selected, data-size, its text color, pointer and focus events. An effect root with data-owns-ring and data-status="ready" hides the built-in selection ring. |
| `label` | `string (AvatarGroup)` | — | AvatarGroup only (required there): accessible name of the group. |
| `children` | `ReactNode (AvatarGroup)` | — | The Avatar members of an AvatarGroup. |
| `className` | `string?` | — | Merged onto the root of Avatar or AvatarGroup. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--thesa-avatar-size` | `48px (32px sm, 72px lg)` | Diameter. Initials and presence badge scale with it. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-state` | loading \| image \| fallback | On the avatar root. |
| `data-size` | sm \| md \| lg | On the avatar root. |
| `data-presence` | online \| away \| busy \| offline | Present when presence is set. |
| `data-selected` | — | Present when selected. |

- The text color of .thesa-avatar is inherited by the initials. Face fill, ring and badge use var(--foreground) and var(--background).
- The ref and other HTML attributes (except onSelect) are forwarded to the root: a <button> when onSelectedChange is set, otherwise a <span role="img">.
- The selection ring and focus outline extend past the face, so avoid clipping parents.
- AvatarGroup overlaps adjacent avatars by var(--space-2).
- Requires the THESA design tokens (colors, motion) in your theme.
- Component styles live in the CSS components layer, so Tailwind utilities passed through className override them.

### Motion

- **image load** — --motion-reveal mask; image settles over 1.2 x --motion-reveal; var(--ease-out). Reduced motion: image appears.
- **presence mount or change** — --motion-reveal badge; pulse over 1.4 x --motion-reveal; back ease for the badge; var(--ease-out) pulse. Reduced motion: static badge.
- **selected becomes true** — --motion-reveal; var(--ease-out). Reduced motion: static ring.
- **group member added** — --motion-reveal with --motion-press stagger; var(--ease-out). Reduced motion: members appear.

### Fallback

Reduced motion runs no Anime.js: the image, presence badge, selection ring and group members appear as static changes.
