# Notice Toast

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="../../assets/notice-toast-dark.png">
  <img alt="Notice Toast" src="../../assets/notice-toast-light.png" width="480">
</picture>

Set up the registry first ([installation](../installation.md)).

## Notice Toast

Stackable spring notification toast with luminous meter-bar countdown shimmer, glowing leading dot, and elastic swipe-to-dismiss.

### Install

```bash
npx shadcn@latest add @thesa/notice-toast
```

### Dependencies

- npm: `cn@0.2.6`, `animejs@5.0.0`
- registry: none
- peer: React 19

### Usage

```tsx
import { useState } from "react";
import { NoticeToast, type NoticeToastItem } from "@/components/ui/notice-toast/component";

export function Example() {
  const [toasts, setToasts] = useState<NoticeToastItem[]>([
    { id: "1", title: "Snapshot saved", description: "Revision #418 persisted.", variant: "success" }
  ]);
  return (
    <NoticeToast
      position="inline"
      items={toasts}
      onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
    />
  );
}
```

### Props

| Prop | Type | Default | Description |
| --- | --- | --- | --- |
| `items` | `Array<{ id: string; title: string; description?: string; variant?: "neutral" \| "success" \| "warning" \| "destructive"; duration?: number; actionLabel?: string; onAction?: () => void }>` | — | Ordered list of active toast items rendered in the stack. |
| `onDismiss` | `(id: string) => void` | — | Callback invoked when a toast finishes dismissing via swipe, countdown, close pill, or Escape. |
| `position` | `"bottom-right" \| "top-right" \| "inline"?` | `"bottom-right"` | Viewport anchor or embedded inline flow mode; sets data-position. |
| `effect` | `ReactNode?` | — | Optional decorative layer rendered behind the host with pointer-events disabled. |

### Customization

| CSS variable | Default | Description |
| --- | --- | --- |
| `--notice-toast-bg` | `var(--card)` | Elevated toast card surface fill. |
| `--notice-toast-shadow` | `var(--shadow-lg)` | Sculpted outer card elevation shadow. |
| `--notice-toast-width` | `368px` | Maximum width of the toast stack. |
| `--notice-toast-radius` | `var(--radius-5)` | Corner radius of each floating toast card. |

| Data attribute | Values | Description |
| --- | --- | --- |
| `data-position` | bottom-right \| top-right \| inline | Active placement mode on the container. |
| `data-state` | active \| empty (host) / open \| paused \| dragging \| exiting (card) | Lifecycle state of stack and individual notices. |
| `data-dragging` | true \| false | True while the pointer is actively dragging a toast card horizontally. |
| `data-variant` | neutral \| success \| warning \| destructive | Semantic severity on each toast card. |

- Drag any toast horizontally past 80px to flick-dismiss, or release early for an elastic spring return.
- Set duration to 0 on an item to keep it persistent until manually dismissed.
- Use position="inline" when embedding notification previews inside cards or documentation panels.

### Motion

- **toast item mounts in stack** — spring(410, 27); spring. Reduced motion: instant full opacity without slide offset.
- **auto-dismiss countdown bar** — item.duration (default 5000ms) + 1750ms shimmer loop; linear clip + inOut(2) shimmer. Reduced motion: static full capsule bar without shimmer sweep while preserving timer pause.
- **horizontal pointer swipe on toast card** — direct 1:1 tracking + spring(480, 24) snap-back or 185ms flick-out; elastic resistance + spring / out(3). Reduced motion: instant snap-back or immediate dismissal past 80px threshold.

### Fallback

Displays sculpted toasts immediately with static countdown pills and instant dismissal without translation under reduced motion.
