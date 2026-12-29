---
name: PageBar
use when: 'a screen needs a title, tabs, search, filters, a layout toggle, a refresh button or page-level actions in one band'
never when: 'the screen has none of those (leave the bar out) or the title belongs to a card (use the card title)'
instead: [Section, Toolbar]
subpath: basalt-ui/page
peers: []
slots: [page-actions, page-bar, page-bar-controls, page-bar-end, page-bar-layout, page-bar-row, page-bar-search, page-bar-search-line, page-bar-tabs, page-bar-tabs-row, page-breadcrumb-parent, page-records, page-records-close]
---

# PageBar

The page's band: the title and breadcrumb, then the view row of a list page. On its start the
page tabs, each a named view with an optional count and tone dot; on its end, in this order, the
search, the controls (the filters), the connection indicator, the refresh button, the layout
toggle, the view-settings button and the actions, the one primary last. One per `Page`; a second
renders nothing and raises a dev warning, so nested layouts that each render a bar fail loudly
instead of stacking two bands. Below the `regular` container tier the layout toggle is one button,
the current layout's icon named by the toggle's `label`, whose menu holds the same choice; it ends
the search line under the band, or sits in the band when there is no `search`.

## Signature

```ts
PageBar<K extends string = string, L extends string = string>({ title, identity, parent, parentOnly, controls, tabs, search, connection, refresh, layout, settings, favorite, records, actions, underHead, }: PageBarProps<K, L>): ReactElement | null
  title?: string  // Breadcrumb leaf and `h1` in a shell; the visible `h1` without one
  identity?: PageIdentity  // A record page's identity: the band draws the title as a heading with its face, subtitle and tags (the title is then the visible `h1` in a shell too, and the breadcrumb leaf is kept)
  parent?: { label: string; href: LinkHref; } | readonly { label: string; href: LinkHref; }[]  // The way up, drawn before the title: one parent, or a list with the nearest last
  parentOnly?: boolean  // `parent` is the whole way up: a shell draws no section, nav ancestor or path prefix before it
  controls?: { readonly kind: "controls-slot"; readonly count: number; readonly compact?: boolean; render(route?: { pathname: string; }): ReactNode; }
  tabs?: PageLinkTabs | PageTabs<K>  // A view switch (`PageTabs`), or one link per route (`PageLinkTabs`)
  underHead?: boolean  // Gives the band its place under a page head where no `PageSummary size="page"` stands before it: the app draws its own head there, or nothing while a read loads or after it failed
  search?: PageSearch  // Before `controls`; below `@wide` it takes a line of its own
  layout?: PageLayout<L>  // After `refresh`, before `settings`; `undefined` draws none (`useTableViews().layout` with one layout)
  settings?: PageSettings  // After `layout`, before `actions`
  connection?: ConnectionView  // `useConnection()`: draws `ConnectionIndicator` in the end slot, before `refresh`
  refresh?: { scope: "page" | "global"; } & { syncing: boolean; lastCompletedAt?: number; onSync(): void; error?: string; dataAt?: number; dataStale?: boolean; }
  favorite?: FavoriteInput  // The record this page is: a star that adds it to the shell rail's Favorites
  records?: PageRecords  // The list a routed record page was opened from: previous, next and close beside the page's actions, the same steps a `Peek` draws, and `k` and `j` step through it (the shell's `record.previous` and `record.next` commands, listed in the palette and the shortcut list)
  actions?: readonly [PageAction?, PageAction?, PageAction?, PageAction?, PageAction?]  // At most 5, at most one `primary`, none required
```

`ConnectionView` import from `basalt-ui/data`: `import type { ConnectionView } from 'basalt-ui/data'`.

`FavoriteInput`, `PageAction`, `PageBarProps`, `PageIdentity`, `PageLayout`, `PageLinkTabs`, `PageRecords`, `PageSearch`, `PageSettings`, `PageTabs` import from `basalt-ui/page`: `import type { FavoriteInput, PageAction, PageBarProps, PageIdentity, PageLayout, PageLinkTabs, PageRecords, PageSearch, PageSettings, PageTabs } from 'basalt-ui/page'`.

`LinkHref` import from `basalt-ui`: `import type { LinkHref } from 'basalt-ui'`.

## Example

```tsx
<PageBar
  tabs={{ state: store.field.status, label: 'Invoices', badges: { all: { count: 236 }, overdue: { count: 17, attention: true } } }}
  search={{ state: store.field.q, label: 'Search invoices' }}
  controls={filters([customerSpec, methodSpec, issuedSpec], { match: { shown, total } })}
  layout={{ state: store.field.layout, label: 'Layout', options: [{ value: 'table', label: 'Table', icon: Rows3 }, { value: 'cards', label: 'Cards', icon: LayoutGrid }] }}
  settings={{ label: 'View settings', onClick: openView }}
  actions={[{ id: 'new', label: 'New invoice', icon: Plus, primary: true, onClick: create }]}
/>
```

## Example

```tsx
<PageBar
  title={run.name}
  parent={{ label: 'Runs', href: navTarget(linkOptions({ to: '/runs' })) }}
  controls={filters([rangeSpec, envSpec])}
  refresh={{ scope: 'page', ...freshness.button }}
/>
```

## Example

```tsx
// A page whose way up is not its address: `/chats/$id` under a product reads Products / argo / title.
<PageBar title={chat.title} parent={[{ label: 'Products', href: products }, { label: 'argo', href: product }]} parentOnly />
```

## Example

```tsx
// Link tabs, one per route, under a page head; `hint` shows on hover and keyboard focus.
// A `PageSummary size="page"` before the bar, in a wrapper or not, gives the band its under-head look.
// Where the app draws its own head there, or nothing while a read loads or fails, set `underHead`.
<PageBar
  underHead={read.isPending}
  tabs={{ label: 'Rooms', links: [{ label: 'Inbox', href: '/inbox', hint: 'What has arrived and nobody has read.' }] }}
/>
```

## Example

```tsx
// A record page: the band carries the record's face, type line and tag, so the body never repeats its name.
<PageBar
  title={supplier.name}
  identity={{ avatar: { shape: 'object', icon: Factory }, subtitle: 'Hamburg, DE', tags: <Badge tone="good">Preferred</Badge> }}
  parent={{ label: 'Suppliers', href: navTarget(linkOptions({ to: '/suppliers' })) }}
  tabs={{ state: store.field.tab, label: 'Supplier' }}
/>
```

## Example

```tsx
// Date navigation: grouped actions that stay in the phone bar and a text action that does not.
<PageBar
  actions={[
    { id: 'prev', label: 'Previous week', group: 'date', mobile: 'bar', onClick: prev },
    { id: 'next', label: 'Next week', group: 'date', mobile: 'bar', onClick: next },
    { kind: 'text', id: 'range', text: 'Nov 3 to 9', mobile: 'hidden' },
  ]}
/>
```
