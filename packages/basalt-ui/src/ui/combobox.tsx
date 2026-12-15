import {
  Autocomplete as SdkAutocomplete,
  AutocompleteContent as SdkAutocompleteContent,
  AutocompleteEmpty as SdkAutocompleteEmpty,
  AutocompleteInput as SdkAutocompleteInput,
  AutocompleteItem as SdkAutocompleteItem,
  AutocompleteList as SdkAutocompleteList,
} from '@ui-sdk/react/autocomplete'
import {
  Combobox as SdkCombobox,
  ComboboxChip as SdkComboboxChip,
  ComboboxChipRemove as SdkComboboxChipRemove,
  ComboboxChips as SdkComboboxChips,
  ComboboxContent as SdkComboboxContent,
  ComboboxEmpty as SdkComboboxEmpty,
  ComboboxGroup as SdkComboboxGroup,
  ComboboxGroupLabel as SdkComboboxGroupLabel,
  ComboboxInput as SdkComboboxInput,
  ComboboxItem as SdkComboboxItem,
  ComboboxItemIndicator as SdkComboboxItemIndicator,
  ComboboxList as SdkComboboxList,
  ComboboxValue as SdkComboboxValue,
} from '@ui-sdk/react/combobox'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { createContext, useContext, useMemo, useRef, useState } from 'react'
import type { ComponentProps, ReactElement, ReactNode, RefObject } from 'react'
import { cn } from '../core/cn'
import { ControlScopeProvider, scopeClass, useControlScope } from '../core/control-scope'
import { select } from '../core/messages/select'
import { useLocale } from '../core/use-locale'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { useOptionList, windowed } from '../core/list/engine'
import {
  CheckMark,
  CreateRowText,
  ListStatusRow,
  OptionRowBody,
  groupLabelVariants,
  optionRowVariants,
} from '../core/list/option-row'
import type { OverlayPresent } from './overlay-presenter'
import type { ListVirtual } from '../core/list/engine'
import { CREATE_ROW, flatOptions, optionText } from '../core/list/options'
import type { ListOption, ListRow, ListSource } from '../core/list/options'
import { defaultRank } from '../core/list/rank'
import type { RankFn } from '../core/list/rank'

export type { ListVirtual } from '../core/list/engine'
export type {
  ListAvatar,
  ListGroup,
  ListItems,
  ListLoader,
  ListOption,
  ListSource,
} from '../core/list/options'
export type { RankFn, Rankable } from '../core/list/rank'
export { defaultRank } from '../core/list/rank'

/**
 * The `Combobox` cva table: the box the input fills and the popup anchors to. A width class on
 * `Combobox` sizes the box; height and display belong to the table.
 *
 * @example
 * comboboxVariants() // class string for a hand-built wrapper
 */
export const comboboxVariants = cva('relative block w-full min-w-0')

/**
 * The `ComboboxInput` cva table: the visible input box. The inner input spans the box edge to edge,
 * so the hit target is the full control height. A coarse pointer keeps the
 * density's height and text size.
 *
 * @example
 * comboboxInputVariants({ size: 'sm' })
 */
