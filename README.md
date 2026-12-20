<div align="center">

# THESA UI

**129 tactile, kinetic React components (89 component families) across Sculpted, 3D Effect (WebGL), and Standard tiers — installed straight into your project via the shadcn CLI.**

[![CI](https://github.com/ThesaUI/thesa-ui/actions/workflows/ci.yml/badge.svg)](https://github.com/ThesaUI/thesa-ui/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-18181b?style=flat-square)](LICENSE)
[![React 19](https://img.shields.io/badge/React-19-18181b?style=flat-square)](package.json)
[![TypeScript](https://img.shields.io/badge/TypeScript-7.0-18181b?style=flat-square)](tsconfig.json)
[![Anime.js](https://img.shields.io/badge/Anime.js-5.0-18181b?style=flat-square)](package.json)
[![Three.js](https://img.shields.io/badge/Three.js-0.187-18181b?style=flat-square)](package.json)
[![shadcn Registry](https://img.shields.io/badge/shadcn_registry-131_items-18181b?style=flat-square)](registry.json)

<br />

[Quick Start](#quick-start) · [Components](#components) · [How It Works](#how-it-works) · [Accessibility](#accessibility--motion) · [Documentation](#documentation) · [Feedback](#feedback--maintenance)

<br />

<a href="#components">
  <img alt="THESA UI — Sculpted and 3D WebGL component showcase" src="assets/thesa-showcase.webp" width="840" />
</a>

<sub>Live Sculpted + WebGL2 + Anime.js showcase — Command Palette, Ring Gauge, Card Living Artifact, Button Energy Core, Meter Bar, Like Burst, Dropdown Folded Space, and Dock Bar.</sub>

</div>

---

## Why THESA UI

| Principle | What it means in practice |
| --- | --- |
| **You own the code** | Installed directly into your repository via the `shadcn` CLI (`@thesa/*`). Edit components, tokens, and shaders freely. |
| **Three craft tiers** | **Sculpted** tactile components with Anime.js 5 choreography, lean **Standard** primitives (zero Three.js), and opt-in **3D WebGL Effects**. |
| **3D is strictly opt-in** | Drop any effect into the `effect` prop (`<Button effect={<EnergyCore />} />`) without changing the host API. |
| **One shared WebGL2 stage** | `lib/thesa-gl` renders every active 3D effect through a single hidden Three.js renderer and copies frames to per-effect 2D canvases, preserving normal DOM stacking. |
| **On-demand rendering** | Renders only when state changes or an animation is active; pauses off-screen (`IntersectionObserver`) and in hidden tabs. |
| **Graceful fallback** | Automatically falls back to a clean static CSS layer (`data-gl-fallback`) when WebGL2 is unavailable, context is lost, or `prefers-reduced-motion` is enabled. |

---

## How It Works

3D effects never hijack pointer events, wrap your markup, or alter accessibility semantics. Each effect mounts inside an `aria-hidden` layer and observes the host component's public DOM contract (`data-state`, `data-pressed`, `disabled`, `aria-disabled`, and computed CSS theme tokens):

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

### 2. Install any component

```bash
# Install a Sculpted tactile component
npx shadcn@latest add @thesa/action-button

# Or install a lean Standard primitive + optional 3D WebGL effect
npx shadcn@latest add @thesa/button
npx shadcn@latest add @thesa/button-energy-core
```

### 3. Use it in your app

```tsx
"use client";

import { Button } from "@/components/ui/button/component";
import { EnergyCore } from "@/components/ui/button-energy-core/component";

export function Example() {
  return <Button effect={<EnergyCore />}>Deploy release</Button>;
}
```

> **Framework & styling notes:** Components include `"use client"` directives for Next.js App Router and Vite compatibility. Styles live in the CSS `@layer components` and read standard shadcn variables (`--background`, `--foreground`, `--border`), so Tailwind utilities and `.dark` mode work out of the box. See [Installation](docs/installation.md) and [Theming](docs/theming.md).

---

## Components

Browse by tier or expand any category below. Click any component name to open its full API, CSS tokens, motion choreography, and fallback documentation.

### Core Multi-Tier Families (20 families — Sculpted · 3D Effect · Standard)

<details open>
<summary><strong>Actions</strong> — 3 component families (Sculpted · 3D · Standard)</summary>

| Component | Sculpted | 3D effect | Standard |
| --- | --- | --- | --- |
| [Action Button](docs/components/button.md) | `@thesa/action-button` | `@thesa/button-energy-core` | `@thesa/button` |
| [Action Icon](docs/components/icon-button.md) | `@thesa/action-icon` | `@thesa/icon-button-glyph-mechanism` | `@thesa/icon-button` |
| [Link](docs/components/link.md) | — | `@thesa/link-portal-trace` | `@thesa/link` |

</details>

<details open>
<summary><strong>Forms</strong> — 5 component families (Sculpted · 3D · Standard)</summary>

| Component | Sculpted | 3D effect | Standard |
| --- | --- | --- | --- |
| [Text Field](docs/components/input.md) | `@thesa/text-field` | `@thesa/input-fluid-field` | `@thesa/input` |
| [Autosize Textarea](docs/components/textarea.md) | `@thesa/autosize-textarea` | `@thesa/textarea-expanding-canvas` | `@thesa/textarea` |
| [Keycap Checkbox](docs/components/checkbox.md) | `@thesa/keycap-checkbox` | `@thesa/checkbox-particle-assembly` | `@thesa/checkbox` |
| [Toggle Switch](docs/components/switch.md) | `@thesa/toggle-switch` | `@thesa/switch-orbit-toggle` | `@thesa/switch` |
| [Combo Select](docs/components/select.md) | `@thesa/combo-select` | `@thesa/select-spatial-index` | `@thesa/select` |

</details>

<details open>
<summary><strong>Navigation</strong> — 3 component families (Sculpted · 3D · Standard)</summary>

| Component | Sculpted | 3D effect | Standard |
| --- | --- | --- | --- |
| [Tab Rail](docs/components/tabs.md) | `@thesa/tab-rail` | `@thesa/tabs-shifting-rail` | `@thesa/tabs` |
| [Float Menu](docs/components/dropdown-menu.md) | `@thesa/float-menu` | `@thesa/dropdown-menu-folded-space` | `@thesa/dropdown-menu` |
| [Expand Panel](docs/components/accordion.md) | `@thesa/expand-panel` | `@thesa/accordion-layered-aperture` | `@thesa/accordion` |

</details>

<details open>
<summary><strong>Overlays</strong> — 4 component families (Sculpted · 3D · Standard)</summary>

| Component | Sculpted | 3D effect | Standard |
| --- | --- | --- | --- |
| [Modal Sheet](docs/components/dialog.md) | `@thesa/modal-sheet` | `@thesa/dialog-dimensional-arrival` | `@thesa/dialog` |
| [Popover Card](docs/components/popover.md) | `@thesa/popover-card` | `@thesa/popover-orbiting-surface` | `@thesa/popover` |
| [Info Tip](docs/components/tooltip.md) | `@thesa/info-tip` | `@thesa/tooltip-signal-lens` | `@thesa/tooltip` |
| [Bottom Drawer](docs/components/drawer.md) | `@thesa/bottom-drawer` | `@thesa/drawer-spatial-slide` | `@thesa/drawer` |

</details>

<details open>
<summary><strong>Data display</strong> — 3 component families (Sculpted · 3D · Standard)</summary>

| Component | Sculpted | 3D effect | Standard |
| --- | --- | --- | --- |
| [Surface Card](docs/components/card.md) | `@thesa/surface-card` | `@thesa/card-living-artifact` | `@thesa/card` |
| [Status Pill](docs/components/badge.md) | `@thesa/status-pill` | `@thesa/badge-material-stamp` | `@thesa/badge` |
| [Avatar Stack](docs/components/avatar.md) | `@thesa/avatar-stack` | `@thesa/avatar-orbit-halo` | `@thesa/avatar` |

</details>

<details open>
<summary><strong>Feedback</strong> — 2 component families (Sculpted · 3D · Standard)</summary>

| Component | Sculpted | 3D effect | Standard |
| --- | --- | --- | --- |
| [Meter Bar](docs/components/progress.md) | `@thesa/meter-bar` | `@thesa/progress-orbiting-field` | `@thesa/progress` |
| [Pulse Skeleton](docs/components/skeleton.md) | `@thesa/pulse-skeleton` | `@thesa/skeleton-volumetric-scan` | `@thesa/skeleton` |

</details>

### Extended Sculpted Library (by Category)

<details>
<summary><strong>Buttons & Actions</strong> — 5 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Button Cluster](docs/components/button-cluster.md) | `@thesa/button-cluster` | Connected sculpted pill button group with an integer-positioned gliding hover capsule, click shimmer sweep, and spring press detent. |
| [FAB Cluster](docs/components/fab-cluster.md) | `@thesa/fab-cluster` | Expandable floating speed-dial medallion with 45-degree spring rotation and staggered action pill cascade. |
| [Press Toggle](docs/components/press-toggle.md) | `@thesa/press-toggle` | Sculpted toggle pill with spring scale pop, high-contrast text flip, luminous active outer glow, and tactile status orb morph. |
| [Split Button](docs/components/split-button.md) | `@thesa/split-button` | Dual-zone sculpted pill housing a primary action with hover shimmer and a spring-chevron dropdown menu. |
| [Toggle Strip](docs/components/toggle-strip.md) | `@thesa/toggle-strip` | Connected toggle toolbar with an integer-positioned gliding capsule in single mode and spring-popping inverted tiles with sparkles in multiple mode. |

</details>

<details>
<summary><strong>Cards & Surfaces</strong> — 1 component</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [List Tile](docs/components/list-tile.md) | `@thesa/list-tile` | Sculpted rounded item row with cursor-tracking radial glaze, diagonal hover sheen, circular leading medallion, and spring press detent. |

</details>

<details>
<summary><strong>Data Display & Visualization</strong> — 4 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Bar Meter](docs/components/bar-meter.md) | `@thesa/bar-meter` | Multi-series bar chart with starlight, prism, shimmer, and solid variants, inverse-clip GPU tracks, glowing leading comet dots, and spring stagger. |
| [Ring Gauge](docs/components/ring-gauge.md) | `@thesa/ring-gauge` | Circular radial gauge with spring arc interpolation, unclipped 4-point lens-flare starlight head, arrival spark burst, counting readout, and hover bloom. |
| [Spark Line](docs/components/spark-line.md) | `@thesa/spark-line` | Minimalist interactive SVG mini-chart with createDrawable curve animation, translucent area fade, glowing comet scrubber, and floating tooltip pill. |
| [Stat Tile](docs/components/stat-tile.md) | `@thesa/stat-tile` | Sculpted KPI metric card with cursor-tracking radial spotlight, perimeter border shimmer, smooth numeric count-up, and spring-nudged trend pill. |

</details>

<details>
<summary><strong>Feedback & Status</strong> — 5 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Callout Box](docs/components/callout-box.md) | `@thesa/callout-box` | Line-free full-surface tonal documentation callout with a popping circular medallion, hover sheen, and collapsible body. |
| [Notice Toast](docs/components/notice-toast.md) | `@thesa/notice-toast` | Stackable spring notification toast with luminous meter-bar countdown shimmer, glowing leading dot, and elastic swipe-to-dismiss. |
| [Orbit Loader](docs/components/orbit-loader.md) | `@thesa/orbit-loader` | Precision minimalist kinetic loader with orbit, dots, round-cap bars, and starlight triad animations powered by Anime.js. |
| [Status Banner](docs/components/status-banner.md) | `@thesa/status-banner` | Line-free slide-down tonal status banner with diagonal glass shimmer sweep, breathing medallion halo, 1:1 SVG stroke draw, and smooth dismiss. |
| [Zero State](docs/components/zero-state.md) | `@thesa/zero-state` | Calm recessed empty-state card with an ambient circular emblem medallion, hover sheen lift, and tactile pill actions. |

</details>

<details>
<summary><strong>Forms & Inputs</strong> — 20 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Color Swatch](docs/components/color-swatch.md) | `@thesa/color-swatch` | Tactile color palette selector with a 2D spring-gliding selection ring, createDrawable contrast checkmark, active tile pop, and live pill readout. |
| [Date Picker](docs/components/date-picker.md) | `@thesa/date-picker` | Sculpted calendar date selector with floating or inline preview card, directional month slide, pixel-crisp gliding active tile, and Today pill. |
| [Dual Slider](docs/components/dual-slider.md) | `@thesa/dual-slider` | Two-thumb range slider with GPU-clipped shimmer or prism flow between handles, glowing spring thumbs, velocity-tilted tooltip pills, and full keyboard support. |
| [Field Label](docs/components/field-label.md) | `@thesa/field-label` | Standalone accessible label primitive with subtle hover or active lift, glowing indicator dot, and sculpted monospace optional or badge pills. |
| [File Drop](docs/components/file-drop.md) | `@thesa/file-drop` | Tactile drag-and-drop and file picker well with radial pointer spotlight, floating upload medallion, luminous drag halo, and staggered file pills. |
| [Form Field](docs/components/form-field.md) | `@thesa/form-field` | Accessible form field wrapper with focus-within illumination, animated error or success feedback, and coordinated aria-describedby hints. |
| [Input Cluster](docs/components/input-cluster.md) | `@thesa/input-cluster` | Composite input well with nested tonal prefix, suffix, and shimmering action capsules, luminous focus ring, and native form support. |
| [Mention Input](docs/components/mention-input.md) | `@thesa/mention-input` | Text field with @ trigger floating suggestion popover, spring-gliding option highlight, keyboard navigation, and spring-popping shimmer mention chips. |
| [Month Grid](docs/components/month-grid.md) | `@thesa/month-grid` | Standalone inline calendar card with directional month slide, integer gliding active date tile, luminous range bridge, and Today pill. |
| [Native Picker](docs/components/native-picker.md) | `@thesa/native-picker` | Styled native select primitive with an elevating sculpted well, luminous focus ring, springing chevron medallion, and full form support. |
| [OTP Field](docs/components/otp-field.md) | `@thesa/otp-field` | Luminous key-tile OTP input with active scale-pop glow, auto-advance typing, staggered invalid wave-shake, and celebratory completion shimmer. |
| [Password Field](docs/components/password-field.md) | `@thesa/password-field` | Sculpted password input with animated eye-slash reveal toggle, luminous focus ring, error micro-shake, and 4-segment strength gauge with sparkle pop. |
| [Radio Deck](docs/components/radio-deck.md) | `@thesa/radio-deck` | Sculpted radio tray with a shared-layout sliding luminous indicator, elevated card lift on selection, and spring-popping inner dial dot. |
| [Range Slider](docs/components/range-slider.md) | `@thesa/range-slider` | Luminous range slider with flowing prism/shimmer track, spring-glow thumb ring, velocity-tilted floating value pill, and native form support. |
| [Search Box](docs/components/search-box.md) | `@thesa/search-box` | Sculpted search capsule with luminous focus ring, micro-rotating lens icon, spring clear and result-count pills, and loading shimmer sweep. |
| [Search Select](docs/components/search-select.md) | `@thesa/search-select` | Searchable combobox with a rotating chevron trigger, detached filterable popover, integer gliding highlight pill, and animated checkmark draw. |
| [Star Rating](docs/components/star-rating.md) | `@thesa/star-rating` | Precision interactive star rating radiogroup with cascading hover wave lift, spring lock-in pop, four-star sparkle burst, and rolling value pill. |
| [Stepper Input](docs/components/stepper-input.md) | `@thesa/stepper-input` | Tactile numeric stepper with slot-machine odometer digit roll, luminous key pulse rings, rubber-band bound shake, and native form reset. |
| [Tag Field](docs/components/tag-field.md) | `@thesa/tag-field` | Multi-token chip input with spring-popping sculpted pills, diagonal shimmer sheen, two-step Backspace collapse, and duplicate nudge. |
| [Time Picker](docs/components/time-picker.md) | `@thesa/time-picker` | Precision sculpted hour, minute, and period selector with vertical odometer digit rolls, tactile spring keys, and a gliding AM/PM capsule. |

</details>

<details>
<summary><strong>Layout & Sections</strong> — 5 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Direction Frame](docs/components/dir-frame.md) | `@thesa/dir-frame` | Interactive LTR/RTL direction wrapper with a spring-gliding capsule toggle, logical CSS flow propagation, and directional content flip. |
| [Scroll Well](docs/components/scroll-well.md) | `@thesa/scroll-well` | Recessed smooth scroll area with dynamic CSS edge fade masks and a floating GPU-translated draggable capsule scrollbar thumb. |
| [Section Break](docs/components/section-break.md) | `@thesa/section-break` | Sculpted horizontal or vertical separator with feathered gradient tapers, tactile micro-dot wave, or floating shimmer label pill. |
| [Split Pane](docs/components/split-pane.md) | `@thesa/split-pane` | Interactive resizable split panels with a floating sculpted pill grip handle, pointer-capture dragging, and full keyboard navigation. |
| [Spotlight Grid](docs/components/spotlight-grid.md) | `@thesa/spotlight-grid` | Interactive Bento surface grid with unified cross-tile radial spotlight, masked perimeter shimmer, and tactile hover elevation. |

</details>

<details>
<summary><strong>Media</strong> — 2 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Media Frame](docs/components/media-frame.md) | `@thesa/media-frame` | Ratio-locked sculpted media frame with cursor spotlight glaze, luminous border shimmer, diagonal glass sheen, 1.04x zoom, lift, and pearlescent loader. |
| [Slide Deck](docs/components/slide-deck.md) | `@thesa/slide-deck` | Interactive horizontal carousel with spring track physics, diagonal arrival sheen, pointer swipe gestures, and a gliding dot rail. |

</details>

<details>
<summary><strong>Micro-Interactions</strong> — 3 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Confirm Hold](docs/components/confirm-hold.md) | `@thesa/confirm-hold` | Hold-to-confirm safety button with inverse-translate shimmer progress fill, spring rollback, checkmark morph, and 4-star burst. |
| [Copy Trigger](docs/components/copy-trigger.md) | `@thesa/copy-trigger` | Sculpted clipboard button with copy-to-checkmark stroke morph, 4-point starlight particle burst, and floating Copied badge pill. |
| [Like Burst](docs/components/like-burst.md) | `@thesa/like-burst` | Tactile favorite and upvote capsule with hover bloom, heart or star squash-pop, 6-particle starlight ring burst, and odometer counter roll. |

</details>

<details>
<summary><strong>Navigation</strong> — 11 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Anchor Pills](docs/components/anchor-pills.md) | `@thesa/anchor-pills` | Scrollable category and filter pill bar with staggered entrance, gliding shimmer active pill, and multi-select createDrawable checkmark with 4-star bursts. |
| [Crumb Trail](docs/components/crumb-trail.md) | `@thesa/crumb-trail` | Sculpted capsule breadcrumbs with staggered mount fade-in, hover capsule shimmer sweep, chevron nudge, and spring ellipsis expansion. |
| [Dock Bar](docs/components/dock-bar.md) | `@thesa/dock-bar` | Floating sculpted icon dock with Gaussian proximity magnification, luminous floor glow, frosted tooltip pill, spring click hop, and gliding active rail orb. |
| [Nav Deck](docs/components/nav-deck.md) | `@thesa/nav-deck` | Horizontal navigation pill rail with a gliding trigger highlight, rotating chevrons, and a morphing floating dropdown viewport. |
| [Nav Rail](docs/components/nav-rail.md) | `@thesa/nav-rail` | Collapsible vertical application sidebar rail with a spring-gliding active pill capsule, grouped spacing, hover sheen, and staggered label reveals. |
| [Page Bar](docs/components/page-bar.md) | `@thesa/page-bar` | Recessed pagination tray with a spring-gliding luminous active box, arrival glint, and directional micro-bounce springs on Prev and Next controls. |
| [Segment Bar](docs/components/segment-bar.md) | `@thesa/segment-bar` | Tactile segmented switch with an elevated inverted sliding pill, soft top bevel glow, ResizeObserver spring glide, and click detent. |
| [Step Track](docs/components/step-track.md) | `@thesa/step-track` | Circular step medallions joined by shimmering capsule rails, mini starlight completion bursts, animated checkmarks, and an active glow halo. |
| [Step Wizard](docs/components/step-wizard.md) | `@thesa/step-wizard` | Multi-step workflow card with shimmer capsule connectors, createDrawable checkmarks, 4-star medallion bursts, directional slides, and completion starlight. |
| [TOC Spy](docs/components/toc-spy.md) | `@thesa/toc-spy` | Borderless table-of-contents wayfinding panel with a spring-gliding glowing beacon orb, soft active highlight capsule, and subtle hover nudge. |
| [Tree View](docs/components/tree-view.md) | `@thesa/tree-view` | Hierarchical node explorer with grid-template-rows branch expansion, spring-rotating chevrons, staggered child reveals, and a gliding active-row capsule. |

</details>

<details>
<summary><strong>Overlays</strong> — 8 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Command Palette](docs/components/command-palette.md) | `@thesa/command-palette` | Floating command palette with blur-dim backdrop fade, spring scale(0.96 -> 1) panel entrance, staggered filter results, and sculpted gliding capsule. |
| [Confirm Dialog](docs/components/confirm-dialog.md) | `@thesa/confirm-dialog` | Native dialog for destructive or sensitive confirmations with spring entrance, drawn status glyph, breathing halo and type-to-confirm gate. |
| [Context Sheet](docs/components/context-sheet.md) | `@thesa/context-sheet` | Right-click and Shift+F10 context menu with clamped cursor placement, origin-aware spring pop-in, gliding rounded highlight pill, and spaced action groups. |
| [Fold Box](docs/components/fold-box.md) | `@thesa/fold-box` | Standalone collapsible disclosure card that elevates when expanded with smooth grid height choreography, content slide-fade, and a rotating chevron medallion. |
| [Hover Peek](docs/components/hover-peek.md) | `@thesa/hover-peek` | Delayed hover and focus entity preview card with directional spring pop, arrival surface shimmer, recessed body well, and staggered content reveal. |
| [Lightbox Frame](docs/components/lightbox-frame.md) | `@thesa/lightbox-frame` | Cinema-grade specimen lightbox with spring aperture reveal, diagonal glass sheen, directional cross-slide, tactile nav pills, and gliding indicator bar. |
| [Menu Strip](docs/components/menu-strip.md) | `@thesa/menu-strip` | Desktop-style compact menubar with a gliding trigger pill, instant cross-menu hover switching, spring pop-out panels, and a gliding row capsule. |
| [Side Panel](docs/components/side-panel.md) | `@thesa/side-panel` | Detached floating drawer with fast ease-out slide-in, blurred backdrop fade, clean sculpted elevation, staggered sections, and rotating close pill. |

</details>

<details>
<summary><strong>Tables & Lists</strong> — 1 component</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Data List](docs/components/data-list.md) | `@thesa/data-list` | Sculpted sortable, selectable compact data table with rounded capsule rows, gliding tonal hover highlight, spring-rotated sort chevrons, and stagger reflow. |

</details>

<details>
<summary><strong>Typography & Text</strong> — 4 components</summary>

| Component | Registry | Description |
| --- | --- | --- |
| [Code Snippet](docs/components/code-snippet.md) | `@thesa/code-snippet` | Sculpted layered code block with pill header, recessed inner code well, cursor-tracked glaze, and copy-to-checkmark burst confirmation. |
| [Key Cap](docs/components/key-cap.md) | `@thesa/key-cap` | Sculpted mechanical keycap chord with 2.5px socket depression, disappearing bottom bevel, and luminous backlight rim glow. |
| [Kinetic Text](docs/components/kinetic-text.md) | `@thesa/kinetic-text`, `@thesa/split-headline` | Screen-reader-safe kinetic typography with 7 modes: blur-rise, slot-roll, stagger-words, shimmer, wave-chars, type-reveal with caret, and split-flip. |
| [Number Ticker](docs/components/number-ticker.md) | `@thesa/number-ticker` | Multi-digit vertical odometer counter that rolls changed tabular digit columns independently with damped spring physics and subtle update pulse. |

</details>

<details>
<summary><strong>Full Registry Index (131 items)</strong> — quick lookup table</summary>

| Category | Component | Primary Registry ID | Additional Variants |
| --- | --- | --- | --- |
| Core | GL Kit | `@thesa/gl-kit` | — |
| Core | GL Kit Three.js Adapter | `@thesa/gl-kit-three` | — |
| Actions | [Action Button](docs/components/button.md) | `@thesa/action-button` | `@thesa/button-energy-core`, `@thesa/button` |
| Actions | [Action Icon](docs/components/icon-button.md) | `@thesa/action-icon` | `@thesa/icon-button-glyph-mechanism`, `@thesa/icon-button` |
| Actions | [Link](docs/components/link.md) | `@thesa/link` | `@thesa/link-portal-trace` |
| Forms | [Text Field](docs/components/input.md) | `@thesa/text-field` | `@thesa/input-fluid-field`, `@thesa/input` |
| Forms | [Autosize Textarea](docs/components/textarea.md) | `@thesa/autosize-textarea` | `@thesa/textarea-expanding-canvas`, `@thesa/textarea` |
| Forms | [Keycap Checkbox](docs/components/checkbox.md) | `@thesa/keycap-checkbox` | `@thesa/checkbox-particle-assembly`, `@thesa/checkbox` |
| Forms | [Toggle Switch](docs/components/switch.md) | `@thesa/toggle-switch` | `@thesa/switch-orbit-toggle`, `@thesa/switch` |
| Forms | [Combo Select](docs/components/select.md) | `@thesa/combo-select` | `@thesa/select-spatial-index`, `@thesa/select` |
| Navigation | [Tab Rail](docs/components/tabs.md) | `@thesa/tab-rail` | `@thesa/tabs-shifting-rail`, `@thesa/tabs` |
| Navigation | [Float Menu](docs/components/dropdown-menu.md) | `@thesa/float-menu` | `@thesa/dropdown-menu-folded-space`, `@thesa/dropdown-menu` |
| Navigation | [Expand Panel](docs/components/accordion.md) | `@thesa/expand-panel` | `@thesa/accordion-layered-aperture`, `@thesa/accordion` |
| Overlays | [Modal Sheet](docs/components/dialog.md) | `@thesa/modal-sheet` | `@thesa/dialog-dimensional-arrival`, `@thesa/dialog` |
| Overlays | [Popover Card](docs/components/popover.md) | `@thesa/popover-card` | `@thesa/popover-orbiting-surface`, `@thesa/popover` |
| Overlays | [Info Tip](docs/components/tooltip.md) | `@thesa/info-tip` | `@thesa/tooltip-signal-lens`, `@thesa/tooltip` |
| Overlays | [Bottom Drawer](docs/components/drawer.md) | `@thesa/bottom-drawer` | `@thesa/drawer-spatial-slide`, `@thesa/drawer` |
| Data display | [Surface Card](docs/components/card.md) | `@thesa/surface-card` | `@thesa/card-living-artifact`, `@thesa/card` |
| Data display | [Status Pill](docs/components/badge.md) | `@thesa/status-pill` | `@thesa/badge-material-stamp`, `@thesa/badge` |
| Data display | [Avatar Stack](docs/components/avatar.md) | `@thesa/avatar-stack` | `@thesa/avatar-orbit-halo`, `@thesa/avatar` |
| Feedback | [Meter Bar](docs/components/progress.md) | `@thesa/meter-bar` | `@thesa/progress-orbiting-field`, `@thesa/progress` |
| Feedback | [Pulse Skeleton](docs/components/skeleton.md) | `@thesa/pulse-skeleton` | `@thesa/skeleton-volumetric-scan`, `@thesa/skeleton` |
| Buttons & Actions | [Button Cluster](docs/components/button-cluster.md) | `@thesa/button-cluster` | — |
| Buttons & Actions | [FAB Cluster](docs/components/fab-cluster.md) | `@thesa/fab-cluster` | — |
| Buttons & Actions | [Press Toggle](docs/components/press-toggle.md) | `@thesa/press-toggle` | — |
| Buttons & Actions | [Split Button](docs/components/split-button.md) | `@thesa/split-button` | — |
| Buttons & Actions | [Toggle Strip](docs/components/toggle-strip.md) | `@thesa/toggle-strip` | — |
| Cards & Surfaces | [List Tile](docs/components/list-tile.md) | `@thesa/list-tile` | — |
| Data Display & Visualization | [Bar Meter](docs/components/bar-meter.md) | `@thesa/bar-meter` | — |
| Data Display & Visualization | [Ring Gauge](docs/components/ring-gauge.md) | `@thesa/ring-gauge` | — |
| Data Display & Visualization | [Spark Line](docs/components/spark-line.md) | `@thesa/spark-line` | — |
| Data Display & Visualization | [Stat Tile](docs/components/stat-tile.md) | `@thesa/stat-tile` | — |
| Feedback & Status | [Callout Box](docs/components/callout-box.md) | `@thesa/callout-box` | — |
| Feedback & Status | [Notice Toast](docs/components/notice-toast.md) | `@thesa/notice-toast` | — |
| Feedback & Status | [Orbit Loader](docs/components/orbit-loader.md) | `@thesa/orbit-loader` | — |
| Feedback & Status | [Status Banner](docs/components/status-banner.md) | `@thesa/status-banner` | — |
| Feedback & Status | [Zero State](docs/components/zero-state.md) | `@thesa/zero-state` | — |
| Forms & Inputs | [Color Swatch](docs/components/color-swatch.md) | `@thesa/color-swatch` | — |
| Forms & Inputs | [Date Picker](docs/components/date-picker.md) | `@thesa/date-picker` | — |
| Forms & Inputs | [Dual Slider](docs/components/dual-slider.md) | `@thesa/dual-slider` | — |
| Forms & Inputs | [Field Label](docs/components/field-label.md) | `@thesa/field-label` | — |
| Forms & Inputs | [File Drop](docs/components/file-drop.md) | `@thesa/file-drop` | — |
| Forms & Inputs | [Form Field](docs/components/form-field.md) | `@thesa/form-field` | — |
| Forms & Inputs | [Input Cluster](docs/components/input-cluster.md) | `@thesa/input-cluster` | — |
| Forms & Inputs | [Mention Input](docs/components/mention-input.md) | `@thesa/mention-input` | — |
| Forms & Inputs | [Month Grid](docs/components/month-grid.md) | `@thesa/month-grid` | — |
| Forms & Inputs | [Native Picker](docs/components/native-picker.md) | `@thesa/native-picker` | — |
| Forms & Inputs | [OTP Field](docs/components/otp-field.md) | `@thesa/otp-field` | — |
| Forms & Inputs | [Password Field](docs/components/password-field.md) | `@thesa/password-field` | — |
| Forms & Inputs | [Radio Deck](docs/components/radio-deck.md) | `@thesa/radio-deck` | — |
| Forms & Inputs | [Range Slider](docs/components/range-slider.md) | `@thesa/range-slider` | — |
| Forms & Inputs | [Search Box](docs/components/search-box.md) | `@thesa/search-box` | — |
| Forms & Inputs | [Search Select](docs/components/search-select.md) | `@thesa/search-select` | — |
| Forms & Inputs | [Star Rating](docs/components/star-rating.md) | `@thesa/star-rating` | — |
| Forms & Inputs | [Stepper Input](docs/components/stepper-input.md) | `@thesa/stepper-input` | — |
| Forms & Inputs | [Tag Field](docs/components/tag-field.md) | `@thesa/tag-field` | — |
| Forms & Inputs | [Time Picker](docs/components/time-picker.md) | `@thesa/time-picker` | — |
| Layout & Sections | [Direction Frame](docs/components/dir-frame.md) | `@thesa/dir-frame` | — |
| Layout & Sections | [Scroll Well](docs/components/scroll-well.md) | `@thesa/scroll-well` | — |
| Layout & Sections | [Section Break](docs/components/section-break.md) | `@thesa/section-break` | — |
| Layout & Sections | [Split Pane](docs/components/split-pane.md) | `@thesa/split-pane` | — |
| Layout & Sections | [Spotlight Grid](docs/components/spotlight-grid.md) | `@thesa/spotlight-grid` | — |
| Media | [Media Frame](docs/components/media-frame.md) | `@thesa/media-frame` | — |
| Media | [Slide Deck](docs/components/slide-deck.md) | `@thesa/slide-deck` | — |
| Micro-Interactions | [Confirm Hold](docs/components/confirm-hold.md) | `@thesa/confirm-hold` | — |
| Micro-Interactions | [Copy Trigger](docs/components/copy-trigger.md) | `@thesa/copy-trigger` | — |
| Micro-Interactions | [Like Burst](docs/components/like-burst.md) | `@thesa/like-burst` | — |
| Navigation | [Anchor Pills](docs/components/anchor-pills.md) | `@thesa/anchor-pills` | — |
| Navigation | [Crumb Trail](docs/components/crumb-trail.md) | `@thesa/crumb-trail` | — |
| Navigation | [Dock Bar](docs/components/dock-bar.md) | `@thesa/dock-bar` | — |
| Navigation | [Nav Deck](docs/components/nav-deck.md) | `@thesa/nav-deck` | — |
| Navigation | [Nav Rail](docs/components/nav-rail.md) | `@thesa/nav-rail` | — |
| Navigation | [Page Bar](docs/components/page-bar.md) | `@thesa/page-bar` | — |
| Navigation | [Segment Bar](docs/components/segment-bar.md) | `@thesa/segment-bar` | — |
| Navigation | [Step Track](docs/components/step-track.md) | `@thesa/step-track` | — |
| Navigation | [Step Wizard](docs/components/step-wizard.md) | `@thesa/step-wizard` | — |
| Navigation | [TOC Spy](docs/components/toc-spy.md) | `@thesa/toc-spy` | — |
| Navigation | [Tree View](docs/components/tree-view.md) | `@thesa/tree-view` | — |
| Overlays | [Command Palette](docs/components/command-palette.md) | `@thesa/command-palette` | — |
| Overlays | [Confirm Dialog](docs/components/confirm-dialog.md) | `@thesa/confirm-dialog` | — |
| Overlays | [Context Sheet](docs/components/context-sheet.md) | `@thesa/context-sheet` | — |
| Overlays | [Fold Box](docs/components/fold-box.md) | `@thesa/fold-box` | — |
| Overlays | [Hover Peek](docs/components/hover-peek.md) | `@thesa/hover-peek` | — |
| Overlays | [Lightbox Frame](docs/components/lightbox-frame.md) | `@thesa/lightbox-frame` | — |
| Overlays | [Menu Strip](docs/components/menu-strip.md) | `@thesa/menu-strip` | — |
| Overlays | [Side Panel](docs/components/side-panel.md) | `@thesa/side-panel` | — |
| Tables & Lists | [Data List](docs/components/data-list.md) | `@thesa/data-list` | — |
| Typography & Text | [Code Snippet](docs/components/code-snippet.md) | `@thesa/code-snippet` | — |
| Typography & Text | [Key Cap](docs/components/key-cap.md) | `@thesa/key-cap` | — |
| Typography & Text | [Kinetic Text](docs/components/kinetic-text.md) | `@thesa/kinetic-text` | `@thesa/split-headline` |
| Typography & Text | [Number Ticker](docs/components/number-ticker.md) | `@thesa/number-ticker` | — |

</details>

---

## Accessibility & Motion

Every component is built around semantic HTML and progressive enhancement:

| Guarantee | Behavior |
| --- | --- |
| **Keyboard & Focus** | Full keyboard navigation, roving focus where applicable, and visible focus rings. |
| **Reduced Motion** | Respects `prefers-reduced-motion: reduce` automatically with crisp static equivalents. |
| **Decorative 3D Layer** | WebGL canvases are `aria-hidden="true"` with `pointer-events: none` and clean GPU disposal on unmount. |
| **Token-Driven Contrast** | Colors inherit from CSS custom properties for both light and dark modes. |

Read the full specification in [docs/accessibility.md](docs/accessibility.md).

---

## Documentation

- [Installation](docs/installation.md) — Registry setup, Next.js & Vite configuration, and troubleshooting.
- [Theming](docs/theming.md) — CSS variables, `.dark` mode support, and CSS `@layer components` overrides.
- [Accessibility & Motion](docs/accessibility.md) — Semantic HTML, keyboard/focus guarantees, and `prefers-reduced-motion` behavior.
- [Changelog](CHANGELOG.md) — Release history following Keep a Changelog & SemVer.

<details>
<summary><strong>Repository Layout & Local Verification</strong></summary>

| Path | Contents |
| --- | --- |
| `components/ui/` | Component and 3D effect sources, structured exactly as installed via shadcn CLI |
| `lib/thesa-gl/` | Shared WebGL2 lifecycle, shader helpers, and Three.js shared-stage renderer |
| `r/` | Static JSON registry payloads served to `npx shadcn@latest add` |
| `examples/` | Usage examples for all components, type-checked in CI |
| `docs/` | Setup guides and per-component documentation |
| `assets/` | Light & dark preview renders and animated bento showcase |
| `scripts/` | Registry integrity verification (`check-registry.mjs`) |
| `registry.json` | Root registry index |

```bash
npm install
npm run check           # runs TypeScript type-checking + registry sync check
npm run check:registry  # verifies all 131 r/*.json files match source files
```

</details>

---

## Feedback & Maintenance

THESA UI is **open-source (MIT)** and **curated & maintained exclusively by [@ThesaUI](https://github.com/ThesaUI)**.

- **Use it freely:** You are free to install, customize, and ship any component in personal or commercial projects under the [MIT License](LICENSE).
- **Bug reports & requests:** Found a bug, accessibility issue, or have a component request? Please [open a GitHub Issue](https://github.com/ThesaUI/thesa-ui/issues).
- **No external pull requests:** To preserve visual craft, motion fidelity, and design consistency across the catalog, all code changes are authored and merged exclusively by `@ThesaUI` (see [Maintenance Policy](CONTRIBUTING.md)).
- **Security:** Please report vulnerabilities privately via [SECURITY.md](SECURITY.md).

---

<div align="center">

Built on [Three.js](https://threejs.org) (MIT) and [Anime.js](https://animejs.com) (MIT) · Compatible with the [shadcn/ui](https://ui.shadcn.com) registry specification.

<br />

[Installation](docs/installation.md) · [Theming](docs/theming.md) · [Accessibility](docs/accessibility.md) · [Changelog](CHANGELOG.md) · [Security](SECURITY.md) · [MIT License](LICENSE)

<br />

<sub>© 2026 ThesaUI · Released under the MIT License</sub>

</div>
