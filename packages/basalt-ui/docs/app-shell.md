---
name: AppShell
use when: 'an app has more than one destination and wants one rail (or a top nav row), header and phone section bar from a single `defineNav`'
never when: 'the app is one screen or keeps its own frame (use Page, PageBar and Section inside your own main)'
instead: [Page, Section]
subpath: basalt-ui/shell
peers: ['@tanstack/react-router']
slots: []
---

# AppShell

The application frame: a header, a rail, the one scrollport, an aside region and, on a phone, a
section bar, all projections of one `nav` declaration. Two planes: the frame carries the top row (the
brand zone over the rail, the breadcrumb strip beside it with the global controls and the global
actions at its end) and the rail; one work surface under the strip carries the page, its `PageBar`
band as its first line, with the aside and the dock inside it. `frame="panel"` (the default)
insets and rounds that surface from `md` up; `frame="flush"` meets the window's edges, as every phone does. `html` and `body` take the frame's color
(the card on a phone, where an installed iOS app reads its status bar from them), so the app
paints neither. It owns the markup (a CSS grid in
`@layer basalt`), so there is nothing to override and nothing to fight. The crumb trail is the nav
section, the active item's nav ancestors, every path prefix a nav item or a matched route's
`staticData.title` names, the page's `PageBar` `parent` (one, or a list), then its `title` (`core/crumbs.ts`);
every ancestor is a link, joined by `/`. A selection such as
`/services?service=checkout` is `Fleet / Services / checkout` from
`<PageBar title={service.name} parent={{ label: 'Services', href: navTarget({ to: '/services', ...services.field.service.link('') }) }} />`.
A path of several steps is a list, nearest last:
`parent={[{ label: 'Products', href: products }, { label: product.name, href: productPage }]}`.
A page whose way up is not its address adds `parentOnly`: the trail is the parents and the title,
with no section, nav ancestor or path prefix before them.
The parent is a link through the provider's `link` (a `LinkHref`), so a click keeps the document; the `NavTarget` form shown clears the selection and keeps the params the
page's store `retain`s (`services` is that store). A phone draws the same trail without the
section, and the title gives way before the path does; where it still does not fit, the far
ancestors fold and then the nearest is a back chevron. The parent is the way up, never the
current page: it carries no `aria-current`, and a click hands focus to main. A page with no bar
shows its nav label, and a path no route matches shows `Not found`, in the crumb and in the document title.
Context menu: a right click or a long press on a nav item or a favorite lists Open, Open in new tab,
Copy link and (in the rail) Pin or Unpin; on the header kebab it opens the kebab's list. A child
inside the top layout's open dropdown is a plain link and keeps the browser menu.
A `badges` dot that is not about new items says what it means with `label`
(`{ settings: { dot: true, label: 'Connection lost' } }`): the item's accessible name then reads
"Settings, Connection lost", and nothing visible changes. A dot's `tone` (`'warn'` or `'bad'`)
colors it for a state, in the rail, on the phone bar and in its lists; give it a `label` too, so
color is not the only sign. A section draws its worst dot tone (`bad` over `warn`).

## Signature

```ts
AppShell<N extends DefinedNav>({ nav, brand, badges, hidden, blocks, globalControls, globalActions, settings, account, search, workspace, favorites, railDefaultWidth, storageKey, compactHeader, titleCount, documentTitle, chrome, pageBar, frame, material, roomy, denseRail, layout, railOpens, columnFooter, mobileBar, children, }: AppShellProps<N>): ReactElement
  // either railOpens + blocks + railDefaultWidth + favorites + denseRail or layout
  layout?: "rail" | "top"
  railOpens?: "beside" | "over"  [with layout="rail"]  // How the folded rail opens from `md` up
  blocks?: readonly RailBlock[]  [with layout="rail"]
  railDefaultWidth?: number  [with layout="rail"]  // The open rail's width in px until the reader drags it, and the one a double click on the handle returns to; within 200 and 360; default 240
  favorites?: FavoritesStore  [with layout="rail"]  // Where the rail's Favorites section keeps its entries
  denseRail?: boolean  [with layout="rail"]  // The rail's one-line rows (destinations, favorites, search, settings, account) at the height of a one-line rail list row: 28 px by mouse instead of 32, 44 px by touch, the phone's More rail included
  nav: N
  brand: ShellBrand
  badges?: NoInfer<Partial<Record<Extract<keyof NavIndex<N>, string>, NavBadge>>>
  hidden?: NoInfer<readonly Extract<keyof NavIndex<N>, string>[]>  // This is not access control (guard the route): the ids here are left out of every projection (rail, top layout, section column, phone bar and More tray, command palette) while the reader's role lacks them
  columnFooter?: NoInfer<Partial<Record<NavColumnId<N>, ColumnFooter>>>  // The foot of each section column, keyed by the id of the item that opens it
  globalControls?: { readonly kind: "controls-slot"; readonly count: number; readonly compact?: boolean; render(route?: { pathname: string; }): ReactNode; }  // `globalControls(specs)` from `basalt-ui/controls` keeps its `Filters (n)` sheet below md; `filters(specs)` also fits but is hidden below md
  globalActions?: readonly GlobalAction[]
  settings?: SettingsConfig
  account?: Account
  search?: { onOpen: () => void; }
  mobileBar?: MobileBar  // The phone's section bar: without More, with an act in the middle
  workspace?: WorkspaceSwitcher  // A workspace switcher in the brand zone; on a phone the rail behind More draws it at its head
  storageKey?: string  // The key the rail's collapse is stored under; the width the reader dragged it to lives beside it under `<storageKey>-width`
  chrome?: ShellChrome
  pageBar?: "band" | "titlebar"  // Where a page's `PageBar` row is drawn
  frame?: ShellFrame  // Default `panel`
  material?: ShellMaterial  // Default `solid`
  roomy?: boolean  // More room on every page: 32 px between sections and in the split of `CardGrid` and `SectionGrid`, and 24 px at the page's edge from 840 px up (16 px on a phone)
  compactHeader?: "show" | "hidden"
  titleCount?: number  // A live count the shell writes ahead of the document title: `(3) Needs you · Factory`
  documentTitle?: false | ((parts: { page: string | undefined; brand: string; count: number | undefined; }) => string)  // What the shell writes to `document.title`, by default `page · brand` with `titleCount` ahead
  children?: ReactNode
```

`FavoritesStore` import from `basalt-ui/page`: `import type { FavoritesStore } from 'basalt-ui/page'`.

`NavBadge`, `NavColumnId` import from `basalt-ui/router`: `import type { NavBadge, NavColumnId } from 'basalt-ui/router'`.

`Account`, `AppShellProps`, `ColumnFooter`, `GlobalAction`, `MobileBar`, `RailBlock`, `SettingsConfig`, `ShellBrand`, `ShellChrome`, `ShellFrame`, `ShellMaterial`, `WorkspaceSwitcher` import from `basalt-ui/shell`: `import type { Account, AppShellProps, ColumnFooter, GlobalAction, MobileBar, RailBlock, SettingsConfig, ShellBrand, ShellChrome, ShellFrame, ShellMaterial, WorkspaceSwitcher } from 'basalt-ui/shell'`.

## Example

```tsx
<AppShell nav={NAV} brand={{ name: 'Argo', logo: Mark }} storageKey="argo-sidebar" badges={{ jobs: { dot: true } }}>
  <Outlet />
</AppShell>
```
