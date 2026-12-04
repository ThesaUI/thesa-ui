# Contributing

Thank you for helping improve THESA UI.

## Before you start

- Search existing issues first. For a new component or a large change, open an issue to agree on the idea.
- By contributing you agree that your work is released under the [MIT License](LICENSE).
- Only submit code and assets you wrote or are licensed to share.

## Workflow

1. Fork the repository and create a branch from `main`.
2. Make a focused change. Edit sources in `components/ui/` or `lib/thesa-gl/`.
3. Update the matching `r/<name>.json` content and the component page in `docs/components/`.
4. Run `npm install` and `npm run check`.
5. Open a pull request that explains what changed and why. Add screenshots or a recording for visual changes.

## Quality bar

- Semantic HTML, full keyboard and touch support, visible focus.
- `prefers-reduced-motion` respected, with a static equivalent.
- Effects stay decorative: no pointer events, a fallback without WebGL, resources disposed on unmount.
- Animate `transform` and `opacity`; render on demand; stop when off screen.
- Colours and timing come from CSS variables.

## Commit messages

Use [Conventional Commits](https://www.conventionalcommits.org), for example `fix(select): keep focus on the trigger`.
