---
name: AccentSwitch
use when: 'a content page lets the reader pick among the accents the site ships'
never when: 'the app already runs `BasaltProvider` (use `AppearanceSwitcher`), or the choice is density or frame'
instead: [AppearanceSwitcher]
subpath: basalt-ui/static
peers: [react]
slots: [accent-switch]
---

# AccentSwitch

The reader's accent as toggle buttons in one group, for a page that ships more than one accent
(`tokens:css --accents violet,teal`). Static markup; `siteScript()` makes it work (it sets
`data-accent` on `<html>` and stores the choice in `basalt:appearance`, as `setAppearance` does,
and keeps `aria-pressed` in step). The head's `themeScript()` puts a stored accent back before paint.
Without the script the page keeps the accent it has.

## Signature

```ts
AccentSwitch({ label, options, persist, className, }: AccentSwitchProps): ReactElement
  label: string  // The group's accessible name ("Accent")
  options: readonly AccentOption[]  // The choices in order; the one whose `accent` is `null` stands for the default
  persist?: boolean  // `false` applies a choice to this page only, as `setScheme`'s `{ persist: false }` does
  className?: string
```

`AccentOption`, `AccentSwitchProps` import from `basalt-ui/static`: `import type { AccentOption, AccentSwitchProps } from 'basalt-ui/static'`.

## Example

```tsx
<AccentSwitch
  label="Accent"
  options={[
    { accent: null, label: 'Default' },
    { accent: 'violet', label: 'Violet' },
  ]}
/>
```
