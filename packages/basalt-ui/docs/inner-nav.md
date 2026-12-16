---
name: InnerNav
use when: 'a page has named sections or panes the URL should remember (settings, the sections of a record)'
never when: 'the state is a `replace` field (it is a type error) or the choices are views of one dataset (use `ViewTabs`) or an inspector for a row (use `PageAside`)'
instead: [Tabs, ViewTabs]
subpath: basalt-ui/page
peers: []
slots: [inner-nav, inner-nav-filter, inner-nav-group, inner-nav-item]
---

# InnerNav

A page's inner sidebar: groups of section links on a `push` field, so each section is a history
entry and Back walks them. Every item is a real `<a href>` built from the handle's `useHref()` (a
`defineControls` push field builds it through the router), with `aria-current` on the active one, so
middle-click, copy-link and the status bar all work; a plain click writes the field. One DOM
at every width: a standalone nav is a vertical list from the `wide` container tier and a
horizontally scrolling link strip below it (never a `Select`, which would lose the hrefs); inside
a `SplitPage` list pane it stays a list. An item may carry a count or dot `badge` (a dot's
`label` is read to a screen reader, never drawn) and a `menu`
of two or more actions (a single action is a plain button elsewhere). A section change resets
the page's scroll; a write to a `filter` control does not. Given a `phase` that is loading, the
groups keep their labels and each item draws a placeholder row with no link, so the column holds
its width and height until the data lands.
Context menu: a right click or a long press on an item lists its `menu`, then Open, Open in new tab
and Copy link.

## Signature

```ts
InnerNav<K extends string = string>(props: InnerNavProps<K>): ReactElement
  // either state or neither
  label: string
  filter?: { readonly kind: "controls-slot"; readonly count: number; readonly compact?: boolean; render(route?: { pathname: string; }): ReactNode; }
  phase?: Phase | QueryStateLike  // The query the nav's items wait on: while it loads, every item draws a placeholder row with no link
  state?: PushField<K>
  groups: readonly InnerNavRouteGroup[] | readonly InnerNavGroup[]
```

`Phase`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, QueryStateLike } from 'basalt-ui/cards'`.

`InnerNavGroup`, `InnerNavProps`, `InnerNavRouteGroup` import from `basalt-ui/page`: `import type { InnerNavGroup, InnerNavProps, InnerNavRouteGroup } from 'basalt-ui/page'`.

`PushField` import from `basalt-ui/router`: `import type { PushField } from 'basalt-ui/router'`.

## Example

```tsx
// A route-backed inner sidebar: each section is a child route of `/settings`.
<InnerNav label="Settings" groups={[{ id: 'account', label: 'Account', items: [
  { id: 'profile', label: 'Profile', href: navTarget(linkOptions({ to: '/settings/profile' })) },
] }]} />
// A push field holds the section:
<InnerNav
  label="Settings"
  state={store.field.section}
  filter={filterSlot([qSpec])}
  groups={[{ id: 'account', label: 'Account', items: [
    { id: 'general', label: 'General', icon: Cog },
    { id: 'billing', label: 'Billing', badge: { dot: true }, menu: [exportItem, resetItem] },
  ] }]}
/>
```
