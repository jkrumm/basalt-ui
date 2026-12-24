---
name: siteScript
use when: 'a content site outside Astro (TanStack Start, Vite) needs the theme switch, the copy button and the tabs without the astro integration'
never when: 'the site is Astro: `basaltAstro()` inlines both head scripts itself'
instead: [basaltAstro]
subpath: basalt-ui/static
peers: [react]
slots: []
---

# siteScript

The inline script the static parts share: `ThemeSwitch` applies and stores the scheme, `AccentSwitch` the accent, `SiteCodeBlock`
copies its block, `SiteTabs` shows a panel, `SiteHeader`'s menus get the arrow keys, a followed link closes its menu, an eager `SitePicture` loads the file it shows, and the light of a `SiteBento` (its default, `light="follow"`) follows the pointer, a `SiteDayBarsGroup` reads one day across its charts, a `SiteDiagram` changes scene with the scroll, and `SiteMotionToggle` stops the page's motion, and a `SiteIndex` opens its previews. `basaltAstro()`
inlines it, after `themeScript()` with the same scheme options, into each built page that renders one of
those parts, with only the duties that page renders (`parts`, all of them by default); a page with none ships
`themeScript()` alone. The dev server and a site with an adapter inline all of them on every page.
A unit test holds it and `themeScript()` to about 4.4 kB gzip together.
A TanStack Start or Vite content site inlines `themeScript()` then `siteScript()` in its head with the same scheme options.

## Signature

```ts
siteScript(options?: SiteScriptOptions, parts?: readonly SiteScriptPart[]): string
  key?: string
  attribute?: string
  cookie?: string
```

`SiteScriptOptions` import from `basalt-ui/static`: `import type { SiteScriptOptions } from 'basalt-ui/static'`.
