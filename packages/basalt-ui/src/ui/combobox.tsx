import { Autocomplete as BaseAutocomplete } from '@base-ui/react/autocomplete'
import { Combobox as BaseCombobox } from '@base-ui/react/combobox'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { Fragment, createContext, useCallback, useContext, useRef, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { Chevron } from '../core/chevron'
import { cn } from '../core/cn'
import { scopeClass, useControlScope } from '../core/control-scope'
import { select } from '../core/messages/select'
import { useLocale } from '../core/use-locale'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { OptionListBody, dropEscapeClear, useListRoot } from '../core/list/engine'
import { AnchorContext, PopupFrame, useDismissRef } from '../core/list/popup'
import { CheckMark, CreateRowText } from '../core/list/option-row'
import { Avatar } from './avatar'
import type { IconComponent } from '../core/ports'
import { ListSheet } from './list-sheet'
import {
  OverlayProvider,
  SHEET_LIST_CLASS,
  SHEET_POSITIONER,
  SHEET_POSITIONER_CLASS,
  useOverlay,
  useOverlayRoot,
} from './overlay-presenter'
import type { OverlayPresent } from './overlay-presenter'
import type { EscapeDetails, ListVirtual } from '../core/list/engine'
import type { ListOption, ListSource } from '../core/list/options'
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
 * `option-group-label`, `option-create`, `option-status`), and with `trigger="button"`
 * `combobox-trigger` and `combobox-footer`; those are not parts.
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

function Field({
  slot,
  table,
  className,
  children,
}: {
  slot: string
  table: string
  className: string | undefined
  children: ReactNode
}): ReactElement {
  const dismiss = useDismissRef()
  const scope = useControlScope()
  const anchor = useRef<HTMLDivElement | null>(null)
  const ref = useCallback(
    (node: HTMLDivElement | null) => {
      anchor.current = node
      return dismiss(node)
    },
    [dismiss],
  )
  return (
    <div data-slot={slot} className={cn(table, scopeClass(scope), className)} ref={ref}>
      <AnchorContext value={anchor}>{children}</AnchorContext>
    </div>
  )
}

/** The parts form: `items` and composed `ComboboxInput` (or `ComboboxChips`) and `ComboboxContent`. */
export type ComboboxPartsProps<Value = string, Multiple extends boolean | undefined = false> = Omit<
  BaseCombobox.Root.Props<Value, Multiple>,
  'children'
> &
  Layout & {
    options?: never
    children?: ReactNode
    trigger?: never
    present?: OverlayPresent
    /**
     * Makes the combobox creatable. When the trimmed text typed matches no item's label (ignoring
     * case), the popup ends with a `Create "<text>"` row; choosing it calls `onCreate(text)`, adds the
     * returned value to the items and selects it. In this form it needs a flat `items` array; the
     * `options` form is creatable with groups and a loader too. The text of the row is the message
     * key `combobox.create`.
     */
    onCreate?: (text: string) => Value
    /**
     * Keeps the value when Escape is pressed on the closed list. Base UI clears it there (every
     * value of a `multiple` one); with this set Escape leaves the value and the typed text, and it
     * reaches a parent such as a Peek, which can then close. Chip removal still removes a value.
     */
    keepOnEscape?: boolean | undefined
  }

/**
 * The options form: the input (chips with `multiple`) and the list are built from `options`, a
 * static array of options and groups or a loader. The value is an option's `value`.
 */
export type ComboboxOptionsProps<
  Value = string,
  Multiple extends boolean | undefined = false,
