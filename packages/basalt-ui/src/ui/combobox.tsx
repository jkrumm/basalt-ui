import {
  Autocomplete as SdkAutocomplete,
  AutocompleteEmpty,
  AutocompleteInput as SdkAutocompleteInput,
  AutocompleteItem as SdkAutocompleteItem,
  AutocompleteList,
  createAutocompleteController,
} from '@ui-sdk/react/autocomplete'
import {
  ComboboxChip as SdkComboboxChip,
  ComboboxChipRemove,
  ComboboxChips as SdkComboboxChips,
  ComboboxContent as SdkComboboxContent,
  ComboboxEmpty,
  ComboboxInput as SdkComboboxInput,
  ComboboxItem as SdkComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxTrigger,
} from '@ui-sdk/react/combobox'
import type { ComboboxProps as SdkRootProps } from '@ui-sdk/react/combobox'
import type { AutocompleteProps as SdkSuggestProps } from '@ui-sdk/react/autocomplete'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { Fragment, createContext, useContext, useRef, useState, use } from 'react'
import type { ComponentProps, ContextType, ReactElement, ReactNode, Ref, RefObject } from 'react'
import { Chevron } from '../core/chevron'
import { cn } from '../core/cn'
import { scopeClass, useControlScope } from '../core/control-scope'
import { select } from '../core/messages/select'
import { useLocale } from '../core/use-locale'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { OptionListBody, useListRoot } from '../core/list/engine'
import { itemKey } from '../core/list/item-key'
import {
  PopupFrame,
  inFlow,
  mergeRefs,
  ListCombobox,
  ListController,
  useCloseOnEscape,
  pressHighlighted,
  SuggestController,
} from '../core/list/popup'
import { CheckMark, CreateRowText } from '../core/list/option-row'
import { Avatar } from './avatar'
import type { IconComponent } from '../core/ports'
import { ownInput, useFieldBridge, useFieldBridgeRoot, wrappedInput } from './field-bridge'
import { ListSheet } from './list-sheet'
import { inheritPopupSizes } from './popup-size-vars'
import { OverlayProvider, SHEET_LIST_CLASS, useOverlay, useOverlayRoot } from './overlay-presenter'
import type { OverlayPresent } from './overlay-presenter'
import type { ListVirtual } from '../core/list/engine'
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
  'flex w-full min-w-0 items-center gap-2 rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-focus-visible:outline-solid data-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50 has-[input[data-invalid]]:border-bad has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 [&_input]:-my-px [&_input]:min-w-0 [&_input]:flex-1 [&_input]:scroll-my-1.5 [&_input]:self-stretch [&_input]:bg-transparent [&_input]:outline-none [&_input]:placeholder:text-faint',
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
  'max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width) flex-col overflow-hidden rounded-ctrl border border-border bg-popover p-1 shadow-overlay outline-none open:flex',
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
  'flex w-full min-w-0 flex-wrap items-center gap-1 rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-focus-visible:outline-solid data-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50 has-[input[data-invalid]]:border-bad has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 [&_input]:min-h-6 [&_input]:min-w-16 [&_input]:flex-1 [&_input]:scroll-my-1.5 [&_input]:bg-transparent [&_input]:outline-none [&_input]:placeholder:text-faint',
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
  'flex w-full min-w-0 items-center gap-2 rounded-ctrl border border-input bg-field text-foreground transition-colors has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand has-focus-visible:outline-solid data-invalid:border-bad data-disabled:cursor-not-allowed data-disabled:opacity-50 has-[input[data-invalid]]:border-bad has-[input:disabled]:cursor-not-allowed has-[input:disabled]:opacity-50 [&_input]:-my-px [&_input]:min-w-0 [&_input]:flex-1 [&_input]:scroll-my-1.5 [&_input]:self-stretch [&_input]:bg-transparent [&_input]:outline-none [&_input]:placeholder:text-faint',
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
  'max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width) flex-col overflow-hidden rounded-ctrl border border-border bg-popover p-1 shadow-overlay outline-none open:flex',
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
 * Each part's `data-name` to the `data-slot` UI SDK gives its element. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`. The `options` form names its rows in `data-name` too (`option-row`,
 * `option-group`, `option-group-label`, `option-create`); `option-status`, and with
 * `trigger="button"` `combobox-trigger` and `combobox-footer`, are not parts.
 */
export const comboboxParts = {
  combobox: 'combobox',
  'combobox-input': 'combobox-input',
  'combobox-content': 'combobox-content',
  'combobox-item': 'combobox-item',
  'combobox-chips': 'combobox-chips',
  'combobox-chip': 'combobox-chip',
  autocomplete: 'autocomplete',
  'autocomplete-input': 'autocomplete-input',
  'autocomplete-content': 'autocomplete-content',
  'autocomplete-item': 'autocomplete-item',
} as const

