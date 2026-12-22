---
name: SiteHeader
use when: 'a content site (articles, docs, a landing page) needs its top navigation, with or without menus'
never when: 'the page lives inside `AppShell` (the shell owns the header)'
instead: [AppShell]
subpath: basalt-ui/static
peers: [react]
slots: [site-announcement, site-header, site-menu, site-menu-panel, site-primary, site-skip]
---

# SiteHeader

The site's top bar: brand, primary items and trailing actions. An item is a link or a menu: a menu
opens a panel of link rows and tiles (picture, title, one line) under it, on hover and focus (with a
short delay), click and Enter; Escape, a click outside, leaving, or a link followed inside it closes it, and the arrow keys move
between the items. A menu's `featured` entry is a panel beside its rows. The panels are native popovers
placed by CSS anchor positioning, so a static page needs no component script; the head script only
fills in hover, the arrow keys and the close on a followed link. The bar is its own container: from `inlineFrom` the items sit
inline, below it one button opens them in a full-height sheet where each menu is a disclosure. The
`primary` action stays in the bar at every width and closes the sheet; `announcement` is a strip above
the bar that scrolls away. Every string is a prop.

## Signature

```ts
SiteHeader({ brand, links, navLabel, menuLabel, actions, primary, announcement, inlineFrom, skipLabel, mainId, menuId, className, }: SiteHeaderProps): ReactElement
  brand?: ReactNode  // The brand mark, usually a link home with a logo and a name (in Astro, a `slot="brand"` child)
  links: readonly SiteNavItem[]  // The primary items in order: a link, or a menu (`{ label, menu }`) that opens a panel of link rows and tiles under it
  navLabel: string  // The navigation landmark's accessible name ("Main")
  menuLabel: string  // The menu button's accessible name on a narrow header ("Menu")
  actions?: ReactNode  // Trailing controls: a theme switch, a repository link
  primary?: SiteLink  // The page's one action, drawn as the filled button: in the bar at every width and again at the end of the phone menu, where it stays in place while the items scroll
  announcement?: ReactNode  // A short notice in a strip above the bar (in Astro, a `slot="announcement"` child)
  inlineFrom?: "50rem" | "64rem"  // The header's own width from which the items and the actions sit inline; below it they are in the menu sheet
  skipLabel: string  // The skip link's words ("Skip to content"): the header's first focusable element, shown while focused
  mainId?: string  // The id the skip link targets: give it to the page's `<main>`
  menuId?: string  // The id prefix of the sheet and the panels; unique per page
  className?: string
```

`SiteHeaderProps`, `SiteLink`, `SiteNavItem` import from `basalt-ui/static`: `import type { SiteHeaderProps, SiteLink, SiteNavItem } from 'basalt-ui/static'`.

## Example

```tsx
<SiteHeader
  brand={<a href="/">Basalt</a>}
  links={[
    { href: '/docs', label: 'Docs', current: true },
    {
      label: 'Product',
      menu: [
        {
          entries: [
            { href: '/charts', label: 'Charts', description: 'Marks that read at a glance', image: { src: '/charts.svg' } },
            { href: '/tables', label: 'Tables', description: 'Dense, sortable, keyboard first' },
          ],
        },
      ],
    },
  ]}
  navLabel="Main"
  menuLabel="Menu"
  skipLabel="Skip to content"
  actions={<ThemeSwitch label="Color scheme" labels={schemeLabels} />}
  primary={{ href: '/start', label: 'Get started' }}
  announcement={<a href="/changelog">Version 3 is out</a>}
/>
```