> = Omit<
  BaseCombobox.Root.Props<Value, Multiple>,
  | 'children'
  | 'items'
  | 'filter'
  | 'filteredItems'
  | 'itemToStringLabel'
  | 'itemToStringValue'
  | 'virtualized'
  | 'limit'
  | 'inline'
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
     * force one. A `multiple` combobox with chips keeps the popup: they are the field a person types in.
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
    /** Where the popup renders. Default `document.body`. */
    container?: BaseCombobox.Portal.Props['container']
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
    /** As on the parts form: Escape on the closed list keeps the value and reaches a parent. */
    keepOnEscape?: boolean | undefined
    /** A row's trailing part, after its hint: a state dot and its word (`Status`), a shortcut. */
    trailing?: ((option: ListOption<Value>) => ReactNode) | undefined
    items?: never
    children?: never
  } & (
    | {
        /** The control that opens the list: the text input (`field`, the default) or a button. */
        trigger?: 'field' | undefined
        renderValue?: never
        footer?: never
      }
    | {
        /**
         * A button that shows the chosen option's icon or avatar and label (`placeholder` while
         * nothing is chosen) and opens the list with the search field on top: a popup from 840 px,
         * a bottom sheet on a phone, with `multiple` too.
         */
        trigger: 'button'
        /** What the button shows for the chosen options, in place of the icon and labels. */
        renderValue?: ((selected: readonly ListOption<Value>[]) => ReactNode) | undefined
        /** One action fixed under the list, outside its scroll area. It selects nothing. */
        footer?: ComboboxFooter | undefined
      }
  )

/** The fixed last row of a button-triggered `Combobox`: an action, never a value. */
export type ComboboxFooter = {
  label: string
  icon?: IconComponent | undefined
  /** The list stays open; control `open` to close it. */
  onSelect: () => void
}

/** `Combobox` takes its choices as `options` (input and list built for you) or as parts. */
export type ComboboxProps<Value = string, Multiple extends boolean | undefined = false> =
  | ComboboxPartsProps<Value, Multiple>
  | ComboboxOptionsProps<Value, Multiple>

/**
 * True when `items` is a flat list. Base UI reads a list as groups when its first item has an
 * `items` array (`isGroupedItems`), so this asks the same question.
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

/** The row a creatable combobox appends to its items for the typed text; never a selected value. */
const CREATE_ITEM = Object.freeze({ create: true })

/** The typed text while the create row shows, for `ComboboxContent` to name the row. */
const CreateContext = createContext<string | undefined>(undefined)

function labelOf(item: unknown, toLabel: ((item: never) => string) | undefined): string {
  if (toLabel !== undefined) return toLabel(item as never)
  if (typeof item === 'object' && item !== null && 'label' in item) return String(item.label)
  return String(item)
}

type CreatableRootProps = Omit<
  ComboboxPartsProps<unknown, boolean | undefined>,
  'className' | 'onCreate'
> & {
  items: readonly unknown[]
  onCreate: (text: string) => unknown
}

/**
 * Base UI has no creatable mode, so the wrapper composes one: it owns the typed text, the created
 * values and the selection, and appends the create row to the items while it applies. Choosing the
 * row arrives as a value change carrying `CREATE_ITEM`, which is swapped for the created value.
 */
