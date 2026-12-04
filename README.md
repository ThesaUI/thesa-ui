<div align="center">

# THESA UI

**Twenty accessible React components that behave like small engineered objects — each paired with an optional Three.js visual layer.**

[![CI](https://github.com/ThesaUI/thesa-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/ThesaUI/thesa-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-18181b?style=flat-square)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-18181b?style=flat-square)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-18181b?style=flat-square)](tsconfig.json)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-18181b?style=flat-square)](package.json)
[![shadcn Registry](https://img.shields.io/badge/shadcn_registry-42_items-18181b?style=flat-square)](registry.json)

<br />

[Quick Start](#quick-start) · [Components](#components) · [How It Works](#how-it-works) · [Documentation](#documentation) · [Contributing](#contributing)

<br />

<a href="#components">
  <img alt="THESA UI 3D effects bento showcase" src="assets/thesa-showcase.webp" width="840" />
</a>

<sub>Live WebGL2 + Anime.js motion showcase — Accordion, Avatar, Button, Progress, Card, Dropdown Menu, and Badge.</sub>

</div>

---

## Why THESA UI

| Principle | What it means in practice |
| --- | --- |
| **You own the code** | Installed into your repository via the `shadcn` CLI (`@thesa/*`). Edit components, tokens, and shaders directly. |
| **Standard first** | Semantic HTML, keyboard & touch support, visible focus rings, and Anime.js choreography — **no Three.js required**. |
| **3D is strictly opt-in** | Drop any effect into the `effect` prop (`<Button effect={<EnergyCore />} />`) without changing the host API. |
| **One shared WebGL2 stage** | `lib/thesa-gl` renders every active effect through a single hidden Three.js renderer and copies frames to per-effect 2D canvases, preserving normal DOM stacking. |
| **On-demand rendering** | Renders only when state changes or an animation is active; pauses off-screen (`IntersectionObserver`) and in hidden tabs. |
| **Graceful fallback** | Automatically switches to a static CSS layer (`data-gl-fallback`) when WebGL2 is unavailable, context is lost, or `prefers-reduced-motion` is enabled. |

---

## How It Works

Effects never hijack pointer events, wrap your markup, or alter accessibility semantics. Instead, each effect mounts inside an `aria-hidden` layer and observes the host component's public DOM contract (`data-state`, `data-pressed`, `disabled`, `aria-disabled`, and computed theme tokens):

```mermaid
flowchart LR
    Host["Host Component (e.g. Button, Card)"] -->|"Exposes data-state, data-pressed, CSS tokens"| Effect["Opt-in 3D Effect (e.g. EnergyCore)"]
    Effect -->|"prefers-reduced-motion or no WebGL2"| Fallback["Static CSS Layer (data-gl-fallback)"]
    Effect -->|"WebGL2 available"| Stage["Shared Stage (1 hidden Three.js renderer)"]
    Stage -->|"Renders on demand & copies frame"| Canvas["Per-Effect 2D Canvas (pointer-events: none)"]
```

- **`@thesa/gl-kit`** provides context lifecycle management, WebGL2 shader helpers, token color parsing, and `useRaf` / `useGLContext`.
- **`@thesa/gl-kit-three`** provides the shared Three.js `createStageView` orchestrator and GPU resource disposal (`disposeObject3D`).

---

## Quick Start

**Requirements:** React 19, TypeScript, and a project configured for the [shadcn CLI](https://ui.shadcn.com/docs/cli) with the `@/*` import alias.

### 1. Register the `@thesa` namespace

Add the registry to your `components.json`:

```json
{
  "registries": {
    "@thesa": "https://raw.githubusercontent.com/ThesaUI/thesa-ui/main/r/{name}.json"
  }
}
```

### 2. Install a component (and optionally its 3D effect)

```bash
# Standard component only (zero Three.js dependency)
npx shadcn@latest add @thesa/button

# Optional 3D effect (automatically pulls in @thesa/gl-kit, @thesa/gl-kit-three, and three)
npx shadcn@latest add @thesa/button-energy-core
```

### 3. Compose them together

```tsx
"use client";

import { Button } from "@/components/ui/button/component";
import { EnergyCore } from "@/components/ui/button-energy-core/component";

export function Example() {
  return <Button effect={<EnergyCore />}>Deploy release</Button>;
}
```

> **Framework & styling notes:** Components include `"use client"` directives for Next.js App Router and Vite compatibility. Styles live in the CSS `components` layer and read standard shadcn variables (`--background`, `--foreground`, `--border`), so Tailwind utilities and `.dark` mode work out of the box. See [Installation](docs/installation.md) and [Theming](docs/theming.md).

---

## Components

Every component ships in two registry items: a lean **Standard** component and an optional **3D Effect**. Click any preview to open its full API, CSS tokens, motion choreography, and fallback documentation.

### Actions

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/button.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/button-dark.png">
          <img alt="Button with Energy Core effect" src="assets/button-light.png" width="260">
        </picture>
        <br />
        <strong>Button</strong>
      </a>
      <br />
      <code>@thesa/button</code>
      <br />
      <sub>+ <code>@thesa/button-energy-core</code> — corona, energy shells, travelling light &amp; press waves.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/icon-button.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/icon-button-dark.png">
          <img alt="Icon Button with Glyph Mechanism effect" src="assets/icon-button-light.png" width="260">
        </picture>
        <br />
        <strong>Icon Button</strong>
      </a>
      <br />
      <code>@thesa/icon-button</code>
      <br />
      <sub>+ <code>@thesa/icon-button-glyph-mechanism</code> — extruded gear &amp; bracket ring that ratchet and spark.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/link.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/link-dark.png">
          <img alt="Link with Portal Trace effect" src="assets/link-light.png" width="260">
        </picture>
        <br />
        <strong>Link</strong>
      </a>
      <br />
      <code>@thesa/link</code>
      <br />
      <sub>+ <code>@thesa/link-portal-trace</code> — light trail and particles running into a portal.</sub>
    </td>
  </tr>
</table>

### Forms

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/input.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/input-dark.png">
          <img alt="Input with Fluid Field effect" src="assets/input-light.png" width="260">
        </picture>
        <br />
        <strong>Input</strong>
      </a>
      <br />
      <code>@thesa/input</code>
      <br />
      <sub>+ <code>@thesa/input-fluid-field</code> — liquid membrane with focus waves, typing pulses &amp; state tension.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/textarea.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/textarea-dark.png">
          <img alt="Textarea with Expanding Canvas effect" src="assets/textarea-light.png" width="260">
        </picture>
        <br />
        <strong>Textarea</strong>
      </a>
      <br />
      <code>@thesa/textarea</code>
      <br />
      <sub>+ <code>@thesa/textarea-expanding-canvas</code> — layered sheets with contour waves &amp; height-reactive depth.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/checkbox.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/checkbox-dark.png">
          <img alt="Checkbox with Particle Assembly effect" src="assets/checkbox-light.png" width="260">
        </picture>
        <br />
        <strong>Checkbox</strong>
      </a>
      <br />
      <code>@thesa/checkbox</code>
      <br />
      <sub>+ <code>@thesa/checkbox-particle-assembly</code> — geometric fragments assemble when checked &amp; disperse on clear.</sub>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/switch.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/switch-dark.png">
          <img alt="Switch with Orbit Toggle effect" src="assets/switch-light.png" width="260">
        </picture>
        <br />
        <strong>Switch</strong>
      </a>
      <br />
      <code>@thesa/switch</code>
      <br />
      <sub>+ <code>@thesa/switch-orbit-toggle</code> — lit 3D thumb &amp; outer orbit carrying a satellite across on toggle.</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/select.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/select-dark.png">
          <img alt="Select with Spatial Index effect" src="assets/select-light.png" width="260">
        </picture>
        <br />
        <strong>Select</strong>
      </a>
      <br />
      <code>@thesa/select</code>
      <br />
      <sub>+ <code>@thesa/select-spatial-index</code> — stacked index cards with parallax, edge ruler &amp; locking focus brackets.</sub>
    </td>
  </tr>
</table>

### Navigation

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/tabs.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/tabs-dark.png">
          <img alt="Tabs with Shifting Rail effect" src="assets/tabs-light.png" width="260">
        </picture>
        <br />
        <strong>Tabs</strong>
      </a>
      <br />
      <code>@thesa/tabs</code>
      <br />
      <sub>+ <code>@thesa/tabs-shifting-rail</code> — liquid-metal rail that squeezes in transit &amp; splashes on land.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/dropdown-menu.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/dropdown-menu-dark.png">
          <img alt="Dropdown Menu with Folded Space effect" src="assets/dropdown-menu-light.png" width="260">
        </picture>
        <br />
        <strong>Dropdown Menu</strong>
      </a>
      <br />
      <code>@thesa/dropdown-menu</code>
      <br />
      <sub>+ <code>@thesa/dropdown-menu-folded-space</code> — unfolding depth planes, refractive edge &amp; active-row light wake.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/accordion.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/accordion-dark.png">
          <img alt="Accordion with Layered Aperture effect" src="assets/accordion-light.png" width="260">
        </picture>
        <br />
        <strong>Accordion</strong>
      </a>
      <br />
      <code>@thesa/accordion</code>
      <br />
      <sub>+ <code>@thesa/accordion-layered-aperture</code> — shutter blades &amp; stepped boundary layers around open sections.</sub>
    </td>
  </tr>
</table>

### Overlays

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/dialog.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/dialog-dark.png">
          <img alt="Dialog with Dimensional Arrival effect" src="assets/dialog-light.png" width="260">
        </picture>
        <br />
        <strong>Dialog</strong>
      </a>
      <br />
      <code>@thesa/dialog</code>
      <br />
      <sub>+ <code>@thesa/dialog-dimensional-arrival</code> — point of light opening into depth frames, with a wave on confirm.</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/popover.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/popover-dark.png">
          <img alt="Popover with Orbiting Surface effect" src="assets/popover-light.png" width="260">
        </picture>
        <br />
        <strong>Popover</strong>
      </a>
      <br />
      <code>@thesa/popover</code>
      <br />
      <sub>+ <code>@thesa/popover-orbiting-surface</code> — shallow back plate, orbiting trigger marker &amp; anchor tether.</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/tooltip.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/tooltip-dark.png">
          <img alt="Tooltip with Signal Lens effect" src="assets/tooltip-light.png" width="260">
        </picture>
        <br />
        <strong>Tooltip</strong>
      </a>
      <br />
      <code>@thesa/tooltip</code>
      <br />
      <sub>+ <code>@thesa/tooltip-signal-lens</code> — optical lens beside the trigger, hairline link &amp; refractive edge.</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/drawer.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/drawer-dark.png">
          <img alt="Drawer with Spatial Slide effect" src="assets/drawer-light.png" width="260">
        </picture>
        <br />
        <strong>Drawer</strong>
      </a>
      <br />
      <code>@thesa/drawer</code>
      <br />
      <sub>+ <code>@thesa/drawer-spatial-slide</code> — shallow side planes behind the panel with a travelling edge seam.</sub>
    </td>
  </tr>
</table>

### Data Display

<table>
  <tr>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/card.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/card-dark.png">
          <img alt="Card with Living Artifact effect" src="assets/card-light.png" width="260">
        </picture>
        <br />
        <strong>Card</strong>
      </a>
      <br />
      <code>@thesa/card</code>
      <br />
      <sub>+ <code>@thesa/card-living-artifact</code> — material strata, depth edges, travelling light &amp; press wave.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/badge.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/badge-dark.png">
          <img alt="Badge with Material Stamp effect" src="assets/badge-light.png" width="260">
        </picture>
        <br />
        <strong>Badge</strong>
      </a>
      <br />
      <code>@thesa/badge</code>
      <br />
      <sub>+ <code>@thesa/badge-material-stamp</code> — bevel edge, perforated stamp frame, ink flecks &amp; foil bands.</sub>
    </td>
    <td align="center" width="33%" valign="top">
      <a href="docs/components/avatar.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/avatar-dark.png">
          <img alt="Avatar with Orbit Halo effect" src="assets/avatar-light.png" width="260">
        </picture>
        <br />
        <strong>Avatar</strong>
      </a>
      <br />
      <code>@thesa/avatar</code>
      <br />
      <sub>+ <code>@thesa/avatar-orbit-halo</code> — tilted orbit, particle halo &amp; depth rim reacting to presence &amp; hover.</sub>
    </td>
  </tr>
</table>

### Feedback

<table>
  <tr>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/progress.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/progress-dark.png">
          <img alt="Progress with Orbiting Field effect" src="assets/progress-light.png" width="260">
        </picture>
        <br />
        <strong>Progress</strong>
      </a>
      <br />
      <code>@thesa/progress</code>
      <br />
      <sub>+ <code>@thesa/progress-orbiting-field</code> — orbiting energy object that tightens &amp; locks at 100%.</sub>
    </td>
    <td align="center" width="50%" valign="top">
      <a href="docs/components/skeleton.md">
        <picture>
          <source media="(prefers-color-scheme: dark)" srcset="assets/skeleton-dark.png">
          <img alt="Skeleton with Volumetric Scan effect" src="assets/skeleton-light.png" width="260">
        </picture>
        <br />
        <strong>Skeleton</strong>
      </a>
      <br />
      <code>@thesa/skeleton</code>
      <br />
      <sub>+ <code>@thesa/skeleton-volumetric-scan</code> — scanning plane raising depth contours around placeholder shapes.</sub>
    </td>
  </tr>
</table>

<details>
<summary><strong>Full Registry Index (42 items)</strong> — quick lookup table</summary>

| Category | Component | Standard Registry ID | 3D Effect Registry ID |
| --- | --- | --- | --- |
| Core | GL Kit | `@thesa/gl-kit` | — |
| Core | GL Kit Three.js Adapter | `@thesa/gl-kit-three` | — |
| Actions | [Button](docs/components/button.md) | `@thesa/button` | `@thesa/button-energy-core` |
| Actions | [Icon Button](docs/components/icon-button.md) | `@thesa/icon-button` | `@thesa/icon-button-glyph-mechanism` |
| Actions | [Link](docs/components/link.md) | `@thesa/link` | `@thesa/link-portal-trace` |
| Forms | [Input](docs/components/input.md) | `@thesa/input` | `@thesa/input-fluid-field` |
| Forms | [Textarea](docs/components/textarea.md) | `@thesa/textarea` | `@thesa/textarea-expanding-canvas` |
| Forms | [Checkbox](docs/components/checkbox.md) | `@thesa/checkbox` | `@thesa/checkbox-particle-assembly` |
| Forms | [Switch](docs/components/switch.md) | `@thesa/switch` | `@thesa/switch-orbit-toggle` |
| Forms | [Select](docs/components/select.md) | `@thesa/select` | `@thesa/select-spatial-index` |
| Navigation | [Tabs](docs/components/tabs.md) | `@thesa/tabs` | `@thesa/tabs-shifting-rail` |
| Navigation | [Dropdown Menu](docs/components/dropdown-menu.md) | `@thesa/dropdown-menu` | `@thesa/dropdown-menu-folded-space` |
| Navigation | [Accordion](docs/components/accordion.md) | `@thesa/accordion` | `@thesa/accordion-layered-aperture` |
| Overlays | [Dialog](docs/components/dialog.md) | `@thesa/dialog` | `@thesa/dialog-dimensional-arrival` |
| Overlays | [Popover](docs/components/popover.md) | `@thesa/popover` | `@thesa/popover-orbiting-surface` |
| Overlays | [Tooltip](docs/components/tooltip.md) | `@thesa/tooltip` | `@thesa/tooltip-signal-lens` |
| Overlays | [Drawer](docs/components/drawer.md) | `@thesa/drawer` | `@thesa/drawer-spatial-slide` |
| Data Display | [Card](docs/components/card.md) | `@thesa/card` | `@thesa/card-living-artifact` |
| Data Display | [Badge](docs/components/badge.md) | `@thesa/badge` | `@thesa/badge-material-stamp` |
| Data Display | [Avatar](docs/components/avatar.md) | `@thesa/avatar` | `@thesa/avatar-orbit-halo` |
| Feedback | [Progress](docs/components/progress.md) | `@thesa/progress` | `@thesa/progress-orbiting-field` |
| Feedback | [Skeleton](docs/components/skeleton.md) | `@thesa/skeleton` | `@thesa/skeleton-volumetric-scan` |

</details>

---

## Documentation

- [Installation](docs/installation.md) — Registry setup, Next.js & Vite configuration, and troubleshooting.
- [Theming](docs/theming.md) — CSS variables, `.dark` mode support, and CSS `@layer components` overrides.
- [Accessibility & Motion](docs/accessibility.md) — Semantic HTML, keyboard/focus guarantees, and `prefers-reduced-motion` behavior.
- [Changelog](CHANGELOG.md) — Release history following Keep a Changelog & SemVer.

---

## Repository Layout

| Path | Contents |
| --- | --- |
| `components/ui/` | Component and 3D effect sources, structured exactly as installed via shadcn CLI |
| `lib/thesa-gl/` | Shared WebGL2 lifecycle, shader helpers, and Three.js shared-stage renderer |
| `r/` | Static JSON registry payloads served to `npx shadcn@latest add` |
| `examples/` | Usage examples for all 40 items, type-checked in CI |
| `docs/` | Setup guides and per-component documentation |
| `assets/` | Light & dark preview renders for every component |
| `scripts/` | Registry integrity verification (`check-registry.mjs`) |
| `registry.json` | Root registry index |

## Development

```bash
npm install
npm run check           # runs TypeScript type-checking + registry sync check
npm run check:registry  # verifies all 42 r/*.json files match source files
```

---

## Contributing

Contributions, bug reports, and pull requests are welcome!

- Read [CONTRIBUTING.md](CONTRIBUTING.md) for workflow, quality bar, and Conventional Commits guidelines.
- Review the [Code of Conduct](CODE_OF_CONDUCT.md).
- Report security vulnerabilities privately via [SECURITY.md](SECURITY.md).

## Credits

Built on [Three.js](https://threejs.org) (MIT) and [Anime.js](https://animejs.com) (MIT). Compatible with the [shadcn/ui](https://ui.shadcn.com) registry specification.

## License

[MIT](LICENSE) © 2026 ThesaUI
