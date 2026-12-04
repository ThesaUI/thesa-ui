# Installation

## Requirements

- React 19 and TypeScript.
- The `@/*` import alias, and a `components.json` created by `npx shadcn@latest init`.

## Register the namespace

```json
{
  "registries": {
    "@thesa": "https://raw.githubusercontent.com/ThesaUI/thesa-ui/main/r/{name}.json"
  }
}
```

Then run `npx shadcn@latest add @thesa/<name>`. The CLI copies the files, installs npm and registry
dependencies and adds the CSS variables the component reads.

## Standard component and 3D effect

Effects are separate items. Install both, then pass the effect to the `effect` prop. Effects pull in
`@thesa/gl-kit` and `@thesa/gl-kit-three` (and `three`) automatically; standard components do not.

Most effects draw outside the component's shape, so leave some free space around it. Each component page
lists the details.

## Next.js

Components are marked `"use client"` and can be imported from server components. They do not touch
browser APIs during server rendering.

## Vite

Define the `@` alias in `vite.config.ts` and `tsconfig.json`. No other setup is needed.

## Troubleshooting

| Symptom | Check |
| --- | --- |
| `Unknown registry "@thesa"` | The `registries` entry in `components.json` |
| `Cannot find module '@/lib/thesa-gl'` | The `@/*` alias, and that `lib/thesa-gl/` was installed |
| No 3D effect, only a static outline | Reduced motion is on, or WebGL is unavailable |