function CreatableRoot({
  items,
  onCreate,
  keepOnEscape,
  multiple,
  value,
  defaultValue,
  onValueChange,
  inputValue,
  defaultInputValue,
  onInputValueChange,
  itemToStringLabel,
  filter,
  autoHighlight,
  locale: ownLocale,
  children,
  isItemEqualToValue,
  ...props
}: CreatableRootProps): ReactElement {
  const appLocale = useLocale()
  const locale = ownLocale ?? appLocale
  const matcher = BaseCombobox.useFilter({ locale })
  const [created, setCreated] = useState<readonly unknown[]>([])
  const [inner, setInner] = useState<unknown>(defaultValue ?? (multiple === true ? [] : null))
  const current = value !== undefined ? value : inner
  const [typedState, setTypedState] = useState<string>(
    String(
      inputValue ??
        defaultInputValue ??
        (multiple === true || current === null ? '' : labelOf(current, itemToStringLabel)),
    ),
  )
  const typed = inputValue !== undefined ? String(inputValue) : typedState
  const text = typed.trim()
  // A caller may add a created value to `items` itself; it is listed once.
  const known = [
    ...items,
    ...created.filter(
      (made) =>
        !items.some(
          (item) => Object.is(item, made) || isItemEqualToValue?.(item as never, made as never),
        ),
    ),
  ]
  const taken = known.some(
    (item) => labelOf(item, itemToStringLabel).toLowerCase() === text.toLowerCase(),
  )
  const showCreate = text !== '' && !taken
  const toLabel = (item: unknown): string =>
    item === CREATE_ITEM ? text : labelOf(item, itemToStringLabel)

  const commit = (next: unknown, details: never): void => {
    setInner(next)
    ;(onValueChange as ((v: unknown, d: never) => void) | undefined)?.(next, details)
  }
  const change = (next: unknown, details: never): void => {
    if (dropEscapeClear(details, keepOnEscape)) return
    const picked = Array.isArray(next) ? next.includes(CREATE_ITEM) : next === CREATE_ITEM
    if (!picked) return commit(next, details)
    const made = onCreate(text)
    setCreated([...created, made])
    setTypedState('')
    commit(Array.isArray(next) ? next.map((v) => (v === CREATE_ITEM ? made : v)) : made, details)
  }
  const typing = (next: string, details: never): void => {
    if (dropEscapeClear(details, keepOnEscape)) return
    setTypedState(next)
    ;(onInputValueChange as ((v: string, d: never) => void) | undefined)?.(next, details)
  }
  const matches = (item: unknown, query: string, toString?: (item: unknown) => string): boolean => {
    if (item === CREATE_ITEM) return true
    return (filter ?? matcher.contains)(item, query, toString)
  }

  return (
    <BaseCombobox.Root<unknown, boolean | undefined>
      {...props}
      {...(isItemEqualToValue !== undefined && { isItemEqualToValue })}
      locale={locale}
      multiple={multiple}
      items={showCreate ? [...known, CREATE_ITEM] : known}
      value={current}
      onValueChange={change as never}
      inputValue={typed}
      onInputValueChange={typing as never}
      itemToStringLabel={toLabel}
      filter={filter === null ? null : matches}
      autoHighlight={autoHighlight ?? true}
    >
      <CreateContext value={showCreate ? text : undefined}>{children}</CreateContext>
    </BaseCombobox.Root>
  )
}

/**
 * The change handlers of a plain root with Base UI's Escape clear dropped (`keepOnEscape`). The
 * creatable root drops it itself, before it commits its own state.
 */
function keepEscapeHandlers(parts: { onValueChange?: unknown; onInputValueChange?: unknown }) {
  const { onValueChange, onInputValueChange } = parts
  return {
    onValueChange: (next: unknown, details: EscapeDetails): void => {
      if (dropEscapeClear(details, true)) return
      ;(onValueChange as ((v: unknown, d: EscapeDetails) => void) | undefined)?.(next, details)
    },
    onInputValueChange: (next: string, details: EscapeDetails): void => {
      if (dropEscapeClear(details, true)) return
      ;(onInputValueChange as ((v: string, d: EscapeDetails) => void) | undefined)?.(next, details)
    },
  }
}

