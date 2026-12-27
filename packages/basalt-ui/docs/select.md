---
name: Select
use when: 'a person picks one of fewer than 10 known values'
never when: 'the list is searchable, async, multi-select or 50 or more options (Combobox)'
instead: [Combobox, RadioGroup]
subpath: basalt-ui/ui/select
peers: []
slots: [select, select-trigger, select-value, select-content, select-item, select-group, native-select]
---

# Select

A single-choice select on UI SDK. Which job, which part: fewer than 10 known values, `Select`;
row-level or an OS picker on phones, `NativeSelect`; search, async, multi or 50+ options,
`Combobox`; free text with suggestions, `Autocomplete`.

## Props

### `Select`

```ts
Select<Value = string>(props: SelectProps<Value>): ReactElement
  // either aria-label + options, aria-labelledby + options or children
  value?: Value | null
  defaultValue?: Value | null
  onValueChange?: ((value: Value | null, details: SelectChangeDetails) => void)
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: ((open: boolean, details: SelectOpenChangeDetails) => void)
  onOpenChangeComplete?: ((open: boolean) => void)
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  name?: string
  id?: string  // The id of the trigger
  form?: string  // The id of a form the value submits with, when the select sits outside it
  autoComplete?: string
  modal?: boolean  // Locks the page behind the open list
  isItemEqualToValue?: ((item: Value, value: Value) => boolean)
  itemToStringLabel?: ((value: Value) => string)  // The trigger's text for an object value with no label of its own
  itemToStringValue?: ((value: Value) => string)  // The string a non-string value is identified and submitted by
  className?: string  // Layout only (`w-full`, `w-40`, `flex-1`)
  size?: "sm" | "md" | null
  present?: OverlayPresent  // How the list opens: `auto` is a bottom sheet on a phone (compact width, coarse pointer) and the anchored popup elsewhere; `popup` and `sheet` force one
  aria-label: string
  options?: ListSource<Value>  [with aria-label | aria-labelledby]  // Options and groups (`{ label, options }`)
  placeholder?: string  [with aria-label | aria-labelledby]  // Shown in the trigger while no value is selected
  searchable?: boolean  [with aria-label | aria-labelledby]  // A search field at the top of the open list, ranked with `rank`
  rank?: RankFn<ListOption<Value>>  [with aria-label | aria-labelledby]  // Orders and filters the options for the search text
  empty?: ReactNode  [with aria-label | aria-labelledby]  // Shown when the search matches nothing
  virtual?: ListVirtual  [with aria-label | aria-labelledby]  // The windowing port of a searchable list: pass `VirtualList` from `basalt-ui/ui/virtual-list` and past 100 rows only the rows in view mount
  items?: SelectItems  [with children]  // Label lookup for `SelectValue`, so the closed trigger shows a label before the popup has mounted
  children?: ReactNode
  aria-labelledby: string
```

### `SelectTrigger`

The closed control of a parts-form `Select`. It must be named: pass `aria-label` or
`aria-labelledby`, or a missing name fails to type-check.

```ts
SelectTrigger({ size, className, children, ref, onFocus, onBlur, ...props }: SelectTriggerProps): ReactElement
  // either aria-label or aria-labelledby
  aria-label: string
  className?: string  // Layout only (`w-full`, `w-40`, `flex-1`)
  size?: "sm" | "md" | null
  children?: ReactNode
  ref?: Ref<HTMLButtonElement>
  aria-labelledby: string
```

### `SelectValue`

The selected value inside the trigger; it shows the item's label, or `placeholder` while empty.

```ts
SelectValue({ className, placeholder, children, ...props }: SelectValueProps): ReactElement
  className?: string  // Layout only
  children?: ReactNode | ((value: unknown) => ReactNode)  // A node, or a function of the selected value (`null` while nothing is selected)
```

### `SelectContent`

The popup, in the browser's top layer. It scrolls inside the room left on screen.

```ts
SelectContent({ className, children, onKeyDown, ...props }: SelectContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-40`, `flex-1`)
  children?: ReactNode
```

### `SelectItem`

One option. The selected one carries a check.

```ts
SelectItem({ size, className, children, ...props }: SelectItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-40`, `flex-1`)
  size?: "sm" | "md" | null
  children?: ReactNode
```

### `SelectGroup`

A labelled run of items.

```ts
SelectGroup({ className, label, children, ...props }: SelectGroupProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-40`, `flex-1`)
  label: ReactNode  // The group heading; it names the group for assistive tech
  children?: ReactNode
```

## `selectVariants`

Part `select`.

No variant axes.

## `selectTriggerVariants`

Part `select-trigger`.

- `size`: `md`, `sm` (default `md`)

## `selectContentVariants`

Part `select-content`.

No variant axes.

## `selectItemVariants`

Part `select-item`.

- `size`: `sm`, `md` (default `md`)

## Slots

- `select`, `data-name="select"`
- `select-trigger`, `data-name="select-trigger"`
- `select-value`, `data-name="select-value"`
- `select-content`, `data-name="select-content"`
- `select-item`, `data-name="select-item"`
- `select-group`, `data-name="select-group"`
- `native-select`, `data-name="native-select"`