// Before the first UI SDK popup of the page registers them.
inheritPopupSizes()

type Layout = {
  /** Layout only (`w-full`, `w-64`, `flex-1`). Height belongs to `size`. */
  className?: string
}

/** What the value callbacks report: UI SDK's details, `reason`, `cancel()` and `canceled`. */
export type ComboboxChangeDetails = Parameters<NonNullable<SdkRootProps['onValueChange']>>[1]
/** What `onOpenChange` reports: the same shape, with its own reasons. */
export type ComboboxOpenChangeDetails = Parameters<NonNullable<SdkRootProps['onOpenChange']>>[1]

/** The root's value: one, or a list with `multiple`. */
type ComboboxValue<Value, Multiple> = Multiple extends true ? Value[] : Value

type ComboboxRootProps<Value, Multiple extends boolean | undefined> = {
  value?: ComboboxValue<Value, Multiple> | null | undefined
  defaultValue?: ComboboxValue<Value, Multiple> | null | undefined
  onValueChange?:
    | ((
        value: ComboboxValue<Value, Multiple> | (Multiple extends true ? never : null),
        details: ComboboxChangeDetails,
      ) => void)
    | undefined
  /** The typed text. */
  inputValue?: string | undefined
  defaultInputValue?: string | undefined
  onInputValueChange?: ((text: string, details: ComboboxChangeDetails) => void) | undefined
  open?: boolean | undefined
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean, details: ComboboxOpenChangeDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** The highlighted value and its index among the visible items. */
  onItemHighlighted?:
    | ((value: Value | null, details: { index: number; event?: Event | undefined }) => void)
    | undefined
  multiple?: Multiple | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  required?: boolean | undefined
  name?: string | undefined
  /** The id of a form the value submits with, when the field sits outside it. */
  form?: string | undefined
  id?: string | undefined
  /** Locks the page behind the open list. */
  modal?: boolean | 'pointer' | undefined
  /** Which item is highlighted while typing: the first match by default. */
  autoHighlight?: boolean | 'always' | 'selected' | undefined
  /** Whether the arrow keys wrap. */
  loopFocus?: boolean | undefined
  isItemEqualToValue?: ((item: Value, value: Value) => boolean) | undefined
}

/** The parts form: `items` and composed `ComboboxInput` (or `ComboboxChips`) and `ComboboxContent`. */
export type ComboboxPartsProps<
  Value = string,
  Multiple extends boolean | undefined = false,
