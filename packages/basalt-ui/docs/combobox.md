---
name: Combobox
use when: 'search, async or multi-select, or 50 or more options'
never when: 'fewer than 10 known values (Select) or free text (Autocomplete)'
instead: [Select, Input]
subpath: basalt-ui/ui/combobox
peers: []
slots: [combobox, combobox-input, combobox-content, combobox-item, combobox-chips, combobox-chip, autocomplete, autocomplete-input, autocomplete-content, autocomplete-item]
---

# Combobox

A searchable select on UI SDK. Which job, which part: fewer than 10 known values, `Select`;
search, async, multi or 50+ options, `Combobox`; free text with suggestions, `Autocomplete`.

## Props

### `Combobox`

```ts
Combobox<Value = string, Multiple extends boolean | undefined = false>(props: ComboboxProps<Value, Multiple>): ReactElement
  // either children + items + filter + limit + itemToStringLabel + itemToStringValue + locale, options + aria-label or options + aria-label + trigger
  value?: ComboboxValue<Value, Multiple> | null
  defaultValue?: ComboboxValue<Value, Multiple> | null
  onValueChange?: ((value: ComboboxValue<Value, Multiple> | (Multiple extends true ? never : null), details: ComboboxChangeDetails) => void)
  inputValue?: string  // The typed text
  defaultInputValue?: string
  onInputValueChange?: ((text: string, details: ComboboxChangeDetails) => void)
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: ((open: boolean, details: ComboboxOpenChangeDetails) => void)
  onOpenChangeComplete?: ((open: boolean) => void)
  onItemHighlighted?: ((value: Value | null, details: { index: number; event?: Event | undefined; }) => void)  // The highlighted value and its index among the visible items
  multiple?: Multiple
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  name?: string
  form?: string  // The id of a form the value submits with, when the field sits outside it
  id?: string
  modal?: boolean | "pointer"  // Locks the page behind the open list
  autoHighlight?: boolean | "selected" | "always"  // Which item is highlighted while typing: the first match by default
  loopFocus?: boolean  // Whether the arrow keys wrap
  isItemEqualToValue?: ((item: Value, value: Value) => boolean)
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  options?: ListSource<Value>  // Options and groups (`{ label, options }`), or a loader `(query, { signal }) => Promise<...>` called on open and on each change of the text, the last call aborted
  children?: ReactNode
  trigger?: "field" | "button"  // The control that opens the list: the text input (`field`, the default) or a button
  present?: OverlayPresent
  items?: readonly unknown[]  // The items the content's render function draws, narrowed by the typed text
  filter?: ((item: Value, query: string) => boolean) | null  // Narrows the items for the typed text; `null` keeps every item
  limit?: number  // The most items the render function draws
  itemToStringLabel?: ((item: Value) => string)  // The text an item shows in the input and is matched by
  itemToStringValue?: ((item: Value) => string)  // The string identity and form value of an object item
  locale?: string
  onCreate?: ((text: string) => Value)  // Makes the combobox creatable
  keepOnEscape?: boolean  // Does nothing: Escape on the closed list always keeps the value and reaches a parent such as a Peek
  size?: "sm" | "md" | null
  aria-label: string
  placeholder?: string
  rank?: RankFn<ListOption<Value>>  // Orders and filters a static list for the typed text
  empty?: ReactNode  // Shown when nothing matches
  container?: Element | DocumentFragment | null  // Where the popup renders
  virtual?: ListVirtual  // The windowing port for a long list: pass `VirtualList` from `basalt-ui/ui/virtual-list` and past 100 rows only the rows in view mount, with the keyboard and the active row intact
  trailing?: ((option: ListOption<Value>) => ReactNode)  // A row's trailing part, after its hint: a state dot and its word (`Status`), a shortcut
  renderValue?: ((selected: readonly ListOption<Value>[]) => ReactNode)  // What the button shows for the chosen options, in place of the icon and labels
  footer?: ComboboxFooter  // One action fixed under the list, outside its scroll area
```

### `ComboboxInput`

The input box of a single-value `Combobox`. It must be named with `aria-label`.

```ts
ComboboxInput({ size, className, id, ref, onFocus, onBlur, onKeyDown, ...props }: ComboboxInputProps): ReactElement
  aria-label: string
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  size?: "sm" | "md" | null
```

### `ComboboxContent`

The popup, in the top layer and anchored to the field. It lists the items that match the input
and scrolls inside the room left on screen.

```ts
ComboboxContent({ className, empty, children, ...props }: ComboboxContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  empty?: ReactNode  // Rendered in place of the list while nothing matches
  children?: ReactNode | ((item: never, index: number) => ReactNode)  // Items, or a function from an item to its `ComboboxItem`
```

### `ComboboxItem`

One option of the parts form, in the option row's box. The selected one carries a check.

```ts
ComboboxItem({ size, className, children, value, ...props }: ComboboxItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  size?: "sm" | "md" | "lg" | null
  value: unknown  // What the value becomes when the item is chosen
  children?: ReactNode
```