/**
 * A searchable select on Base UI. Which job, which part: fewer than 10 known values, `Select`;
 * search, async, multi or 50+ options, `Combobox`; free text with suggestions, `Autocomplete`.
 *
 * Give `options` (options and groups, or a loader) and the input and the list are built: the rows
 * are the one option row `Select` and the command palette draw (icon or avatar, label,
 * description, hint, check), groups get a header, a loader shows loading, empty and error rows and
 * drops a late answer, and past 100 rows a `virtual` port (`VirtualList`) windows the list with
 * the keyboard intact. Or pass
 * `items` and compose `ComboboxInput` and `ComboboxContent`. `multiple` selects several as chips.
 * The hidden close buttons are named from the message key `common.dismiss`. Works with no
 * provider and joins a Base UI `Field` when wrapped in one. With `trigger="button"` the control is
 * a button and the search field sits in the list; rows take a `trailing` part, and `footer` is one
 * action fixed under them. `onCreate` makes it creatable (a tag
 * input): typed text that matches no option ends the list with a `Create "<text>"` row.
 *
 * @useWhen search, async or multi-select, or 50 or more options
 * @neverWhen fewer than 10 known values (Select) or free text (Autocomplete)
 * @instead Select, Input
 *
 * @example
 * <Combobox aria-label="Owner" options={[{ label: 'Team', options: people }]} value={v} onValueChange={setV} />
 * <Combobox aria-label="Repo" options={(q, { signal }) => searchRepos(q, signal)} placeholder="Search" />
 * <Combobox aria-label="For" trigger="button" multiple options={products} value={v} onValueChange={setV} trailing={(o) => <Status tone="good">{stateOf(o)}</Status>} />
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
  const { present, open, defaultOpen, onOpenChange } = props
  const appLocale = useLocale()
  const presenter = useOverlayRoot<
    Parameters<
      NonNullable<BaseCombobox.Root.Props<unknown, boolean | undefined>['onOpenChange']>
    >[1]
  >({
    present: props.multiple === true && props.trigger !== 'button' ? 'popup' : present,
    open,
    defaultOpen,
    onOpenChange: onOpenChange as never,
  })
  // the presenter owns the open state: it is the root's `open` from here on
  const opened = { ...presenter.root } as { open: boolean; onOpenChange: never }
  if (props.options !== undefined) {
    const { className, present: _present, defaultOpen: _default, keepOnEscape, ...rest } = props
    return (
      <Field slot="combobox" table={comboboxVariants()} className={className}>
        <OverlayProvider value={presenter.overlay}>
          <OptionsCombobox
            locale={appLocale}
            {...(rest as unknown as OptionsComboboxProps)}
            {...opened}
            keepOnEscape={keepOnEscape}
            options={props.options as ListSource<unknown>}
          />
        </OverlayProvider>
      </Field>
    )
  }
  const {
    className,
    children,
    onCreate,
    present: _present,
    defaultOpen: _default,
    keepOnEscape,
    ...parts
  } = props
  return (
    <Field slot="combobox" table={comboboxVariants()} className={className}>
      <OverlayProvider value={presenter.overlay}>
        {onCreate !== undefined && isFlat(parts.items) ? (
          <CreatableRoot
            {...(parts as unknown as Omit<CreatableRootProps, 'items' | 'onCreate' | 'children'>)}
            {...opened}
            items={parts.items}
            onCreate={onCreate}
            keepOnEscape={keepOnEscape}
          >
            {children}
          </CreatableRoot>
        ) : (
          <BaseCombobox.Root<Value, Multiple>
            locale={appLocale}
            {...parts}
            {...opened}
            {...(keepOnEscape === true && keepEscapeHandlers(parts))}
          >
            {children}
          </BaseCombobox.Root>
        )}
      </OverlayProvider>
    </Field>
  )
}

type OptionsComboboxProps = Omit<
  ComboboxOptionsProps<unknown, boolean | undefined>,
  'className' | 'options'
> & { options: ListSource<unknown> }

/**
 * The options form: `useListRoot` owns the selection, the text and the open state, and hands Base
 * UI the exact rows the body draws.
 */