> = ComboboxRootProps<Value, Multiple> &
  Layout & {
    options?: never
    children?: ReactNode
    trigger?: never
    present?: OverlayPresent
    /** The items the content's render function draws, narrowed by the typed text. */
    items?: readonly unknown[] | undefined
    /** Narrows the items for the typed text; `null` keeps every item. Default: contains, any case. */
    filter?: ((item: Value, query: string) => boolean) | null | undefined
    /** The most items the render function draws. */
    limit?: number | undefined
    /** The text an item shows in the input and is matched by. */
    itemToStringLabel?: ((item: Value) => string) | undefined
    /** The string identity and form value of an object item. */
    itemToStringValue?: ((item: Value) => string) | undefined
    locale?: string | undefined
    /**
     * Makes the combobox creatable. When the trimmed text typed matches no item's label (ignoring
     * case), the popup ends with a `Create "<text>"` row; choosing it calls `onCreate(text)`, adds the
     * returned value to the items and selects it. In this form it needs a flat `items` array; the
     * `options` form is creatable with groups and a loader too. The text of the row is the message
     * key `combobox.create`.
     */
    onCreate?: ((text: string) => Value) | undefined
    /**
     * Does nothing: Escape on the closed list always keeps the value and reaches a parent such as a
     * Peek. It stays for apps that pass it.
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
> = ComboboxRootProps<Value, Multiple> &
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
    /** Does nothing, as on the parts form. */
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

/** The box the popup anchors to (input or chips), and its width follows it. */
const AnchorContext = createContext<RefObject<HTMLDivElement | null> | undefined>(undefined)

/**
 * What a root tells its parts: the value and how to name it, and for the parts form the items that
 * match the typed text and the create row's text. basalt filters here; UI SDK draws what it is given.
 */
type ComboState = {
  value: unknown
  label: (value: unknown) => string
  serialize: (value: unknown) => string
  equal: (item: unknown, value: unknown) => boolean
  name: string | undefined
  disabled: boolean
  id: string | undefined
  items?: readonly unknown[] | undefined
  createText?: string | undefined
}

const ComboContext = createContext<ComboState | null>(null)

function useCombo(): ComboState {
  const state = useContext(ComboContext)
  if (state === null) throw new Error('A Combobox part must be used inside <Combobox>.')
  return state
}

/** The field's control attributes on a combobox's input or button: id, label, state and focus. */
function useComboBridge(
  labelledBy: string | undefined,
  id: string | undefined,
): { ref: Ref<never>; props: ReturnType<typeof useFieldBridge>['props'] } {
  const combo = useCombo()
  const { value } = combo
  const bridge = useFieldBridge({
    input: wrappedInput,
    id: id ?? combo.id,
    value,
    serialized: Array.isArray(value)
      ? value.map(combo.serialize).join(',')
      : value === null || value === undefined
        ? ''
        : combo.serialize(value),
    name: combo.name,
    disabled: combo.disabled,
    isEqual: combo.equal,
    'aria-labelledby': labelledBy,
    'aria-describedby': undefined,
  })
  return { ref: bridge.ref as Ref<never>, props: bridge.props }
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
  const scope = useControlScope()
  const anchor = useRef<HTMLDivElement | null>(null)
  return (
    <div data-slot={slot} className={cn(table, scopeClass(scope), className)} ref={anchor}>
      <AnchorContext value={anchor}>{children}</AnchorContext>
    </div>
  )
}

/** True when `items` is a flat list, not groups (`{ items }`). */
function isFlat(items: unknown): items is readonly unknown[] {
  if (!Array.isArray(items)) return false
  const first: unknown = items[0]
  return !(
    typeof first === 'object' &&
    first !== null &&
    Array.isArray((first as { items?: unknown }).items)
  )
}

/**
 * The items a query keeps. A group keeps its matching rows and goes when none is left; `limit`
 * counts rows across the groups.
 */
function narrow<Item>(
  items: readonly Item[],
  keep: (item: Item) => boolean,
  limit: number | undefined,
): Item[] {
  let room = limit !== undefined && limit >= 0 ? limit : Number.POSITIVE_INFINITY
  if (isFlat(items)) return items.filter(keep).slice(0, room)
  return (items as readonly (Item & { items: readonly Item[] })[]).flatMap((group) => {
    const rows = group.items.filter(keep).slice(0, room)
    room -= rows.length
    return rows.length === 0 ? [] : [{ ...group, items: rows }]
  })
}

/** The row a creatable combobox appends to its items for the typed text; never a selected value. */
const CREATE_ITEM = Object.freeze({ create: true })

function labelOf(item: unknown, toLabel: ((item: never) => string) | undefined): string {
  if (item === null || item === undefined) return ''
  if (toLabel !== undefined) return toLabel(item as never)
  if (typeof item === 'object' && 'label' in item) return String(item.label)
  return String(item)
}

/** The form text is matched in: no case, no accents. */
function folded(text: string, locale: string | undefined): string {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLocaleLowerCase(locale)
}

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
 * Works with no provider and joins a `Field` when wrapped in one. With `trigger="button"` the
 * control is a button and the search field sits in the list; rows take a `trailing` part, and
 * `footer` is one action fixed under them. `onCreate` makes it creatable (a tag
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
  const presenter = useOverlayRoot<ComboboxOpenChangeDetails>({
    present: props.multiple === true && props.trigger !== 'button' ? 'popup' : present,
    open,
    defaultOpen,
    onOpenChange,
  })
  // the presenter owns the open state: it is the root's `open` from here on
  const opened = presenter.root
  if (props.options !== undefined) {
    const {
      className,
      present: _present,
      defaultOpen: _default,
      keepOnEscape: _keep,
      ...rest
    } = props
    return (
      <Field slot="combobox" table={comboboxVariants()} className={className}>
        <OverlayProvider value={presenter.overlay}>
          <OptionsCombobox
            {...(rest as unknown as OptionsComboboxProps)}
            {...(opened as object)}
            options={props.options as ListSource<unknown>}
          />
        </OverlayProvider>
      </Field>
    )
  }
  const {
    className,
    present: _present,
    defaultOpen: _default,
    keepOnEscape: _keep,
    ...parts
  } = props
  return (
    <Field slot="combobox" table={comboboxVariants()} className={className}>
      <OverlayProvider value={presenter.overlay}>
        <PartsRoot {...(parts as unknown as PartsRootProps)} {...(opened as object)} />
      </OverlayProvider>
    </Field>
  )
}

/** The props both roots hand UI SDK unchanged. */
function sdkRootProps(
  props: ComboboxRootProps<unknown, boolean | undefined>,
  sheet: boolean,
  field: { name: string | undefined; disabled: boolean },
): Record<string, unknown> {
  const { readOnly, required, form, modal, loopFocus, onOpenChangeComplete, isItemEqualToValue } =
    props
  return {
    ...(props.multiple === true && { multiple: true }),
    ...(readOnly !== undefined && { readOnly }),
    ...(required !== undefined && { required }),
    ...(form !== undefined && { form }),
    ...(loopFocus !== undefined && { loop: loopFocus }),
    ...(onOpenChangeComplete !== undefined && { onOpenChangeComplete }),
    ...(isItemEqualToValue !== undefined && { isItemEqualToValue }),
    ...(field.name !== undefined && { name: field.name }),
    ...(field.disabled && { disabled: true }),
    // A sheet is basalt's own modal layer: it dismisses, and the list inside it stays non-modal.
    ...(sheet ? { modal: false, dismissible: false } : modal !== undefined && { modal }),
  }
}

type PartsRootProps = Omit<
  ComboboxPartsProps<unknown, boolean | undefined>,
  'className' | 'present' | 'keepOnEscape'
>

/**
 * The parts form's root: it owns the selection, the typed text and the created values, narrows the
 * items for the content, and appends the create row while it applies. Choosing the row arrives as a
 * value change carrying `CREATE_ITEM`, which is swapped for the created value.
 */
function PartsRoot(props: PartsRootProps): ReactElement {
  const {
    items,
    onCreate,
    multiple,
    value,
    defaultValue,
    onValueChange,
    inputValue,
    defaultInputValue,
    onInputValueChange,
    onOpenChange,
    onItemHighlighted,
    open,
    itemToStringLabel,
    itemToStringValue,
    filter,
    limit,
    locale: ownLocale,
    autoHighlight,
    name,
    disabled,
    id,
    isItemEqualToValue,
    children,
  } = props
  const appLocale = useLocale()
  const locale = ownLocale ?? appLocale
  const sheet = useOverlay()?.sheet === true
  const field = useFieldBridgeRoot({ name, disabled })
  const single = multiple !== true
  const [created, setCreated] = useState<readonly unknown[]>([])
  const [inner, setInner] = useState<unknown>(defaultValue ?? (single ? null : []))
  const current = value !== undefined ? value : inner
  const label = (item: unknown): string => labelOf(item, itemToStringLabel as never)
  const [typedState, setTypedState] = useState<string>(
    () => defaultInputValue ?? (single ? label(current) : ''),
  )
  // the input shows the label of a value that changed from outside
  const [synced, setSynced] = useState<unknown>(current)
  if (single && !Object.is(synced, current)) {
    setSynced(current)
    setTypedState(label(current))
  }
  const typed = inputValue ?? typedState
  const text = typed.trim()
  const flat = isFlat(items)
  // A caller may add a created value to `items` itself; it is listed once.
  const known = flat
    ? [
        ...items,
        ...created.filter(
          (made) =>
            !items.some(
              (item) => Object.is(item, made) || isItemEqualToValue?.(item as never, made as never),
            ),
        ),
      ]
    : items
  const taken =
    flat && (known ?? []).some((item) => label(item).toLowerCase() === text.toLowerCase())
  const createText = onCreate !== undefined && flat && text !== '' && !taken ? text : undefined
  // a single combobox lists everything while its input holds the selected label
  const needle = folded(single && typed === label(current) ? '' : text, locale)
  const shown =
    known === undefined
      ? undefined
      : narrow<unknown>(
          known,
          (item) =>
            filter === null ||
            (filter === undefined
              ? folded(label(item), locale).includes(needle)
              : needle === '' || filter(item as never, typed)),
          limit,
        )

  const commit = (next: unknown, details: ComboboxChangeDetails): void => {
    ;(onValueChange as ((v: unknown, d: ComboboxChangeDetails) => void) | undefined)?.(
      next,
      details,
    )
    if (!details.canceled) setInner(next)
  }
  const change = (next: unknown, details: ComboboxChangeDetails): void => {
    const picked = Array.isArray(next) ? next.includes(CREATE_ITEM) : next === CREATE_ITEM
    if (!picked || onCreate === undefined) return commit(next, details)
    const made = onCreate(text)
    setCreated([...created, made])
    setTypedState(single ? label(made) : '')
    commit(Array.isArray(next) ? next.map((v) => (v === CREATE_ITEM ? made : v)) : made, details)
    // UI SDK writes the row's text, which is what was typed; the field shows the created label
    if (single && !details.canceled && label(made) !== typed) {
      onInputValueChange?.(label(made), details)
    }
  }
  const typing = (next: string, details: ComboboxChangeDetails): void => {
    if (next === typed) return
    onInputValueChange?.(next, details)
    if (!details.canceled) setTypedState(next)
  }
  const serialize = (item: unknown): string =>
    itemToStringValue !== undefined && item !== CREATE_ITEM
      ? itemToStringValue(item)
      : itemKey(item)
  const state: ComboState = {
    value: current,
    label,
    serialize,
    equal: (a, b) =>
      b !== null && b !== undefined && isItemEqualToValue !== undefined
        ? isItemEqualToValue(a, b)
        : Object.is(a, b),
    name: field.name,
    disabled: field.disabled,
    id,
    items: shown,
    createText,
  }
  const rootProps = {
    ...sdkRootProps(props, sheet, field),
    value: current,
    onValueChange: change,
    query: typed,
    onQueryChange: typing,
    open,
    onOpenChange,
    ...(onItemHighlighted !== undefined && {
      onHighlight: (item: unknown, details: { index: number; event?: Event | undefined }): void =>
        onItemHighlighted(item === CREATE_ITEM ? null : item, details),
    }),
    filter: false,
    itemToLabel: (item: unknown) => (item === CREATE_ITEM ? text : label(item)),
    itemToValue: serialize,
    autoHighlight: autoHighlight ?? 'always',
  } as unknown as SdkRootProps
  return (
    <ComboContext value={state}>
      <ListCombobox {...rootProps}>{children}</ListCombobox>
    </ComboContext>
  )
}

type OptionsComboboxProps = Omit<
  ComboboxOptionsProps<unknown, boolean | undefined>,
  'className' | 'options' | 'present' | 'keepOnEscape'
> & { options: ListSource<unknown> }

/**
 * The options form: `useListRoot` owns the selection, the text and the open state, and hands UI SDK
 * the exact rows the body draws.
 */
function OptionsCombobox(props: OptionsComboboxProps): ReactElement {
  const {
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
    name,
    disabled,
    id,
    isItemEqualToValue,
    virtual: port,
  } = props
  const scope = useControlScope()
  const sheet = useOverlay()?.sheet === true
  const field = useFieldBridgeRoot({ name, disabled })
  const anchor = useContext(AnchorContext)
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
    searchInPopup: trigger === 'button',
    virtual: port,
  })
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
  const state: ComboState = {
    value: root.value,
    label: list.textOf,
    serialize: itemKey,
    equal: isItemEqualToValue ?? Object.is,
    name: field.name,
    disabled: field.disabled,
    id,
  }
  const rootProps = {
    ...sdkRootProps(props, sheet, field),
    ...root,
    autoHighlight: autoHighlight ?? 'always',
  } as unknown as SdkRootProps
  return (
    <ComboContext value={state}>
      <ListCombobox
        {...rootProps}
        {...(button && {
          button: () => anchor?.current?.querySelector('[role="combobox"]') ?? null,
        })}
      >
        {button ? (
          <PickerTrigger
            aria-label={label}
            size={size}
            placeholder={placeholder}
            selected={(chosen) =>
              (Array.isArray(chosen) ? chosen : [chosen])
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
        {sheet ? (
          <SearchSheet
            label={label}
            className={cn('relative', (button || virtual !== undefined) && 'overflow-hidden')}
          >
            {body}
          </SearchSheet>
        ) : (
          <PopupFrame
            kind="combobox"
            anchor={anchor}
            {...(container !== undefined && { container })}
            {...(button && { role: 'dialog', 'aria-label': label })}
            className={cn(
              comboboxContentVariants(),
              'relative',
              virtual !== undefined && 'overflow-hidden',
              button &&
                'flex max-h-[min(var(--available-height),28rem)] min-w-[max(var(--anchor-width),18rem)] flex-col overflow-hidden',
            )}
          >
            {button && <SearchField label={label} inPopup />}
            {body}
          </PopupFrame>
        )}
      </ListCombobox>
    </ComboContext>
  )
}

/** The search field at the top of an open list; like `Input` it keeps the density's height. */
function SearchField({
  label,
  inPopup = false,
}: {
  label: string | undefined
  /** The field takes the focus as it opens; a sheet moves the focus itself. */
  inPopup?: boolean
}): ReactElement {
  const t = useMessages(select, common)
  return (
    <SdkComboboxInput
      // oxlint-disable-next-line jsx-a11y/no-autofocus -- the person opened this search field
      autoFocus={inPopup}
      aria-label={label ?? t('common.search')}
      data-name="select-search"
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
  const combo = useCombo()
  const bridge = useComboBridge(undefined, undefined)
  const options = selected(combo.value)
  return (
    <ComboboxTrigger
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/role-has-required-aria-props -- a button that opens a listbox is a combobox; UI SDK writes its aria-expanded and aria-controls
      role="combobox"
      aria-label={label}
      {...bridge.props}
      ref={bridge.ref}
      data-name="combobox-trigger"
      className={cn(
        comboboxInputVariants({ size: size ?? scope?.size }),
        'relative justify-between text-left focus-ring after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11',
      )}
    >
      <span className="flex min-w-0 flex-1 items-center gap-2">
        {renderValue !== undefined ? (
          renderValue(options)
        ) : options.length === 0 ? (
          <span className="truncate text-faint">{placeholder}</span>
        ) : (
          <ChosenOptions options={options} />
        )}
      </span>
      <Chevron />
    </ComboboxTrigger>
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
  const anchor = useContext(AnchorContext)
  return (
    <ListSheet
      height="tall"
      name={{ 'aria-label': label ?? t('common.search') }}
      finalFocus={() => anchor?.current?.querySelector<HTMLElement>('[role="combobox"]') ?? null}
    >
      <SdkComboboxContent
        render={inFlow}
        // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
        className={cn(SHEET_LIST_CLASS, className, 'static!')}
      >
        <SearchField label={label} />
        {children}
      </SdkComboboxContent>
    </ListSheet>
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
export function ComboboxInput({
  size,
  className,
  id,
  ref,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: ComboboxInputProps): ReactElement {
  const closeOnEscape = useCloseOnEscape()
  const scope = useControlScope()
  const overlay = useOverlay()
  const combo = useCombo()
  const bridge = useComboBridge(props['aria-labelledby'], id)
  const { onFocus: fieldFocus, onBlur: fieldBlur, ...field } = bridge.props
  if (overlay?.sheet === true) {
    // on a phone the field is a button that opens the sheet; the search field lives in the sheet
    const { 'aria-label': label, placeholder } = props
    const shown = combo.label(combo.value)
    return (
      <ComboboxTrigger
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/role-has-required-aria-props -- a button that opens a listbox is a combobox; UI SDK writes its aria-expanded and aria-controls
        role="combobox"
        data-box="combobox"
        aria-label={label}
        {...field}
        ref={bridge.ref}
        onFocus={fieldFocus}
        onBlur={fieldBlur}
        {...(shown === '' && { 'data-placeholder': '' })}
        className={cn(
          comboboxInputVariants({ size: size ?? scope?.size }),
          'justify-between text-left focus-ring data-placeholder:text-faint',
          className,
        )}
      >
        <span className="min-w-0 flex-1 truncate">{shown === '' ? placeholder : shown}</span>
        <Chevron />
      </ComboboxTrigger>
    )
  }
  return (
    <div
      data-box="combobox"
      className={cn(comboboxInputVariants({ size: size ?? scope?.size }), className)}
    >
      <SdkComboboxInput
        {...props}
        data-name="combobox-input"
        {...field}
        ref={mergeRefs(bridge.ref, ref)}
        onFocus={(event) => {
          onFocus?.(event)
          fieldFocus()
        }}
        onBlur={(event) => {
          onBlur?.(event)
          fieldBlur(event)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          // an open list takes the Escape; a closed one lets it reach a dialog or a Peek around it
          if (event.currentTarget.getAttribute('aria-expanded') === 'true') closeOnEscape(event)
        }}
      />
    </div>
  )
}

export type ComboboxContentProps = Omit<
  ComponentProps<typeof SdkComboboxContent>,
  'className' | 'children' | 'anchor'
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
  const combo = useCombo()
  const anchor = useContext(AnchorContext)
  const overlay = useOverlay()
  const rows =
    typeof children === 'function'
      ? (combo.items ?? []).map((item, index) => children(item as never, index))
      : children
  const list = (
    <>
      {empty !== undefined && (
        <ComboboxEmpty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
          {empty}
        </ComboboxEmpty>
      )}
      <ComboboxList className="min-h-0 overflow-y-auto">
        {rows}
        {combo.createText !== undefined && (
          <ComboboxItem key="create" value={CREATE_ITEM}>
            <CreateRowText text={combo.createText} />
          </ComboboxItem>
        )}
      </ComboboxList>
    </>
  )
  if (overlay?.sheet === true) return <SearchSheet label={props['aria-label']}>{list}</SearchSheet>
  return (
    <PopupFrame
      kind="combobox"
      anchor={anchor}
      data-name="combobox-content"
      {...props}
      className={cn(comboboxContentVariants(), className)}
    >
      {list}
    </PopupFrame>
  )
}

export type ComboboxItemProps = Omit<
  ComponentProps<typeof SdkComboboxItem>,
  'className' | 'children' | 'value'
> &
  Layout &
  VariantProps<typeof comboboxItemVariants> & {
    /** What the value becomes when the item is chosen. */
    value: unknown
    children?: ReactNode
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
  const combo = useCombo()
  return (
    <SdkComboboxItem
      label={value === CREATE_ITEM ? (combo.createText ?? '') : combo.label(value)}
      {...props}
      value={value as never}
      data-name="combobox-item"
      className={cn(comboboxItemVariants({ size }), className)}
    >
      <span className="min-w-0 flex-1 truncate">{children}</span>
      <ComboboxItemIndicator className="flex">
        <CheckMark />
      </ComboboxItemIndicator>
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
    /** The text of a selected value, for the chip and its remove name. Default the item's label. */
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
  const closeOnEscape = useCloseOnEscape()
  const scope = useControlScope()
  const combo = useCombo()
  const bridge = useComboBridge(undefined, undefined)
  const { onFocus, onBlur, ...field } = bridge.props
  const text = (value: unknown): string =>
    (itemToLabel as ((v: unknown) => string) | undefined)?.(value) ?? combo.label(value)
  const values = Array.isArray(combo.value) ? (combo.value as readonly unknown[]) : []
  return (
    <SdkComboboxChips
      {...props}
      data-name="combobox-chips"
      className={cn(comboboxChipsVariants({ size: size ?? scope?.size }), className)}
    >
      {values.map((value) => (
        <ComboboxChip key={combo.serialize(value)} value={value} label={text(value)} />
      ))}
      <SdkComboboxInput
        aria-label={label}
        {...field}
        ref={bridge.ref}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={(event) => {
          if (event.currentTarget.getAttribute('aria-expanded') === 'true') closeOnEscape(event)
        }}
        {...(placeholder !== undefined && { placeholder })}
      />
    </SdkComboboxChips>
  )
}

export type ComboboxChipProps = Omit<
  ComponentProps<typeof SdkComboboxChip>,
  'className' | 'children' | 'value'
> &
  Layout & {
    /** The selected value this chip shows and removes. Default `label`. */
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
      data-name="combobox-chip"
      className={cn(comboboxChipVariants(), className)}
    >
      <span className="truncate">{label}</span>
      <ComboboxChipRemove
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
      </ComboboxChipRemove>
    </SdkComboboxChip>
  )
}

export type AutocompleteProps<Item = string> = Layout & {
  items?: readonly Item[] | undefined
  children?: ReactNode
  /** The text. */
  value?: string | undefined
  defaultValue?: string | undefined
  onValueChange?: ((text: string, details: ComboboxChangeDetails) => void) | undefined
  open?: boolean | undefined
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean, details: ComboboxOpenChangeDetails) => void) | undefined
  /** The highlighted item and its index among the visible ones; the item's string with no `items`. */
  onItemHighlighted?:
    | ((value: Item | null, details: { index: number; event?: Event | undefined }) => void)
    | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  required?: boolean | undefined
  name?: string | undefined
  form?: string | undefined
  id?: string | undefined
  autoHighlight?: boolean | 'always' | undefined
  /** Whether the arrow keys wrap. */
  loopFocus?: boolean | undefined
  /** `none` keeps every item; `inline` and `both` also complete the text in the field. */
  mode?: 'list' | 'none' | 'inline' | 'both' | undefined
  filter?: ((item: Item, query: string) => boolean) | null | undefined
  limit?: number | undefined
  /** The list is always a popup in the top layer: accepted and ignored. */
  inline?: boolean | undefined
  /** The text of an object item. */
  itemToStringValue?: ((item: Item) => string) | undefined
  locale?: string | undefined
}

/** The suggestions that match the text, for `AutocompleteContent`. */
const SuggestContext = createContext<{
  items: readonly unknown[]
  text: string
  name: string | undefined
  disabled: boolean
  id: string | undefined
  /** A list held open with no way to close it (the palette's): Escape belongs to what is around it. */
  held: boolean
  /** What a chosen suggestion writes into the field. */
  toText: (item: unknown) => string
} | null>(null)

function useSuggest(): NonNullable<ContextType<typeof SuggestContext>> {
  const state = useContext(SuggestContext)
  if (state === null) throw new Error('An Autocomplete part must be used inside <Autocomplete>.')
  return state
}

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
  onItemHighlighted,
  inline: _inline,
  mode = 'list',
  filter,
  limit,
  itemToStringValue,
  locale: ownLocale,
  autoHighlight,
  loopFocus,
  name,
  disabled,
  id,
  ...props
}: AutocompleteProps<Item>): ReactElement {
  const appLocale = useLocale()
  const driven = use(SuggestController)
  const [ownController] = useState(createAutocompleteController)
  const controller = driven ?? ownController
  const locale = ownLocale ?? appLocale
  const field = useFieldBridgeRoot({ name, disabled })
  const [own, setOwn] = useState(defaultValue ?? '')
  const text = value ?? own
  const toText = (item: Item): string => itemToStringValue?.(item) ?? labelOf(item, undefined)
  const needle = folded(text.trim(), locale)
  const narrows = filter !== null && mode !== 'none' && mode !== 'inline'
  const matching = narrow<Item>(
    items ?? [],
    (item) =>
      !narrows ||
      needle === '' ||
      (filter === undefined ? folded(toText(item), locale).includes(needle) : filter(item, text)),
    limit,
  )
  // UI SDK knows a suggestion by its key; an app gets back the item it gave
  const itemOf = (key: string): Item => {
    const rows = isFlat(matching)
      ? matching
      : (matching as readonly { items: readonly Item[] }[]).flatMap((group) => group.items)
    return rows.find((item) => itemKey(item) === key) ?? (key as Item)
  }
  const rootProps = {
    ...props,
    value: text,
    onValueChange: (next: string, details: ComboboxChangeDetails): void => {
      onValueChange?.(next, details)
      if (!details.canceled) setOwn(next)
    },
    ...(onItemHighlighted !== undefined && {
      onHighlight: (
        key: string | null,
        details: { index: number; event?: Event | undefined },
      ): void => onItemHighlighted(key === null ? null : itemOf(key), details),
    }),
    ...(autoHighlight !== undefined && autoHighlight !== false && { autoHighlight }),
    ...(loopFocus !== undefined && { loop: loopFocus }),
    ...((mode === 'both' || mode === 'inline') && { inlineComplete: true }),
    ...(field.name !== undefined && { name: field.name }),
    ...(field.disabled && { disabled: true }),
    filter: false,
    controller,
  } as unknown as SdkSuggestProps
  return (
    <Field slot="autocomplete" table={autocompleteVariants()} className={className}>
      <SuggestContext
        value={{
          items: matching,
          text,
          name: field.name,
          disabled: field.disabled,
          id,
          held: props.open === true && props.onOpenChange === undefined,
          toText: toText as (item: unknown) => string,
        }}
      >
        {/* An Autocomplete further in is its own: it takes no controller from here. */}
        <SuggestController value={undefined}>
          <ListController value={controller}>
            <SdkAutocomplete {...rootProps}>{children}</SdkAutocomplete>
          </ListController>
        </SuggestController>
      </SuggestContext>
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
  id,
  ref,
  onFocus,
  onBlur,
  onKeyDown,
  ...props
}: AutocompleteInputProps): ReactElement {
  const closeOnEscape = useCloseOnEscape()
  const scope = useControlScope()
  const suggest = useSuggest()
  const bridge = useFieldBridge({
    input: ownInput,
    id: id ?? suggest.id,
    value: suggest.text,
    serialized: suggest.text,
    name: suggest.name,
    disabled: suggest.disabled,
    isEqual: Object.is,
    'aria-labelledby': props['aria-labelledby'],
    'aria-describedby': undefined,
  })
  const { onFocus: fieldFocus, onBlur: fieldBlur, ...field } = bridge.props
  return (
    <div
      data-box="autocomplete"
      onKeyDownCapture={pressHighlighted}
      className={cn(autocompleteInputVariants({ size: size ?? scope?.size }), className)}
    >
      <SdkAutocompleteInput
        {...props}
        data-name="autocomplete-input"
        {...field}
        ref={mergeRefs(bridge.ref as Ref<HTMLInputElement>, ref)}
        onFocus={(event) => {
          onFocus?.(event)
          fieldFocus()
        }}
        onBlur={(event) => {
          onBlur?.(event)
          fieldBlur(event)
        }}
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (!suggest.held && event.currentTarget.getAttribute('aria-expanded') === 'true') {
            closeOnEscape(event)
          }
        }}
      />
    </div>
  )
}