### `ComboboxChips`

The input box of a `multiple` `Combobox`: the selected values as removable chips, then the input.
The remove buttons are named from the message key `common.remove`.

```ts
ComboboxChips({ size, className, itemToLabel, placeholder, "aria-label": label, ...props }: ComboboxChipsProps): ReactElement
  aria-label: string
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  size?: "sm" | "md" | null
  placeholder?: string
  itemToLabel?: (value: never) => string  // The text of a selected value, for the chip and its remove name
```

### `ComboboxChip`

One selected value of a `multiple` `Combobox`, with a remove button. `ComboboxChips` renders
these; use it directly only for a custom chips row.

```ts
ComboboxChip({ className, label, value, ...props }: ComboboxChipProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  value?: unknown  // The selected value this chip shows and removes
  label?: string  // The chip's text, also the name of its remove button
```

### `Autocomplete`

Free text with suggestions on UI SDK: the input keeps what is typed, the popup suggests. It is
also the command-palette base. For a value that must come from the list use `Combobox`. It carries
the popup engine; a search field on a bounded first load is `SuggestInput`.

```ts
Autocomplete<Item = string>({ className, children, items, value, defaultValue, onValueChange, onItemHighlighted, inline: _inline, mode, filter, limit, itemToStringValue, locale: ownLocale, autoHighlight, loopFocus, name, disabled, id, ...props }: AutocompleteProps<Item>): ReactElement
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  items?: readonly Item[]
  children?: ReactNode
  value?: string  // The text
  defaultValue?: string
  onValueChange?: ((text: string, details: ComboboxChangeDetails) => void)
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: ((open: boolean, details: ComboboxOpenChangeDetails) => void)
  onItemHighlighted?: ((value: Item | null, details: { index: number; event?: Event | undefined; }) => void)  // The highlighted item and its index among the visible ones; the item's string with no `items`
  disabled?: boolean
  readOnly?: boolean
  required?: boolean
  name?: string
  form?: string
  id?: string
  autoHighlight?: boolean | "always"
  loopFocus?: boolean  // Whether the arrow keys wrap
  mode?: "list" | "none" | "inline" | "both"  // `none` keeps every item; `inline` and `both` also complete the text in the field
  filter?: ((item: Item, query: string) => boolean) | null
  limit?: number
  inline?: boolean  // The list is always a popup in the top layer: accepted and ignored
  itemToStringValue?: ((item: Item) => string)  // The text of an object item
  locale?: string
```

### `AutocompleteInput`

The input box of an `Autocomplete`. It must be named with `aria-label`.

```ts
AutocompleteInput({ size, className, id, ref, onFocus, onBlur, onKeyDown, ...props }: AutocompleteInputProps): ReactElement
  aria-label: string
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  size?: "sm" | "md" | null
```

### `AutocompleteContent`

The suggestion popup, in the top layer and anchored to the field.

```ts
AutocompleteContent({ className, empty, children, ...props }: AutocompleteContentProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  empty?: ReactNode
  children?: ReactNode | ((item: never, index: number) => ReactNode)
```

### `AutocompleteItem`

One suggestion.

```ts
AutocompleteItem({ className, value, ...props }: AutocompleteItemProps): ReactElement
  className?: string  // Layout only (`w-full`, `w-64`, `flex-1`)
  value?: unknown  // The item: a string, or an object whose text is `itemToStringValue` or its `label`
```

## `comboboxVariants`

Part `combobox`.

No variant axes.

## `comboboxInputVariants`

Part `combobox-input`.

- `size`: `md`, `sm` (default `md`)

## `comboboxContentVariants`

Part `combobox-content`.

No variant axes.

## `comboboxItemVariants`

Part `combobox-item`.

- `size`: `sm`, `md`, `lg` (default `md`)

## `comboboxChipsVariants`

Part `combobox-chips`.

- `size`: `md`, `sm` (default `md`)

## `comboboxChipVariants`

Part `combobox-chip`.

No variant axes.

## `autocompleteVariants`

Part `autocomplete`.

No variant axes.

## `autocompleteInputVariants`

Part `autocomplete-input`.

- `size`: `md`, `sm` (default `md`)

## `autocompleteContentVariants`

Part `autocomplete-content`.

No variant axes.

## `autocompleteItemVariants`

Part `autocomplete-item`.

No variant axes.

## Slots

- `combobox`, `data-name="combobox"`
- `combobox-input`, `data-name="combobox-input"`
- `combobox-content`, `data-name="combobox-content"`
- `combobox-item`, `data-name="combobox-item"`
- `combobox-chips`, `data-name="combobox-chips"`
- `combobox-chip`, `data-name="combobox-chip"`
- `autocomplete`, `data-name="autocomplete"`
- `autocomplete-input`, `data-name="autocomplete-input"`
- `autocomplete-content`, `data-name="autocomplete-content"`
- `autocomplete-item`, `data-name="autocomplete-item"`
