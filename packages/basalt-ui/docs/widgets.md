# widgets

A widget is a card's own state on a page store. It binds to a URL handle (a global or a page field), inherits its value, and writes only its own `w.<widget>.<field>` URL key, so a card can override a global without ever changing it.

```ts
import { defineControls, field } from 'basalt-ui/router'

const globals = defineControls({
  id: 'globals',
  scope: 'global',
  fields: { range: field.enum(['1h', '24h', '7d', '30d'], '24h') },
})

const overview = defineControls({
  id: 'overview',
  scope: 'page',
  fields: { tab: field.enum(['all', 'errors'], 'all') },
  widgets: {
    latency: { range: globals.field.range },
    errors: { range: globals.field.range },
  },
})

const [range, setRange] = useControl(overview.widget.latency.range)
const { source, inherited } = overview.widget.latency.range.useSource()
const { keys, widgets, clearAll } = overview.useOverrides()
```

## A card that owns its choice

A widget field may be a URL `field.*` spec instead of a handle: the card's own choice, with its own fallback and nothing inherited. It declares on the page's one store, so no page field and no second store stand in for it. The key stays `w.<widget>.<field>`.

```ts
const flow = defineControls({
  id: 'flow',
  scope: 'page',
  fields: { project: field.string('') },
  widgets: {
    trend: {
      count: field.enum(['working', 'waiting', 'queued'], 'working'),
      window: globals.field.range, // a bound field beside an owned one
    },
  },
})

const [count, setCount] = useControl(flow.widget.trend.count)
// ChartCard controls: filters([filter(flow.widget.trend.count, 'Count', { as: 'segmented' })])
```

Nothing stands behind an owned field, so `useSource()` reports `own` with no `inherited` value and the control draws no `Local` cue or reset; `clear()` returns the card to the fallback. The spec is a URL field of any widget kind: a `url: false` or `composite` spec is a type error.

## A page field a card and its neighbor both read

A card head takes only widget fields, so `filters([filter(store.field.measure, 'Measure')])` in a card's `controls` or a `DataPanel` `toolbar` is a type error. A control there says it changes that card, while a page field changes whatever reads it.

- **In the card head:** declare the field on the widget and have the table beside the card read the same `ControlHandle`, which is readable anywhere under the route. No page field is needed.
- **Above both:** keep the page field and draw it in the `controls` of a `Section` around the card and table, or of the `PageBar` if it narrows the whole page.

```tsx
const usage = defineControls({
  id: 'usage',
  scope: 'page',
  fields: {},
  widgets: { trend: { measure: field.enum(['cost', 'tokens'], 'cost') } },
})

// The card draws the switch, the table follows it.
const [measure] = useControl(usage.widget.trend.measure)
// ChartCard controls: filters([filter(usage.widget.trend.measure, 'Measure', { as: 'segmented' })])
```

Binding a widget field to the page field (`measure: store.field.measure`) leaves the page value unchanged, because the card writes only its `w.` URL key. A table reading `store.field.measure` therefore stays the same, so read the widget handle there too, or draw the page field above both.

## Where does state live

| Scope    | Declared on                             | Lives in                 | History | Kept across routes        | Resolution                      |
| -------- | --------------------------------------- | ------------------------ | ------- | ------------------------- | ------------------------------- |
| global   | root route, `scope: 'global'`           | URL `?range=7d`          | replace | yes, all of its params    | URL > fallback                  |
| page     | page or layout route, `scope: 'page'`   | URL                      | replace | only the keys in `retain` | URL > fallback                  |
| widget   | `widgets` on a page store               | URL `w.<widget>.<field>` | replace | no                        | override > inherited > fallback |
| sub-item | page field with `history: 'push'`       | URL                      | push    | no                        | URL > fallback                  |
| device   | field with `url: false`                 | `basalt:<id>` envelope   | n/a     | n/a                       | value > fallback                |
| memory   | field with `url: false, persist: false` | module                   | n/a     | n/a                       | session                         |

## Rules

- Precedence is `override > inherited > fallback`, per key. An invalid layer drops to the next, never throws.
- An override equal to the inherited value still pins: key presence is intent. The exits are `clear()` and `useOverrides().clearAll()`.
- A deep link with an override and a global both set shows the override and rewrites nothing.
- On a bound field `useSource()` returns `'override'` or `'inherited'`, and `inherited` is the value the widget shows with no override; an owned field returns `'own'`. A widget handle's `isDefault` means "no override".
- A widget field binds or owns an `enum`, `multi`, `string`, `number`, `boolean` or `range`; a `number` keeps its `min`, `max` and `step`. A widget has as many fields as its card draws. The cap is on the slot: a card head's `controls` takes one or two (a third is a type error), a `DataPanel` `toolbar` any number.
- `useReset({ only })` takes widget handles beside field handles, or the `filters` that holds them, and unsets them in one navigate: the Clear filters of a card's `empty.filtered`.
- `w.` is a reserved param prefix, and widget ids are plain identifiers. The key `w.<widget>.<field>` lives in each page's own URL, so two page stores on sibling routes may each declare `trend`. Two stores mounted at once (a layout store and its child page's) may not: the dev build throws from the store's mount, naming both, on the routes that use it and nowhere else.
- A widget write is one `replace` navigate that sets its own key and nothing else: it never resets a page's `resets` params, and an equal override is a no-op.
- `useOverrides()` reports `{ keys, widgets, clearAll }`; `clearAll()` unsets every `w.` key of the store in one navigate.

## Middleware order

A store's `middlewares` are `[strip, retain]`, in that order. Reversed, `retain` copies an array default back into every bare link before `strip` can remove it. A global retains all of its params. A page store retains only the keys named in `retain`, inside the subtree of the route that mounts its middlewares, so one store on a layout route keeps them across its children and drops them on leaving. Widget keys are never retained.

`clear()` and every write unset with an explicit `undefined`, never a `delete`: a retained key survives a delete.