export type AutocompleteContentProps = Omit<
  ComponentProps<typeof SdkComboboxContent>,
  'className' | 'children' | 'anchor'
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
  const suggest = useSuggest()
  const anchor = useContext(AnchorContext)
  return (
    <PopupFrame
      kind="autocomplete"
      anchor={anchor}
      role="presentation"
      data-name="autocomplete-content"
      {...props}
      className={cn(autocompleteContentVariants(), className)}
    >
      {empty !== undefined && (
        <AutocompleteEmpty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
          {empty}
        </AutocompleteEmpty>
      )}
      <AutocompleteList className="min-h-0 overflow-y-auto">
        {typeof children === 'function'
          ? suggest.items.map((item, index) => children(item as never, index))
          : children}
      </AutocompleteList>
    </PopupFrame>
  )
}

export type AutocompleteItemProps = Omit<
  ComponentProps<typeof SdkAutocompleteItem>,
  'className' | 'value'
> &
  Layout & {
    /** The item: a string, or an object whose text is `itemToStringValue` or its `label`. */
    value?: unknown
  }

/**
 * One suggestion.
 *
 * @example
 * <AutocompleteItem value="Berlin">Berlin</AutocompleteItem>
 */
export function AutocompleteItem({
  className,
  value,
  ...props
}: AutocompleteItemProps): ReactElement {
  const { toText } = useSuggest()
  return (
    <SdkAutocompleteItem
      // the text the field takes: the row may say more than it, and another row the same
      {...(value !== undefined && value !== null && { label: toText(value) })}
      {...props}
      value={itemKey(value)}
      data-name="autocomplete-item"
      className={cn(autocompleteItemVariants(), className)}
    />
  )
}