function OptionsCombobox({
  options,
  rank = defaultRank,
  onCreate,
  empty,
  trailing,
  trigger,
  renderValue,
  footer,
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
  onItemHighlighted,
  autoHighlight,
  keepOnEscape,
  virtual: port,
  ...rest
}: OptionsComboboxProps): ReactElement {
  const scope = useControlScope()
  const { list, highlight, selectedIndex, virtual, root } = useListRoot({
    options,
    rank,
    onCreate,
    multiple,
    value,
    defaultValue,
    onValueChange,
    inputValue,
    defaultInputValue,
    onInputValueChange,
    open,
    defaultOpen,
    onOpenChange,
    onItemHighlighted,
    keepOnEscape,
    virtual: port,
  })
  const sheet = useOverlay()
  const rows = (
    <OptionListBody
      list={list}
      size={size ?? scope?.size ?? 'md'}
      kind="combobox"
      highlight={highlight}
      virtual={virtual}
      empty={empty}
      selectedIndex={selectedIndex}
      {...(trailing !== undefined && { trailing })}
    />
  )
  const button = trigger === 'button'
  // the button form scrolls the rows alone: the search field above and the footer below stay put
  const body = button ? (
    <>
      <div
        className={cn(
          'relative flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain',
          virtual !== undefined && 'overflow-hidden',
        )}
      >
        {rows}
      </div>
      {footer !== undefined && <FooterRow footer={footer} />}
    </>
  ) : (
    rows
  )
  return (
    <BaseCombobox.Root<unknown, boolean | undefined>
      {...(rest as Omit<BaseCombobox.Root.Props<unknown, boolean | undefined>, 'items'>)}
      {...root}
      autoHighlight={autoHighlight ?? true}
    >
      {button ? (
        <PickerTrigger
          aria-label={label}
          size={size}
          placeholder={placeholder}
          selected={(value) =>
            (Array.isArray(value) ? value : [value])
              .filter((one) => one !== null && one !== undefined)
              .map((one) => list.find(one) ?? { value: one, label: list.textOf(one) })
          }
          renderValue={renderValue}
        />
      ) : multiple === true ? (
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
      {sheet?.sheet === true ? (
        <SearchSheet
          label={label}
          className={cn('relative', (button || virtual !== undefined) && 'overflow-hidden')}
        >
          {body}
        </SearchSheet>
      ) : (
        <PopupFrame
          kind="combobox"
          slot="combobox-content"
          className={cn(
            comboboxContentVariants(),
            'relative',
            virtual !== undefined && 'overflow-hidden',
            button &&
              'flex max-h-[min(var(--available-height),28rem)] min-w-[max(var(--anchor-width),18rem)] flex-col overflow-hidden',
          )}
          container={container}
          {...(button && label !== undefined && { popupProps: { 'aria-label': label } })}
        >
          {button && <SearchField label={label} />}
          {body}
        </PopupFrame>
      )}
    </BaseCombobox.Root>
  )
}

/** The search field at the top of an open list; like `Input` it keeps the density's height. */
function SearchField({ label }: { label: string | undefined }): ReactElement {
  const t = useMessages(select, common)
  return (
    <BaseCombobox.Input
      aria-label={label ?? t('common.search')}
      data-slot="select-search"
      placeholder={t('common.search')}
      className="mb-1 h-ctl w-full shrink-0 rounded-chip border border-input bg-field px-2 text-sm text-foreground focus-ring placeholder:text-faint"
    />
  )
}

/** The button of the button form: the chosen options, then a chevron. */
function PickerTrigger<Value>({
  'aria-label': label,
  size,
  placeholder,
  selected,
  renderValue,
}: {
  'aria-label': string
  size: VariantProps<typeof comboboxInputVariants>['size']
  placeholder: string | undefined
  selected: (value: unknown) => readonly ListOption<Value>[]
  renderValue: ((selected: readonly ListOption<Value>[]) => ReactNode) | undefined
}): ReactElement {
  const scope = useControlScope()
  return (
    <BaseCombobox.Trigger
      data-slot="combobox-trigger"
      aria-label={label}
      className={cn(
        comboboxInputVariants({ size: size ?? scope?.size }),
        'relative justify-between text-left focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11',
      )}
    >
      <BaseCombobox.Value>
        {(value: unknown) => {
          const options = selected(value)
          return (
            <span className="flex min-w-0 flex-1 items-center gap-2">
              {renderValue !== undefined ? (
                renderValue(options)
              ) : options.length === 0 ? (
                <span className="truncate text-faint">{placeholder}</span>
              ) : (
                <ChosenOptions options={options} />
              )}
            </span>
          )
        }}
      </BaseCombobox.Value>
      <Chevron />
    </BaseCombobox.Trigger>
  )
}

/** One choice wears its avatar or icon; several are their labels in a row. */
function ChosenOptions<Value>({
  options,
}: {
  options: readonly ListOption<Value>[]
}): ReactElement {
  const only = options.length === 1 ? options[0] : undefined
  const Icon = only?.icon
  return (
    <>
      {only?.avatar !== undefined ? (
        <Avatar
          name={only.avatar.name}
          {...(only.avatar.src !== undefined && { src: only.avatar.src })}
          {...(only.avatar.icon !== undefined && { icon: only.avatar.icon })}
          size="xs"
          aria-hidden="true"
        />
      ) : (
        Icon !== undefined && (
          <Icon className="size-icon shrink-0 text-muted-foreground" aria-hidden="true" />
        )
      )}
      <span className="truncate">
        {options.map((option, at) => (
          <Fragment key={String(option.value)}>
            {at > 0 && ', '}
            {option.label}
          </Fragment>
        ))}
      </span>
    </>
  )
}

/** The fixed action under a button picker's list. */
function FooterRow({ footer }: { footer: ComboboxFooter }): ReactElement {
  const { icon: Icon, label, onSelect } = footer
  return (
    <div data-slot="combobox-footer" className="mt-1 shrink-0 border-t border-border pt-1">
      <button
        type="button"
        onClick={onSelect}
        className="flex min-h-ctl w-full items-center gap-2 rounded-chip px-2 py-1 text-left text-sm focus-ring hover:bg-accent pointer-coarse:min-h-11"
      >
        {Icon !== undefined && (
          <Icon className="size-icon shrink-0 text-muted-foreground" aria-hidden="true" />
        )}
        <span className="min-w-0 flex-1 truncate">{label}</span>
      </button>
    </div>
  )
}

/**
 * The sheet a phone opens a single-value combobox in: the search field at the top, the list
 * scrolling under it. The field on the page is only the button that opens it.
 */
function SearchSheet({
  label,
  className,
  children,
}: {
  label?: string | undefined
  className?: string
  children: ReactNode
}): ReactElement {
  const t = useMessages(select, common)
  const dismiss = useDismissRef()
  return (
    <ListSheet
      height="tall"
      portal={BaseCombobox.Portal}
      name={{ 'aria-label': label ?? t('common.search') }}
    >
      <BaseCombobox.Positioner
        style={SHEET_POSITIONER}
        className={SHEET_POSITIONER_CLASS}
        ref={dismiss}
      >
        <BaseCombobox.Popup
          aria-label={label ?? t('common.search')}
          data-slot="combobox-content"
          className={cn(SHEET_LIST_CLASS, className)}
        >
          <SearchField label={label} />
          {children}
        </BaseCombobox.Popup>
      </BaseCombobox.Positioner>
    </ListSheet>
  )
}

export type ComboboxInputProps = Omit<BaseCombobox.Input.Props, 'className' | 'size'> &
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
  const overlay = useOverlay()
  if (overlay?.sheet === true) {
    // on a phone the field is a button that opens the sheet; the search field lives in the sheet
    const { 'aria-label': label, placeholder } = props
    return (
      <BaseCombobox.Trigger
        data-slot="combobox-input"
        aria-label={label}
        className={cn(
          comboboxInputVariants({ size: size ?? scope?.size }),
          'justify-between text-left focus-ring data-placeholder:text-faint',
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">
          <BaseCombobox.Value {...(placeholder !== undefined && { placeholder })} />
        </span>
        <Chevron />
      </BaseCombobox.Trigger>
    )
  }
  return (
    <BaseCombobox.InputGroup
      data-slot="combobox-input"
      className={cn(comboboxInputVariants({ size: size ?? scope?.size }), className)}
    >
      <BaseCombobox.Input {...props} />
    </BaseCombobox.InputGroup>
  )
}

export type ComboboxContentProps = Omit<BaseCombobox.Popup.Props, 'className' | 'children'> &
  Layout & {
    /** Rendered in place of the list while nothing matches. */
    empty?: ReactNode
    /** Where the popup renders. Default `document.body`. */
    container?: BaseCombobox.Portal.Props['container']
    /** Items, or a function from an item to its `ComboboxItem`. */
    children?: ReactNode | ((item: never, index: number) => ReactNode)
  }

/**
 * The popup, portalled and anchored to the field. It lists the items that match the input and
 * scrolls inside the room left on screen.
 *
 * @example
 * <ComboboxContent empty="No results">{(item) => <ComboboxItem key={item} value={item}>{item}</ComboboxItem>}</ComboboxContent>
 */
export function ComboboxContent({
  className,
  empty,
  container,
  children,
  ...props
}: ComboboxContentProps): ReactElement {
  const createText = useContext(CreateContext)
  const createRow = (
    <ComboboxItem key="create" value={CREATE_ITEM}>
      <CreateRowText text={createText ?? ''} />
    </ComboboxItem>
  )
  const list =
    createText === undefined ? (
      children
    ) : typeof children === 'function' ? (
      (item: never, index: number): ReactNode =>
        (item as unknown) === CREATE_ITEM ? createRow : children(item, index)
    ) : (
      <>
        {children}
        {createRow}
      </>
    )
  const overlay = useOverlay()
  if (overlay?.sheet === true) {
    return (
      <SearchSheet label={props['aria-label']}>
        {empty !== undefined && (
          <BaseCombobox.Empty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
            {empty}
          </BaseCombobox.Empty>
        )}
        <BaseCombobox.List>{list as ReactNode}</BaseCombobox.List>
      </SearchSheet>
    )
  }
  return (
    <PopupFrame
      kind="combobox"
      slot="combobox-content"
      className={cn(comboboxContentVariants(), className)}
      container={container}
      popupProps={props}
    >
      {empty !== undefined && (
        <BaseCombobox.Empty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
          {empty}
        </BaseCombobox.Empty>
      )}
      <BaseCombobox.List>{list as ReactNode}</BaseCombobox.List>
    </PopupFrame>
  )
}

export type ComboboxItemProps = Omit<BaseCombobox.Item.Props, 'className'> &
  Layout &
  VariantProps<typeof comboboxItemVariants>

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
  ...props
}: ComboboxItemProps): ReactElement {
  return (
    <BaseCombobox.Item
      {...props}
      data-slot="combobox-item"
      className={cn(comboboxItemVariants({ size }), className)}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <BaseCombobox.ItemIndicator render={<CheckMark />} />
    </BaseCombobox.Item>
  )
}

export type ComboboxChipsProps = Omit<BaseCombobox.Chips.Props, 'className' | 'children'> &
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
  const text = (value: unknown): string =>
    (itemToLabel as ((v: unknown) => string) | undefined)?.(value) ?? String(value)
  return (
    <BaseCombobox.Chips
      {...props}
      data-slot="combobox-chips"
      className={cn(comboboxChipsVariants({ size: size ?? scope?.size }), className)}
    >
      <BaseCombobox.Value>
        {(values: readonly unknown[]) => (
          <>
            {values.map((value) => (
              <ComboboxChip key={text(value)} label={text(value)} />
            ))}
            <BaseCombobox.Input
              aria-label={label}
              {...(placeholder !== undefined && { placeholder })}
            />
          </>
        )}
      </BaseCombobox.Value>
    </BaseCombobox.Chips>
  )
}

