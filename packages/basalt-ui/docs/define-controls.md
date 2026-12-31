---
name: defineControls
use when: 'a page or the whole app has filters, tabs, a range or pagination that belong in the URL or on the device'
never when: 'the state is the draft of a form (use a form) or owned by another store (use externalField)'
instead: [externalField, useAppForm]
subpath: basalt-ui/router
peers: ['@tanstack/react-router']
slots: []
---

# defineControls

Defines one store of typed fields: `scope: 'global'` on the root route, `'page'` on a page or a
layout route. Fields come from `field`: `enum(values, fallback, { aliases })`, `multi(values,
fallback)` (empty is "all" unless the fallback is the full list), `openMulti()` (any strings, from
data), `string(fallback, { max })`, `number({ fallback, min, max, int, step })`, `boolean(fallback)`,
`range({ presets, fallback, custom, params, window })` with `toWindow(value)`, `composite(codec)`;
options labels via `.labels()`. Lanes are declared once: `{ history: 'push', remember }` on a URL field,
`{ url: false, persist }` for a device (`basalt:<id>`) or memory field, the only ones with a thunk.
Mount `validateSearch` (or `extend(schema)` for foreign params; never a hand wrapper, which loses
the brand) with `search: { middlewares }`. A handle's `useValue()` gives `[value, set]`, `clear()`
unsets (explicit `undefined`; a push field unsets as a push, `clear({ replace: true })` or a reset replaces), `link(v)` spreads into a typed `Link`; `batchWrites(run)` writes several fields in one navigation; `resets` unsets sibling
params in the same navigate. Defaults stay out of the URL while the validated search is
complete. A global's params are exclusive (a second store naming one throws at definition), a
page store refuses a write from a route that does not run it, and a global mounted below the
root throws in development. `retain: [keys]` on a page store keeps those params across the
subtree of the layout route that mounts it; `widgets: { card: { field: handle } }` binds a card to a
URL handle (a global or page field): it inherits the value and writes only its own
`w.<card>.<field>` key (`store.widget`, `store.useOverrides()`; see `docs/widgets.md`).
A route mounts one page store: `extend()` takes foreign params, and `a.extend(b.validateSearch)` keeps only
the brand of `a`, so a write of `b` throws. A second page store on a leaf mounts on a pathless layout
route above it (its `validateSearch` and `middlewares` there, the first store's on the leaf); both stores
then read and write on the leaf. Give them different param names.
The store reads whole: `useValues()` gives every URL field's value in one call, as its `useValue()` returns it
(a range as its `RangeValue`, so `toWindow(values.opened)` compiles), instead of one `useValue()` per field; `useActiveCount()` counts the fields that differ from their fallback (the `n` of
`Filters (n)`); `useReset()` returns the callback that unsets every field, the view tab and the open
record with the filters; `useReset({ only: [list.field.q, list.field.status] })` unsets just those
in one navigate and keeps the rest: the Clear filters of a table's or chart card's `empty.filtered`
(`FilterSet`'s Reset all is the same call); `only` also takes the `filters([...])` the page draws, so the fields are named once. A push enum set back to its fallback (`ViewTabs` on its
default) leaves the URL and still pushes; `InnerNav` keeps the fallback pane via `choose(v)`. A `range` with `window:
{ '7d': (now) => ({ from, to }) }` makes `toWindow(value)` return `{ from, to }` ISO days for that
preset, resolved at call time (a preset without a resolver gives `{ window: preset }`; with every preset resolved the type has no `{ window }` member), so the
result goes straight into a query key.
With `{ remember: true }`, a URL field such as an environment switch resolves as: the link
wins, else what was picked last on this device, else the default. Without the param, loaders
and the address bar show the pick, with no URL rewrite in app code. Only `useValue()`'s setter
and `choose()` count as a pick, never opening a shared link or following a `link()`. The field
stays out of the URL at its default while nothing is stored, and in it once a pick is stored. The
pick is stored in `basalt:<id>`; `clear()` or
`useReset()` forgets it. Use this on client-rendered routes, since a server renders the
fallback.

## Signature

```ts
defineControls<const Id extends string, const Scp extends Scope, const F extends Record<string, AnyFieldSpec>, const W extends WidgetsInput = {}>(config: DefineControlsConfig<Id, Scp, F, W>): Controls<Id, Scp, F, W>
  id: Id  // App-unique; the device lane stores under `basalt:<id>`
  scope: Scp  // `global` mounts on the root route only; `page` on a page or a layout route
  fields: F  // The fields; each key is the field's URL param (a range's preset param)
  resets?: readonly string[]  // Params unset in the same navigate as any URL write of this store: `['page']` on a list, so a narrowed filter lands on the first page and Back restores both together
  retain?: readonly string[]  // Page stores only: URL params kept across navigations inside the subtree of the layout route that mounts the store, and dropped on leaving it
  widgets?: W  // Page stores only: cards bound to a URL handle, or owning a URL `field.*` spec
```

`Controls` import from `basalt-ui/router`: `import type { Controls } from 'basalt-ui/router'`.

## Example

```tsx
export const globals = defineControls({
  id: 'globals',
  scope: 'global',
  fields: { range: field.enum(['1h', '24h', '7d'], '24h', { aliases: { day: '24h' } }) },
})
export const list = defineControls({
  id: 'list',
  scope: 'page',
  resets: ['page'],
  fields: { q: field.string(''), status: field.multi(['open', 'closed'], []) },
})

createRootRoute({ validateSearch: globals.validateSearch, search: { middlewares: globals.middlewares } })
createFileRoute('/list')({
  validateSearch: list.extend(z.object({ item: z.string().optional() })),
  search: { middlewares: list.middlewares },
})

// a second page store on the same page: a pathless layout route above the leaf mounts it
export const view = defineControls({ id: 'view', scope: 'page', fields: { dense: field.boolean(false) } })
createFileRoute('/_view')({ validateSearch: view.validateSearch, search: { middlewares: view.middlewares } })
// and the leaf above moves to createFileRoute('/_view/list'), its URL still `/list`

const [q, setQ] = useControl(list.field.q)
<Link to="/list" {...list.field.status.link(['open'])} />
// beside `empty: { filtered: { reset } }`: clear the filters, keep the view and the open record
const reset = list.useReset({ only: [list.field.q, list.field.status] }) // or `{ only: slot }`, the page's filters([...])
```
