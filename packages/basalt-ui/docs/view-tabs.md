---
name: ViewTabs
use when: 'a page or section has a few views of the same data and the visitor must be able to link to one'
never when: 'the choice filters rows (use a `spec` in a `FilterSet`) or is a list of sections beside the page (use `InnerNav`)'
subpath: basalt-ui/controls
peers: ['@base-ui/react', react-day-picker]
slots: [view-tabs]
---

# ViewTabs

The view switch of a page or a section, bound to a `state` handle. The URL (or any lane) owns the
value: a link with `?tab=history` renders History on the first server pass, and Back walks the
tabs when the field is `history: 'push'`. One mount per form, swapped in CSS at `md`.

## Signature

```ts
ViewTabs<T extends string>(props: ViewTabsProps<T>): ReactNode
  state: ControlHandle<T>
  options?: readonly ViewTabsOption<T>[]  // Defaults to `state.options` (every declared value, labelled by `.labels()`)
  label?: string  // The switch's accessible name; both forms carry it; default 'View'
  disabled?: boolean
  className?: string  // Layout only (`w-full`, `ml-auto`)
```

`ViewTabsOption`, `ViewTabsProps` import from `basalt-ui/controls`: `import type { ViewTabsOption, ViewTabsProps } from 'basalt-ui/controls'`.

`ControlHandle` import from `basalt-ui/router`: `import type { ControlHandle } from 'basalt-ui/router'`.

## Example

```tsx
<ViewTabs
  state={overview.field.tab}
  label="Overview view"
  options={[
    { value: 'all', label: 'All' },
    { value: 'errors', label: 'Errors' },
    { value: 'train', label: 'Train', only: 'sm-down' },
  ]}
/>
```
