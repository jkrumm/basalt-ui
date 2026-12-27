---
name: filter
use when: 'you bind a global, page or widget field to a filter slot'
never when: 'you need a control the kinds do not cover (use `defineControlKind`, or `filters.custom` for one alone in its slot)'
instead: [filters, defineControlKind]
subpath: basalt-ui/controls
peers: []
slots: []
---

# filter

The data a control is drawn from: a handle, its label and how to offer it (`options`, `facets`,
`clearable`, `placeholder`, `as`). A widget handle makes a spec a card slot accepts; a global or page
field makes one it refuses. A multi or range handle takes `options` and `facets` by member (a
multi's `'a'`, a range's `'7d'`), the way its handle lists them.

## Signature

```ts
filter<T>(handle: WidgetHandle<T>, label: string, options?: SpecOptions<T>): FilterSpec<T, "widget">
  key: string
  kind: "string" | "number" | "boolean" | "range" | "enum" | "multi"
  options?: readonly { value: T; label: string; }[]
  useValue: () => [T, (v: T) => void]
  useSource: () => { source: "own" | "inherited" | "override"; inherited: T | undefined; }
  clear: (options?: { replace?: boolean; }) => void
  isDefault: boolean
  scope: "widget"
```

`FilterSpec`, `SpecOptions` import from `basalt-ui/controls`: `import type { FilterSpec, SpecOptions } from 'basalt-ui/controls'`.

## Example

```tsx
filter(overview.widget.latency.range, 'Range', { as: 'segmented' }) // for a card slot
filter(globals.field.range, 'Range') // for a page bar or the shell
filter(plan.widget.week.start, 'Week', { as: 'date-stepper', unit: 'week', now: AS_OF }) // a fixed clock
filter(globals.field.tags, 'Tags', { options: [{ value: 'api', label: 'API' }] }) // a multi
// in a component: an option the query data does not back yet
filter(page.field.view, 'View', {
  as: 'segmented',
  options: [
    { value: 'all', label: 'All' },
    runs.data?.some((r) => r.live)
      ? { value: 'live', label: 'Live' }
      : { value: 'live', label: 'Live', disabled: true, reason: 'No live run' },
  ],
})
```