export type ComboboxChipProps = Omit<BaseCombobox.Chip.Props, 'className' | 'children'> &
  Layout & {
    /** The chip's text, also the name of its remove button. */
    label?: string
  }

/**
 * One selected value of a `multiple` `Combobox`, with a remove button. `ComboboxChips` renders
 * these; use it directly only for a custom chips row.
 *
 * @example
 * <ComboboxChip label="Design" />
 */
export function ComboboxChip({ className, label = '', ...props }: ComboboxChipProps): ReactElement {
  const t = useMessages(select, common)
  return (
    <BaseCombobox.Chip
      {...props}
      data-slot="combobox-chip"
      className={cn(comboboxChipVariants(), className)}
    >
      <span className="truncate">{label}</span>
      <BaseCombobox.ChipRemove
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
      </BaseCombobox.ChipRemove>
    </BaseCombobox.Chip>
  )
}

export type AutocompleteProps<Item = string> = Omit<
  BaseAutocomplete.Root.Props<Item>,
  'children' | 'items'
> &
  Layout & { items?: readonly Item[]; children?: ReactNode }

/**
 * Free text with suggestions on Base UI: the input keeps what is typed, the popup suggests. It is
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
  ...props
}: AutocompleteProps<Item>): ReactElement {
  const locale = useLocale()
  return (
    <Field slot="autocomplete" table={autocompleteVariants()} className={className}>
      <BaseAutocomplete.Root<Item>
        locale={locale}
        {...props}
        {...(items !== undefined && { items })}
      >
        {children}
      </BaseAutocomplete.Root>
    </Field>
  )
}

export type AutocompleteInputProps = Omit<BaseCombobox.Input.Props, 'className' | 'size'> &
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
    <BaseAutocomplete.InputGroup
      data-slot="autocomplete-input"
      className={cn(autocompleteInputVariants({ size: size ?? scope?.size }), className)}
    >
      <BaseAutocomplete.Input {...props} />
    </BaseAutocomplete.InputGroup>
  )
}

export type AutocompleteContentProps = Omit<
  BaseAutocomplete.Popup.Props,
  'className' | 'children'
> &
  Layout & {
    empty?: ReactNode
    container?: BaseAutocomplete.Portal.Props['container']
    children?: ReactNode | ((item: never, index: number) => ReactNode)
  }

/**
 * The suggestion popup, portalled and anchored to the field.
 *
 * @example
 * <AutocompleteContent empty="No suggestions">{(item) => <AutocompleteItem key={item} value={item}>{item}</AutocompleteItem>}</AutocompleteContent>
 */
export function AutocompleteContent({
  className,
  empty,
  container,
  children,
  ...props
}: AutocompleteContentProps): ReactElement {
  return (
    <PopupFrame
      kind="autocomplete"
      slot="autocomplete-content"
      className={cn(autocompleteContentVariants(), className)}
      container={container}
      popupProps={{ role: 'presentation', ...props }}
    >
      {empty !== undefined && (
        <BaseAutocomplete.Empty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
          {empty}
        </BaseAutocomplete.Empty>
      )}
      <BaseAutocomplete.List>{children as ReactNode}</BaseAutocomplete.List>
    </PopupFrame>
  )
}

export type AutocompleteItemProps = Omit<BaseAutocomplete.Item.Props, 'className'> & Layout

/**
 * One suggestion.
 *
 * @example
 * <AutocompleteItem value="Berlin">Berlin</AutocompleteItem>
 */
export function AutocompleteItem({ className, ...props }: AutocompleteItemProps): ReactElement {
  return (
    <BaseAutocomplete.Item
      {...props}
      data-slot="autocomplete-item"
      className={cn(autocompleteItemVariants(), className)}
    />
  )
}
