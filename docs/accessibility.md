# Accessibility and motion

- Native elements first; ARIA only where HTML is not enough.
- Every interactive component works with keyboard and touch and shows a visible focus ring.
- `prefers-reduced-motion` removes spatial animation and WebGL, leaving a static equivalent.
- Effects are hidden from assistive technology and never receive pointer events.

Automated checks do not replace testing with your own content and assistive technology. Please report any
problem you find.