export const comboboxInputVariants = cva(
  'flex w-full min-w-0 items-center gap-2 rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-focus-visible:outline-solid data-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_input]:-my-px [&_input]:min-w-0 [&_input]:flex-1 [&_input]:scroll-my-1.5 [&_input]:self-stretch [&_input]:bg-transparent [&_input]:outline-none [&_input]:placeholder:text-faint',
  {
    variants: {
      size: {
        md: 'h-ctl px-3 text-sm',
        sm: 'h-6 px-2 text-xs',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/**
 * The `ComboboxContent` cva table: the popup. It is never taller than the room the browser leaves
 * (`--available-height`), so a long list scrolls inside it.
 *
 * @example
 * comboboxContentVariants()
 */
export const comboboxContentVariants = cva(
  'max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width) overflow-x-hidden overflow-y-auto rounded-ctrl border border-border bg-popover p-1 shadow-overlay outline-none',
)

/**
 * The `ComboboxItem` cva table: one option row, the same row `Select` and the command palette draw
 * (`sm` and `md` at the control heights, `lg` the palette's). A coarse pointer lifts it to the
 * 44 px row.
 *
 * @example
 * comboboxItemVariants({ size: 'sm' })
 */
export const comboboxItemVariants = cva(
  'relative flex w-full items-center rounded-chip text-left outline-none select-none data-highlighted:bg-accent active:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:min-h-11',
  {
    variants: {
      size: {
        sm: 'min-h-6 gap-1.5 px-1.5 py-0.5 text-xs',
        md: 'min-h-ctl gap-2 px-2 py-1 text-sm',
        lg: 'min-h-row gap-3 px-3 py-1.5 text-sm',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/**
 * The `ComboboxChips` cva table: the box a multi-select draws its chips and input in. Chips wrap
 * and the box grows with them (`min-h`, not `h`).
 *
 * @example
 * comboboxChipsVariants({ size: 'sm' })
 */
export const comboboxChipsVariants = cva(
  'flex w-full min-w-0 flex-wrap items-center gap-1 rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-focus-visible:outline-solid data-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_input]:min-h-6 [&_input]:min-w-16 [&_input]:flex-1 [&_input]:scroll-my-1.5 [&_input]:bg-transparent [&_input]:outline-none [&_input]:placeholder:text-faint',
  {
    variants: {
      size: {
        md: 'min-h-ctl px-2 py-0.5 text-sm',
        sm: 'min-h-6 px-1.5 py-0 text-xs',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/**
 * The `ComboboxChip` cva table: one selected value with its remove button.
 *
 * @example
 * comboboxChipVariants()
 */
export const comboboxChipVariants = cva(
  'inline-flex h-5 max-w-full items-center gap-1 rounded-chip bg-accent pr-0.5 pl-2 text-xs text-foreground data-highlighted:outline-2 data-highlighted:outline-brand',
)

/**
 * The `Autocomplete` cva table: the box the input fills and the popup anchors to.
 *
 * @example
 * autocompleteVariants()
 */
export const autocompleteVariants = cva('relative block w-full min-w-0')

/**
 * The `AutocompleteInput` cva table: the visible input box, as `ComboboxInput`.
 *
 * @example
 * autocompleteInputVariants({ size: 'sm' })
 */
export const autocompleteInputVariants = cva(
  'flex w-full min-w-0 items-center gap-2 rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-focus-visible:outline-solid data-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50 [&_input]:-my-px [&_input]:min-w-0 [&_input]:flex-1 [&_input]:scroll-my-1.5 [&_input]:self-stretch [&_input]:bg-transparent [&_input]:outline-none [&_input]:placeholder:text-faint',
  {
    variants: {
      size: {
        md: 'h-ctl px-3 text-sm',
        sm: 'h-6 px-2 text-xs',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/**
 * The `AutocompleteContent` cva table: the popup, as `ComboboxContent`.
 *
 * @example
 * autocompleteContentVariants()
 */
export const autocompleteContentVariants = cva(
  'max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width) overflow-x-hidden overflow-y-auto rounded-ctrl border border-border bg-popover p-1 shadow-overlay outline-none',
)

/**
 * The `AutocompleteItem` cva table: one suggestion row.
 *
 * @example
 * autocompleteItemVariants()
 */
export const autocompleteItemVariants = cva(
  'relative flex w-full items-center gap-2 rounded-chip px-2 py-1.5 text-sm outline-none select-none data-highlighted:bg-accent active:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:min-h-11',
)

/**
 * Every `data-slot` the parts form renders, in export order. Read by the generator for `SLOTS`. The
 * `options` form draws the list engine's slots for its rows instead (`option-row`, `option-group`,
 * `option-group-label`, `option-create`, `option-status`); those are not parts.
 */
export const comboboxParts = [
  'combobox',
  'combobox-input',
  'combobox-content',
  'combobox-item',
  'combobox-chips',
  'combobox-chip',
  'autocomplete',
  'autocomplete-input',
  'autocomplete-content',
  'autocomplete-item',
] as const

type Layout = {
  /** Layout only (`w-full`, `w-64`, `flex-1`). Height belongs to `size`. */
  className?: string
}

/** UI SDK's name for each basalt presentation. */
const PRESENTATION = { popup: 'popover', sheet: 'sheet', auto: 'auto' } as const

/** UI SDK leaves the browser's popover box on a combobox's content: margin and ink come off it. */
const TOP_LAYER = 'z-overlay m-0 text-foreground'

/** The row a creatable combobox appends to its items for the typed text; never a selected value. */
const CREATE_ITEM = Object.freeze({ create: true })
/** The string identity UI SDK keys the create row by. */
const CREATE_KEY = '\u0000basalt-create'

/**
 * What the root hands its parts: the box the popup anchors to, the items that match the typed text
 * (the parts form filters here, since UI SDK sees only the rendered items) and the create text.
 */
type ComboState = {
  anchor: RefObject<HTMLDivElement | null>
  items: readonly unknown[] | undefined
  matches: (item: unknown) => boolean
  createText: string | undefined
  label: (value: unknown) => string
}

const ComboContext = createContext<ComboState | null>(null)

/** A rect source for UI SDK's `anchor`: the whole field box, read on every check. */
function anchorOf(ref: RefObject<HTMLElement | null>): { getBoundingClientRect(): DOMRect } {
  return {
    getBoundingClientRect: () => ref.current?.getBoundingClientRect() ?? new DOMRect(),
  }
}

function Field({
  slot,
  table,
  className,
  anchor,
  children,
}: {
  slot: string
  table: string
  className: string | undefined
  anchor: RefObject<HTMLDivElement | null>
  children: ReactNode
}): ReactElement {
  const scope = useControlScope()
  return (
    <div data-slot={slot} className={cn(table, scopeClass(scope), className)} ref={anchor}>
      {children}
    </div>
  )
}

function labelOf(item: unknown, toLabel: ((item: never) => string) | undefined): string {
  if (item === null || item === undefined) return ''
  if (toLabel !== undefined) return toLabel(item as never)
  if (typeof item === 'object' && 'label' in item) return String(item.label)
  return String(item)
}

function valueOf(item: unknown, toValue: ((item: never) => string) | undefined): string {
  if (item === CREATE_ITEM || item === CREATE_ROW) return CREATE_KEY
  if (toValue !== undefined) return toValue(item as never)
  if (typeof item === 'object' && item !== null) {
    if ('value' in item) return String(item.value)
    if ('id' in item) return String(item.id)
  }
  return String(item)
}

/**
 * True when `items` is a flat list. A list whose first item has an `items` array is groups.
 */
function isFlat(items: unknown): items is readonly unknown[] {
  if (!Array.isArray(items)) return false
  const first: unknown = items[0]
  return !(
    typeof first === 'object' &&
    first !== null &&
    Array.isArray((first as { items?: unknown }).items)
  )
}

type SdkRootProps = ComponentProps<typeof SdkCombobox>
type Filter = ((item: never, query: string, toString?: (item: never) => string) => boolean) | null

/** The parts form: `items` and composed `ComboboxInput` (or `ComboboxChips`) and `ComboboxContent`. */
export type ComboboxPartsProps<Value = string, Multiple extends boolean | undefined = false> = Omit<
  SdkRootProps,
  | 'children'
  | 'items'
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'multiple'
  | 'filter'
  | 'query'
  | 'defaultQuery'
  | 'onQueryChange'
  | 'presentation'
  | 'itemToLabel'
  | 'itemToValue'
> &
  Layout & {
    options?: never
    children?: ReactNode
    present?: OverlayPresent
    open?: boolean | undefined
    defaultOpen?: boolean | undefined
    onOpenChange?: ((open: boolean, details: never) => void) | undefined
    autoHighlight?: boolean | 'always' | 'selected' | undefined
    container?: Element | DocumentFragment | null | undefined
    /** The items the content's render function draws, filtered by the typed text. */
    items?: readonly unknown[]
    multiple?: Multiple
    value?: (Multiple extends true ? Value[] : Value | null) | undefined
    defaultValue?: (Multiple extends true ? Value[] : Value | null) | undefined
    onValueChange?: (
      value: Multiple extends true ? Value[] : Value | null,
      details: { reason: string; cancel(): void },
    ) => void
    /** The typed text. */
    inputValue?: string
    defaultInputValue?: string
    onInputValueChange?: (text: string, details: never) => void
    /** The text an item shows in the input and the list. */
    itemToStringLabel?: (item: Value) => string
    /** The string identity and form value of an object item. */
    itemToStringValue?: (item: Value) => string
    /** Narrows the items for the typed text; `null` keeps every item. Default: contains, any case. */
    filter?: Filter
    locale?: string | undefined
    /**
     * Makes the combobox creatable. When the trimmed text typed matches no item's label (ignoring
     * case), the popup ends with a `Create "<text>"` row; choosing it calls `onCreate(text)`, adds the
     * returned value to the items and selects it. In this form it needs a flat `items` array; the
     * `options` form is creatable with groups and a loader too. The text of the row is the message
     * key `combobox.create`.
     */
    onCreate?: (text: string) => Value
  }

/**
 * The options form: the input (chips with `multiple`) and the list are built from `options`, a
 * static array of options and groups or a loader. The value is an option's `value`.
 */
export type ComboboxOptionsProps<
  Value = string,
  Multiple extends boolean | undefined = false,
> = Omit<
  ComboboxPartsProps<Value, Multiple>,
  | 'children'
  | 'items'
  | 'filter'
  | 'itemToStringLabel'
  | 'itemToStringValue'
  | 'options'
  | 'onCreate'
  | 'className'
> &
  Layout &
  VariantProps<typeof comboboxInputVariants> & {
    /**
     * Options and groups (`{ label, options }`), or a loader `(query, { signal }) => Promise<...>`
     * called on open and on each change of the text, the last call aborted. A loader filters its
     * own answer; a static list is ranked with `rank`. Past 100 rows the list is windowed when
     * `virtual` is given. A loader runs only while the list is open, so until the first open a
     * preselected value shows as the value itself, not its label.
     */
    options: ListSource<Value>
    /**
     * How the list opens: `auto` is a bottom sheet on a phone (compact width, coarse pointer)
     * with the search field at its top, and the anchored popup elsewhere; `popup` and `sheet`
     * force one. A `multiple` combobox keeps the popup: its chips are the field a person types in.
     * (Also on the parts form.)
     */
    present?: OverlayPresent
    /** Names the input. */
    'aria-label': string
    placeholder?: string | undefined
    /** Orders and filters a static list for the typed text. Default `defaultRank`. */
    rank?: RankFn<ListOption<Value>> | undefined
    /** Shown when nothing matches. Default the message key `select.empty`. */
    empty?: ReactNode
    /** Where the popup renders. Default in place, in the top layer. */
    container?: Element | DocumentFragment | null | undefined
    /**
     * The windowing port for a long list: pass `VirtualList` from `basalt-ui/ui/virtual-list` and
     * past 100 rows only the rows in view mount, with the keyboard and the active row intact.
     * Without it every row renders.
     */
    virtual?: ListVirtual | undefined
    /**
     * Makes the combobox creatable, with groups and a loader alike: text that names no option ends
     * the list with a `Create "<text>"` row; choosing it calls `onCreate(text)` and selects the value.
     */
    onCreate?: ((text: string) => Value) | undefined
    items?: never
    children?: never
  }

/** `Combobox` takes its choices as `options` (input and list built for you) or as parts. */
export type ComboboxProps<Value = string, Multiple extends boolean | undefined = false> =
  | ComboboxPartsProps<Value, Multiple>
  | ComboboxOptionsProps<Value, Multiple>

/**
 * A searchable select on UI SDK. Which job, which part: fewer than 10 known values, `Select`;
 * search, async, multi or 50+ options, `Combobox`; free text with suggestions, `Autocomplete`.
 *
 * Give `options` (options and groups, or a loader) and the input and the list are built: the rows
 * are the one option row `Select` and the command palette draw (icon or avatar, label,
 * description, hint, check), groups get a header, a loader shows loading, empty and error rows and
 * drops a late answer, and past 100 rows a `virtual` port (`VirtualList`) windows the list with
 * the keyboard intact. Or pass
 * `items` and compose `ComboboxInput` and `ComboboxContent`. `multiple` selects several as chips.
 * Works with no provider. `onCreate` makes it creatable (a tag input): typed text that matches no
 * option ends the list with a `Create "<text>"` row.
 *
 * @useWhen search, async or multi-select, or 50 or more options
 * @neverWhen fewer than 10 known values (Select) or free text (Autocomplete)
 * @instead Select, Input
 *
 * @example
 * <Combobox aria-label="Owner" options={[{ label: 'Team', options: people }]} value={v} onValueChange={setV} />
 * <Combobox aria-label="Repo" options={(q, { signal }) => searchRepos(q, signal)} placeholder="Search" />
 * <Combobox items={countries} value={v} onValueChange={setV}>
 *   <ComboboxInput aria-label="Country" placeholder="Search" />
 *   <ComboboxContent empty="No results">
 *     {(item) => <ComboboxItem key={item} value={item}>{item}</ComboboxItem>}
 *   </ComboboxContent>
 * </Combobox>
 */
export function Combobox<Value = string, Multiple extends boolean | undefined = false>(
  props: ComboboxProps<Value, Multiple>,
): ReactElement {
  const anchor = useRef<HTMLDivElement | null>(null)
  if (props.options !== undefined) {
    const { className, ...rest } = props
    return (
      <Field slot="combobox" table={comboboxVariants()} className={className} anchor={anchor}>
        <OptionsCombobox
          {...(rest as unknown as OptionsComboboxProps)}
          anchor={anchor}
          options={props.options as ListSource<unknown>}
        />
      </Field>
    )
  }
  const { className, ...parts } = props
  return (
    <Field slot="combobox" table={comboboxVariants()} className={className} anchor={anchor}>
      <PartsRoot {...(parts as unknown as PartsRootProps)} anchor={anchor} />
    </Field>
  )
}

type PartsRootProps = Omit<ComboboxPartsProps<unknown, boolean | undefined>, 'className'> & {
  anchor: RefObject<HTMLDivElement | null>
}

/**
 * The parts form's root: it owns the selection, the typed text and the created values, filters
 * the items for the content, and appends the create row while it applies. Choosing the row arrives
 * as a value change carrying `CREATE_ITEM`, which is swapped for the created value.
 */
function PartsRoot({
  anchor,
  items,
  onCreate,
  multiple,
  value,
  defaultValue,
  onValueChange,
  inputValue,
  defaultInputValue,
  onInputValueChange,
  itemToStringLabel,
  itemToStringValue,
  filter,
  locale: ownLocale,
  present = 'auto',
  autoHighlight,
  children,
  ...props
}: PartsRootProps): ReactElement {
  const appLocale = useLocale()
  const locale = ownLocale ?? appLocale
  const single = multiple !== true
  const [created, setCreated] = useState<readonly unknown[]>([])
  const [inner, setInner] = useState<unknown>(defaultValue ?? (single ? null : []))
  const current = value !== undefined ? value : inner
  const toLabel = (item: unknown): string =>
    item === CREATE_ITEM ? text : labelOf(item, itemToStringLabel as never)
  const [typedState, setTypedState] = useState<string>(() =>
    String(
      inputValue ??
        defaultInputValue ??
        (single && current !== null ? labelOf(current, itemToStringLabel as never) : ''),
    ),
  )
  const typed = inputValue ?? typedState
  const text = typed.trim()
  const flat = isFlat(items)
  const known = flat ? [...items, ...created] : items
  const taken =
    flat && (known ?? []).some((item) => toLabel(item).toLowerCase() === text.toLowerCase())
  const showCreate = onCreate !== undefined && flat && text !== '' && !taken
  // a single combobox shows its whole list while the input holds the selected label
  const query = single && current !== null && typed === toLabel(current) ? '' : typed
  const needle = query.trim().toLocaleLowerCase(locale)
  const matches = (item: unknown): boolean => {
    if (item === CREATE_ITEM || filter === null) return true
    if (filter !== undefined) return filter(item as never, query, toLabel as never)
    return toLabel(item).toLocaleLowerCase(locale).includes(needle)
  }

  const commit = (next: unknown, details: never): void => {
    setInner(next)
    ;(onValueChange as ((v: unknown, d: never) => void) | undefined)?.(next, details)
  }
  const change = (next: unknown, details: never): void => {
    const picked = Array.isArray(next) ? next.includes(CREATE_ITEM) : next === CREATE_ITEM
    if (!picked || onCreate === undefined) return commit(next, details)
    const made = onCreate(text)
    setCreated([...created, made])
    setTypedState(single ? labelOf(made, itemToStringLabel as never) : '')
    commit(Array.isArray(next) ? next.map((v) => (v === CREATE_ITEM ? made : v)) : made, details)
  }
  const typing = (next: string, details: never): void => {
    setTypedState(next)
    ;(onInputValueChange as ((v: string, d: never) => void) | undefined)?.(next, details)
  }

  const state: ComboState = {
    anchor,
    items: known,
    matches,
    createText: showCreate ? text : undefined,
    label: toLabel,
  }
  return (
    <SdkCombobox
      {...(props as Omit<SdkRootProps, 'children'>)}
      {...(multiple === true && { multiple: true })}
      presentation={multiple === true ? 'popover' : PRESENTATION[present]}
      value={current as never}
      onValueChange={change as never}
      query={typed}
      onQueryChange={typing as never}
      filter={false}
      itemToLabel={toLabel as never}
      itemToValue={((item: unknown) => valueOf(item, itemToStringValue as never)) as never}
      autoHighlight={autoHighlight ?? true}
    >
      <ComboContext value={state}>{children}</ComboContext>
    </SdkCombobox>
  )
}

type OptionsComboboxProps = Omit<
  ComboboxOptionsProps<unknown, boolean | undefined>,
  'className' | 'options'
> & { options: ListSource<unknown>; anchor: RefObject<HTMLDivElement | null> }

/**
 * The options form: the list hook ranks or loads the rows, the root owns the selection, the text
 * and the open state, and UI SDK draws the rows it is handed (all of them as data when windowed,
 * so the keyboard walks past the window).
 */
function OptionsCombobox({
  anchor,
  options,
  rank = defaultRank,
  onCreate,
  empty,
  placeholder,
  size,
  container,
  'aria-label': label,
  multiple,
  value,
  defaultValue,
  onValueChange,
  onInputValueChange,
  inputValue,
  defaultInputValue,
  open,
  defaultOpen,
  onOpenChange,
  autoHighlight,
  present = 'auto',
  virtual: port,
  ...rest
}: OptionsComboboxProps): ReactElement {
  const scope = useControlScope()
  const single = multiple !== true
  const [created, setCreated] = useState<readonly ListOption<unknown>[]>([])
  const [inner, setInner] = useState<unknown>(defaultValue ?? (single ? null : []))
  const current = value !== undefined ? value : inner
  const [ownOpen, setOwnOpen] = useState(defaultOpen ?? false)
  const isOpen = open ?? ownOpen
  const [typedState, setTypedState] = useState(() =>
    String(inputValue ?? defaultInputValue ?? (single ? staticText(options, current) : '')),
  )
  const typed = inputValue ?? typedState
  const [typedSinceOpen, setTypedSinceOpen] = useState(false)
  const query = !single || typedSinceOpen ? typed : ''
  const list = useOptionList({
    source: options,
    query,
    open: isOpen,
    rank,
    creatable: onCreate !== undefined,
    created,
  })
  const virtual = windowed(port, list.rows.length)
  const [active, setActive] = useState(-1)
  const textOf = (item: unknown): string => (item === CREATE_ROW ? query.trim() : list.textOf(item))

  const [synced, setSynced] = useState<unknown>(current)
  if (single && !Object.is(synced, current)) {
    setSynced(current)
    setTypedState(list.textOf(current))
  }
  const commit = (next: unknown, details: never): void => {
    setInner(next)
    if (single) {
      setSynced(next)
      setTypedState(list.textOf(next))
      setTypedSinceOpen(false)
    }
    ;(onValueChange as ((v: unknown, d: never) => void) | undefined)?.(next, details)
  }
  const change = (next: unknown, details: never): void => {
    const picked = Array.isArray(next) ? next.includes(CREATE_ROW) : next === CREATE_ROW
    if (!picked || onCreate === undefined) return commit(next, details)
    const text = query.trim()
    const made = onCreate(text)
    setCreated([...created, { value: made, label: text }])
    if (!single) setTypedState('')
    commit(Array.isArray(next) ? next.map((v) => (v === CREATE_ROW ? made : v)) : made, details)
    if (single) setTypedState(text)
  }
  const typing = (next: string, details: { reason?: string }): void => {
    setTypedState(next)
    if (details.reason === 'input-change') setTypedSinceOpen(true)
    ;(onInputValueChange as ((v: string, d: never) => void) | undefined)?.(next, details as never)
  }
  const opening = (next: boolean, details: { reason?: string }): void => {
    setOwnOpen(next)
    setTypedSinceOpen(next && details.reason === 'input-change')
    if (!next && single) setTypedState(list.textOf(current))
    ;(onOpenChange as ((v: boolean, d: never) => void) | undefined)?.(next, details as never)
  }

  const rowSize = size ?? scope?.size ?? 'md'
  const at = single ? list.values.indexOf(current) : -1
  const selectedIndex = at >= 0 ? at : undefined
  const data = useMemo(
    () =>
      virtual === undefined ? undefined : list.values.map((v) => ({ value: v, label: textOf(v) })),
    // the rows are the data; textOf reads them
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- spike: the rows are the key
    [virtual, list.values],
  )

  return (
    <SdkCombobox
      {...(rest as Omit<SdkRootProps, 'children'>)}
      {...(multiple === true && { multiple: true })}
      {...(data !== undefined && { items: data as never })}
      presentation={multiple === true ? 'popover' : PRESENTATION[present]}
      value={current as never}
      onValueChange={change as never}
      query={typed}
      onQueryChange={typing as never}
      open={isOpen}
      onOpenChange={opening as never}
      filter={false}
      itemToLabel={textOf as never}
      itemToValue={((item: unknown) => valueOf(item, undefined)) as never}
      onHighlight={(_value: unknown, details: { index: number }) => setActive(details.index)}
      autoHighlight={autoHighlight ?? true}
    >
      {multiple === true ? (
        <ComboboxChips
          aria-label={label}
          size={size}
          itemToLabel={list.textOf as (value: never) => string}
          {...(placeholder !== undefined && { placeholder })}
        />
      ) : (
        <ComboboxInput
          aria-label={label}
          size={size}
          {...(placeholder !== undefined && { placeholder })}
        />
      )}
      <ControlScopeProvider value={null}>
        <SdkComboboxContent
          anchor={anchorOf(anchor)}
          sideOffset={4}
          {...(container !== undefined && { container })}
          data-slot="combobox-content"
          className={cn(
            TOP_LAYER,
            comboboxContentVariants(),
            'relative',
            virtual !== undefined && 'overflow-hidden',
          )}
        >
          <ListStatusRow
            status={list.status}
            error={list.error}
            empty={empty}
            hasRows={list.rows.length > 0}
            size={rowSize}
          />
          <SdkComboboxList data-name="option-list" className="outline-none">
            {virtual === undefined ? (
              <Rows rows={list.rows} size={rowSize} />
            ) : (
              <Windowed
                Window={virtual}
                rows={list.rows}
                size={rowSize}
                keep={active >= 0 ? active : selectedIndex}
              />
            )}
          </SdkComboboxList>
        </SdkComboboxContent>
      </ControlScopeProvider>
    </SdkCombobox>
  )
}

/** The text of a value before any list has rendered: a static option's label, else the value. */
function staticText(options: ListSource<unknown>, value: unknown): string {
  if (value === null || value === undefined) return ''
  const option =
    typeof options === 'function'
      ? undefined
      : flatOptions(options).find((candidate) => Object.is(candidate.value, value))
  return option === undefined ? String(value) : optionText(option)
}

function Row({
  row,
  size,
  index,
}: {
  row: ListRow<unknown>
  size: 'sm' | 'md' | 'lg'
  index?: number | undefined
}): ReactNode {
  if (row.kind === 'header') return null
  if (row.kind === 'create') {
    return (
      <SdkComboboxItem
        value={CREATE_ROW as never}
        label={row.text}
        {...(index !== undefined && { index })}
        data-name="option-create"
        className={optionRowVariants({ size })}
      >
        <CreateRowText text={row.text} />
      </SdkComboboxItem>
    )
  }
  const { option } = row
  return (
    <SdkComboboxItem
      value={option.value as never}
      label={optionText(option)}
      disabled={option.disabled ?? false}
      {...(index !== undefined && { index })}
      data-name="option-row"
      className={optionRowVariants({ size })}
    >
      <OptionRowBody
        option={option}
        size={size}
        check={
          <SdkComboboxItemIndicator>
            <CheckMark />
          </SdkComboboxItemIndicator>
        }
      />
    </SdkComboboxItem>
  )
}

/** The rows in UI SDK groups under their headers, every row mounted. */
function Rows({
  rows,
  size,
}: {
  rows: readonly ListRow<unknown>[]
  size: 'sm' | 'md' | 'lg'
}): ReactElement {
  const runs: ReactNode[] = []
  for (let at = 0; at < rows.length; at += 1) {
    const row = rows[at] as ListRow<unknown>
    if (row.kind !== 'header') {
      runs.push(<Row key={row.key} row={row} size={size} />)
      continue
    }
    const members: ReactNode[] = []
    while (rows[at + 1]?.kind === 'option' && (rows[at + 1] as { grouped: boolean }).grouped) {
      at += 1
      const member = rows[at] as ListRow<unknown>
      members.push(<Row key={member.key} row={member} size={size} />)
    }
    runs.push(
      <SdkComboboxGroup key={row.key} data-name="option-group">
        <SdkComboboxGroupLabel className={groupLabelVariants({ size })}>
          {row.label}
        </SdkComboboxGroupLabel>
        {members}
      </SdkComboboxGroup>,
    )
  }
  return <>{runs}</>
}

/** Row heights before measuring: the windowed list positions rows at these. */
const HEIGHTS = { sm: 24, md: 32, lg: 40 } as const

/** Past the threshold only the rows in view mount; UI SDK holds every row as data for the keys. */
function Windowed({
  Window,
  rows,
  size,
  keep,
}: {
  Window: ListVirtual
  rows: readonly ListRow<unknown>[]
  size: 'sm' | 'md' | 'lg'
  keep: number | undefined
}): ReactElement {
  const picks = rows.filter((row) => row.kind !== 'header')
  return (
    <Window
      className="max-h-80"
      count={picks.length}
      estimateSize={() => HEIGHTS[size]}
      getItemKey={(at) => picks[at]?.key ?? at}
      keepIndex={keep}
      revealIndex={keep}
      initialHeight={320}
    >
      {([entry]) =>
        entry === undefined ? null : (
          <Row row={picks[entry.index] as ListRow<unknown>} size={size} index={entry.index} />
        )
      }
    </Window>
  )
}

export type ComboboxInputProps = Omit<
  ComponentProps<typeof SdkComboboxInput>,
  'className' | 'size'
> &
  Layout &
  VariantProps<typeof comboboxInputVariants> & { 'aria-label': string }

/**
 * The input box of a single-value `Combobox`. It must be named with `aria-label`.
 *
 * @example
 * <ComboboxInput aria-label="Country" placeholder="Search" />
 */
export function ComboboxInput({ size, className, ...props }: ComboboxInputProps): ReactElement {
  const scope = useControlScope()
  return (
    <div
      data-name="combobox-box"
      className={cn(comboboxInputVariants({ size: size ?? scope?.size }), className)}
    >
      <SdkComboboxInput {...props} />
    </div>
  )
}

export type ComboboxContentProps = Omit<
  ComponentProps<typeof SdkComboboxContent>,
  'className' | 'children'
> &
  Layout & {
    /** Rendered in place of the list while nothing matches. */
    empty?: ReactNode
    /** Items, or a function from an item to its `ComboboxItem`. */
    children?: ReactNode | ((item: never, index: number) => ReactNode)
  }

/**
 * The popup, in the top layer and anchored to the field. It lists the items that match the input
 * and scrolls inside the room left on screen.
 *
 * @example
 * <ComboboxContent empty="No results">{(item) => <ComboboxItem key={item} value={item}>{item}</ComboboxItem>}</ComboboxContent>
 */
export function ComboboxContent({
  className,
  empty,
  children,
  ...props
}: ComboboxContentProps): ReactElement {
  const combo = useContext(ComboContext)
  const createText = combo?.createText
  const createRow = (
    <ComboboxItem key="create" value={CREATE_ITEM} label={createText ?? ''}>
      <CreateRowText text={createText ?? ''} />
    </ComboboxItem>
  )
  const items = combo?.items
  const rendered =
    typeof children === 'function'
      ? (isFlat(items) ? items.filter((item) => combo?.matches(item) ?? true) : (items ?? [])).map(
          (item, index) => children(item as never, index),
        )
      : children
  return (
    <ControlScopeProvider value={null}>
      <SdkComboboxContent
        {...(combo !== null && { anchor: anchorOf(combo.anchor) })}
        sideOffset={4}
        {...props}
        data-slot="combobox-content"
        className={cn(TOP_LAYER, comboboxContentVariants(), className)}
      >
        {empty !== undefined && (
          <SdkComboboxEmpty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
            {empty}
          </SdkComboboxEmpty>
        )}
        <SdkComboboxList>
          {rendered as ReactNode}
          {createText === undefined ? null : createRow}
        </SdkComboboxList>
      </SdkComboboxContent>
    </ControlScopeProvider>
  )
}

export type ComboboxItemProps = Omit<
  ComponentProps<typeof SdkComboboxItem>,
  'className' | 'value' | 'children'
> & { children?: ReactNode } & Layout &
  VariantProps<typeof comboboxItemVariants> & {
    /** What the value becomes when the item is chosen. */
    value: unknown
  }

/**
 * One option of the parts form, in the option row's box. The selected one carries a check.
 *
 * @example
 * <ComboboxItem value="de">Germany</ComboboxItem>
 */
export function ComboboxItem({
  size,
  className,
  children,
  value,
  ...props
}: ComboboxItemProps): ReactElement {
  return (
    <SdkComboboxItem
      {...props}
      value={value as never}
      data-slot="combobox-item"
      className={cn(comboboxItemVariants({ size }), className)}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <SdkComboboxItemIndicator>
        <CheckMark />
      </SdkComboboxItemIndicator>
    </SdkComboboxItem>
  )
}

export type ComboboxChipsProps = Omit<
  ComponentProps<typeof SdkComboboxChips>,
  'className' | 'children'
> &
  Layout &
  VariantProps<typeof comboboxChipsVariants> & {
    /** Names the input. */
    'aria-label': string
    placeholder?: string
    /** The text of a selected value, for the chip and its remove name. Default `String(value)`. */
    itemToLabel?: (value: never) => string
  }

/**
 * The input box of a `multiple` `Combobox`: the selected values as removable chips, then the input.
 * The remove buttons are named from the message key `common.remove`.
 *
 * @example
 * <Combobox multiple items={tags} value={v} onValueChange={setV}>
 *   <ComboboxChips aria-label="Tags" placeholder="Add a tag" />
 *   <ComboboxContent>...</ComboboxContent>
 * </Combobox>
 */
export function ComboboxChips({
  size,
  className,
  itemToLabel,
  placeholder,
  'aria-label': label,
  ...props
}: ComboboxChipsProps): ReactElement {
  const scope = useControlScope()
  const combo = useContext(ComboContext)
  const text = (value: unknown): string =>
    (itemToLabel as ((v: unknown) => string) | undefined)?.(value) ??
    combo?.label(value) ??
    String(value)
  return (
    <SdkComboboxChips
      {...props}
      data-slot="combobox-chips"
      className={cn(comboboxChipsVariants({ size: size ?? scope?.size }), className)}
    >
      <SdkComboboxValue>
        {(state: { value: unknown }) =>
          (Array.isArray(state.value) ? state.value : []).map((value: unknown) => (
            <ComboboxChip key={text(value)} value={value} label={text(value)} />
          ))
        }
      </SdkComboboxValue>
      <SdkComboboxInput aria-label={label} {...(placeholder !== undefined && { placeholder })} />
    </SdkComboboxChips>
  )
}

export type ComboboxChipProps = Omit<
  ComponentProps<typeof SdkComboboxChip>,
  'className' | 'children' | 'value'
> &
  Layout & {
    /** The selected value this chip shows. */
    value?: unknown
    /** The chip's text, also the name of its remove button. */
    label?: string
  }

/**
 * One selected value of a `multiple` `Combobox`, with a remove button. `ComboboxChips` renders
 * these; use it directly only for a custom chips row.
 *
 * @example
 * <ComboboxChip value="design" label="Design" />
 */
export function ComboboxChip({
  className,
  label = '',
  value,
  ...props
}: ComboboxChipProps): ReactElement {
  const t = useMessages(select, common)
  return (
    <SdkComboboxChip
      {...props}
      value={(value ?? label) as never}
      data-slot="combobox-chip"
      className={cn(comboboxChipVariants(), className)}
    >
      <span className="truncate">{label}</span>
      <SdkComboboxChipRemove
        aria-label={t('common.remove', label)}
        className="relative inline-flex size-4 items-center justify-center rounded-chip text-muted-foreground hover:bg-selected after:absolute after:top-1/2 after:left-1/2 after:size-6 after:-translate-1/2 pointer-coarse:after:size-11"
      >
        <svg viewBox="0 0 16 16" className="size-3" fill="none" aria-hidden="true">
          <path
            d="M4 4l8 8M12 4l-8 8"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
          />
        </svg>
      </SdkComboboxChipRemove>
    </SdkComboboxChip>
  )
}

type SdkAutocompleteProps = ComponentProps<typeof SdkAutocomplete>

export type AutocompleteProps<Item = string> = Omit<
  SdkAutocompleteProps,
  'children' | 'items' | 'value' | 'defaultValue' | 'onValueChange' | 'filter'
> &
  Layout & {
    items?: readonly Item[]
    children?: ReactNode
    /** The text. */
    value?: string
    defaultValue?: string
    onValueChange?: (text: string, details: never) => void
    /** Base UI's inline list; UI SDK always draws a popup, so it is ignored. */
    inline?: boolean
  }

/** The suggestions that match the text, for `AutocompleteContent`. */
const SuggestContext = createContext<{
  items: readonly unknown[]
  anchor: RefObject<HTMLDivElement | null>
} | null>(null)

/**
 * Free text with suggestions on UI SDK: the input keeps what is typed, the popup suggests. It is
 * also the command-palette base. For a value that must come from the list use `Combobox`.
 *
 * @useWhen free text with suggestions, or a command palette
 * @neverWhen the value must be one of the options (Combobox)
 *
 * @example
 * <Autocomplete items={cities} value={q} onValueChange={setQ}>
 *   <AutocompleteInput aria-label="City" />
 *   <AutocompleteContent empty="No suggestions">
 *     {(item) => <AutocompleteItem key={item} value={item}>{item}</AutocompleteItem>}
 *   </AutocompleteContent>
 * </Autocomplete>
 */
export function Autocomplete<Item = string>({
  className,
  children,
  items,
  value,
  defaultValue,
  onValueChange,
  inline: _inline,
  ...props
}: AutocompleteProps<Item>): ReactElement {
  const locale = useLocale()
  const anchor = useRef<HTMLDivElement | null>(null)
  const [own, setOwn] = useState(defaultValue ?? '')
  const text = value ?? own
  const needle = text.trim().toLocaleLowerCase(locale)
  const shown = (items ?? []).filter((item) =>
    String(item).toLocaleLowerCase(locale).includes(needle),
  )
  return (
    <Field slot="autocomplete" table={autocompleteVariants()} className={className} anchor={anchor}>
      <SdkAutocomplete
        {...props}
        value={text}
        onValueChange={
          ((next: string, details: never) => {
            setOwn(next)
            onValueChange?.(next, details)
          }) as never
        }
        filter={false}
      >
        <SuggestContext value={{ items: shown, anchor }}>{children}</SuggestContext>
      </SdkAutocomplete>
    </Field>
  )
}

export type AutocompleteInputProps = Omit<
  ComponentProps<typeof SdkAutocompleteInput>,
  'className' | 'size'
> &
  Layout &
  VariantProps<typeof autocompleteInputVariants> & { 'aria-label': string }

/**
 * The input box of an `Autocomplete`. It must be named with `aria-label`.
 *
 * @example
 * <AutocompleteInput aria-label="City" placeholder="Search" />
 */
export function AutocompleteInput({
  size,
  className,
  ...props
}: AutocompleteInputProps): ReactElement {
  const scope = useControlScope()
  return (
    <div
      data-name="autocomplete-box"
      className={cn(autocompleteInputVariants({ size: size ?? scope?.size }), className)}
    >
      <SdkAutocompleteInput {...props} />
    </div>
  )
}

export type AutocompleteContentProps = Omit<
  ComponentProps<typeof SdkAutocompleteContent>,
  'className' | 'children'
> &
  Layout & {
    empty?: ReactNode
    children?: ReactNode | ((item: never, index: number) => ReactNode)
  }

/**
 * The suggestion popup, in the top layer and anchored to the field.
 *
 * @example
 * <AutocompleteContent empty="No suggestions">{(item) => <AutocompleteItem key={item} value={item}>{item}</AutocompleteItem>}</AutocompleteContent>
 */
export function AutocompleteContent({
  className,
  empty,
  children,
  ...props
}: AutocompleteContentProps): ReactElement {
  const suggest = useContext(SuggestContext)
  const rendered =
    typeof children === 'function'
      ? (suggest?.items ?? []).map((item, index) => children(item as never, index))
      : children
  return (
    <ControlScopeProvider value={null}>
      <SdkAutocompleteContent
        {...(suggest !== null && { anchor: anchorOf(suggest.anchor) })}
        sideOffset={4}
        role="presentation"
        {...props}
        data-slot="autocomplete-content"
        className={cn(TOP_LAYER, autocompleteContentVariants(), className)}
      >
        {empty !== undefined && (
          <SdkAutocompleteEmpty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
            {empty}
          </SdkAutocompleteEmpty>
        )}
        <SdkAutocompleteList>{rendered as ReactNode}</SdkAutocompleteList>
      </SdkAutocompleteContent>
    </ControlScopeProvider>
  )
}

export type AutocompleteItemProps = Omit<ComponentProps<typeof SdkAutocompleteItem>, 'className'> &
  Layout

/**
 * One suggestion.
 *
 * @example
 * <AutocompleteItem value="Berlin">Berlin</AutocompleteItem>
 */
export function AutocompleteItem({ className, ...props }: AutocompleteItemProps): ReactElement {
  return (
    <SdkAutocompleteItem
      {...props}
      data-slot="autocomplete-item"
      className={cn(autocompleteItemVariants(), className)}
    />
  )
}
