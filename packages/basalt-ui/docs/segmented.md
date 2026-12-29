---
name: Segmented
use when: 'a view or a range is one of two to five short options switched in place, or (`variant="chips"`) rows are filtered by chips with a count each'
never when: 'a track''s options are more than five (use Select or chips), or they open different pages (use Tabs or InnerNav)'
instead: [Select, Tabs, InnerNav]
subpath: basalt-ui/ui/segmented
peers: []
slots: [segmented, toggle]
---

# Segmented

A row of options on UI SDK's toggle group. Single select (the default) keeps exactly one option
on and draws it raised; the arrow keys move the selection through the options in DOM order.
`multiple` lets several be on. The raised face is CSS on the pressed option, so a server render
shows the selection with no script. Works with no provider.

## Props

### `Segmented`

```ts
Segmented<V extends string = string>(props: SegmentedProps<V>): ReactElement
  // either children, children + multiple, options or options + multiple
  size?: "sm" | "md" | null
  variant?: "track" | "chips" | null
  fill?: boolean  // The track takes its box's width and every option an equal share of it (a phone's full-width switch)
  disabled?: boolean
  className?: string  // Layout only (`w-full`, `mt-2`)
  aria-label?: string
  aria-labelledby?: string
  options?: readonly SegmentedOption<V>[]  // The options as data; use `children` with `SegmentedItem` when an option has its own layout
  children?: ReactNode
  multiple?: false | true
  value?: V | readonly V[]
  defaultValue?: V | readonly V[]
  onValueChange?: (value: V) => void | (value: V[]) => void  // Fires with the new value
```

### `SegmentedItem`

One option of a `Segmented`, for an option with its own layout (an icon and a count). It takes
the group's `size` and, in single select, becomes the selection when an arrow key reaches it, unless it is disabled.

```ts
SegmentedItem({ className, onFocus, ...props }: SegmentedItemProps): ReactElement
  value: string
  className?: string  // Layout only (`px-4`)
```

## `segmentedVariants`

Part `segmented`.

- `variant`: `track`, `chips` (default `track`)
- `size`: `md`, `sm` (default `md`)
- `fill`: `true`, `false` (default `false`)

## `segmentedItemVariants`

Part `segmented-item`.

- `variant`: `track`, `chips` (default `track`); not a prop of `SegmentedItem`, which resolves it itself
- `size`: `md`, `sm` (default `md`); not a prop of `SegmentedItem`, which resolves it itself

## Slots

- `segmented`, `data-name="segmented"`
- `toggle`, `data-name="segmented-item"`
