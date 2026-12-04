# Theming

Components read CSS variables such as `--background`, `--foreground`, `--border`, motion durations,
easing and spacing. The shadcn CLI adds the ones a component needs to your global stylesheet; change their
values there to restyle everything.

Dark mode follows the `.dark` class, as in shadcn projects.

Component styles live in the CSS `components` layer, so Tailwind utilities passed through `className`
override them. Each component page lists its own variables and data attributes.
