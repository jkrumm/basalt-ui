---
name: AppearanceSwitcher
use when: 'a settings page or a header popover lets the reader pick theme, accent, density or layout'
never when: 'the app offers only light and dark (a three-way switch is enough), or on a content site (`ThemeSwitch`)'
instead: [ThemeSwitch]
subpath: basalt-ui/controls
peers: []
slots: [appearance-switcher]
---

# AppearanceSwitcher

The reader's appearance in one part: `scheme`, `accent`, `density` and `frame`, each applied to
`<html>` the moment it is picked and kept across reloads (`setScheme`, `setAppearance`), with a
reset that returns every row to the app's default. Each row is a `FormField`: scheme, density and
frame are segmented controls (density and frame with the picked option's help line), the accent
a swatch row. Placed
directly in a `FormSection` its rows are the section's rows (label at the start, control at the
end); elsewhere each label stands over its control, 18 rem wide where its parent sizes to its
content (a menu submenu), never wider than its parent.

## Signature

```ts
AppearanceSwitcher({ accents, rows, defaultFrame, className, }: AppearanceSwitcherProps): ReactElement
  accents?: readonly ("blue" | "violet" | "rose" | "orange" | "green" | "teal")[]  // The accents this app ships (`basalt-ui tokens:css --accents`), its base accent first: picking the first clears `data-accent`
  rows?: readonly AppearanceRow[]  // The rows to show, in this order: `scheme`, `accent`, `density`, `frame`
  defaultFrame?: "panel" | "flush"  // The `frame` the app's `AppShell` takes, shown while the reader chose none
  className?: string  // Layout only (`w-full`, `max-w-md`)
```

`AppearanceSwitcherProps` import from `basalt-ui/controls`: `import type { AppearanceSwitcherProps } from 'basalt-ui/controls'`.

## Example

```tsx
<FormSection title="Display"><AppearanceSwitcher accents={['blue', 'violet', 'teal']} /></FormSection>
```
