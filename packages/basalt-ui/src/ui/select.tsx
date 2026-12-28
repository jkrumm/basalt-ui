import {
  Select as UiSelect,
  SelectContent as UiSelectContent,
  SelectGroup as UiSelectGroup,
  SelectGroupLabel as UiSelectGroupLabel,
  SelectItem as UiSelectItem,
  SelectItemIndicator as UiSelectItemIndicator,
  SelectItemText as UiSelectItemText,
  SelectTrigger as UiSelectTrigger,
  SelectValue as UiSelectValue,
} from '@ui-sdk/react/select'
import { ComboboxContent, ComboboxInput, ComboboxTrigger } from '@ui-sdk/react/combobox'
import type { SelectProps as UiSelectProps } from '@ui-sdk/react/select'
import { cva } from 'class-variance-authority'
import type { VariantProps } from 'class-variance-authority'
import { createContext, useCallback, useContext, useState, useRef } from 'react'
import type { ComponentProps, ReactElement, ReactNode, Ref, RefObject } from 'react'
import { Chevron } from '../core/chevron'
import { cn } from '../core/cn'
import { base } from '../core/messages/base'
import { select } from '../core/messages/select'
import { useMessages } from '../core/messages/use-messages'
import { common } from '../core/messages/common'
import { scopeClass, useControlScope, ControlScopeProvider } from '../core/control-scope'
import { OptionListBody, VIRTUAL_THRESHOLD, useListRoot } from '../core/list/engine'
import { CheckMark, OptionRowBody, groupLabelVariants } from '../core/list/option-row'
import type { RowSize } from '../core/list/option-row'
import { itemKey } from '../core/list/item-key'
import { flatOptions, isGroup } from '../core/list/options'
import { PopupFrame, inFlow, ListCombobox, mergeRefs } from '../core/list/popup'
import type { ListVirtual } from '../core/list/engine'
import type { ListItems, ListOption, ListSource } from '../core/list/options'
import { defaultRank } from '../core/list/rank'
import type { RankFn } from '../core/list/rank'
import { POPUP_POSITIONER } from '../core/popup-position'
import { useFieldBridge, useFieldBridgeRoot, wrappedInput } from './field-bridge'
import { inheritPopupSizes } from './popup-size-vars'
import { ListSheet } from './list-sheet'
import { OverlayProvider, SHEET_LIST_CLASS, useOverlay, useOverlayRoot } from './overlay-presenter'
import type { OverlayPresent } from './overlay-presenter'

export type {
  ListAvatar,
  ListGroup,
  ListItems,
  ListLoader,
  ListOption,
  ListSource,
} from '../core/list/options'
export type { RankFn, Rankable } from '../core/list/rank'
export type { ListVirtual } from '../core/list/engine'
// `NativeSelect` lives in `./native-select`, so a bundler can load it without this module.
export { NativeSelect, nativeSelectVariants } from './native-select'
export type { NativeSelectProps } from './native-select'

const selectFormInput = (trigger: HTMLElement): HTMLInputElement | null =>
  trigger
    .closest('[data-slot="select"]')
    ?.querySelector<HTMLInputElement>('[data-slot="select-form-input"]') ?? null

// Before the first UI SDK popup of the page registers them.
inheritPopupSizes()

/**
 * The `Select` cva table: the box a trigger fills. A width class on `Select` sizes the box and the
 * trigger follows; height and display belong to the table.
 *
 * @example
 * selectVariants() // class string for a hand-built wrapper
 */
export const selectVariants = cva('relative block w-full min-w-0')

/**
 * The `SelectTrigger` cva table: the closed control. It keeps the density's height on a phone; a
 * coarse pointer gets a 44 px `::after` hit area.
 *
 * @example
 * selectTriggerVariants({ size: 'sm' })
 */
export const selectTriggerVariants = cva(
  'relative flex w-full min-w-0 items-center justify-between gap-2 rounded-ctrl border border-input bg-field text-left text-foreground after:absolute after:inset-x-0 after:top-1/2 after:h-full after:-translate-y-1/2 pointer-coarse:after:min-h-11 focus-ring transition-colors data-placeholder:text-faint data-readonly:cursor-default data-readonly:border-border data-readonly:bg-transparent data-invalid:border-bad data-disabled:opacity-50',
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
 * The `SelectContent` cva table: the popup. It is never taller than the room the browser leaves
 * (`--available-height`), so a long list scrolls inside it instead of past the viewport.
 *
 * @example
 * selectContentVariants()
 */
export const selectContentVariants = cva(
  'max-h-(--available-height) max-w-(--available-width) min-w-(--anchor-width) overflow-x-hidden overflow-y-auto rounded-ctrl border border-border bg-popover p-1 text-start font-normal tracking-normal whitespace-normal normal-case text-foreground shadow-overlay outline-none',
)

/**
 * The `SelectItem` cva table: one option row, the same row `Combobox` and the command palette draw,
 * at the control's height. A coarse pointer lifts it to the 44 px row.
 *
 * @example
 * selectItemVariants({ size: 'sm' })
 */
export const selectItemVariants = cva(
  'relative flex w-full items-center rounded-chip text-left outline-none select-none data-highlighted:bg-accent active:bg-accent data-disabled:pointer-events-none data-disabled:opacity-50 pointer-coarse:min-h-11',
  {
    variants: {
      size: {
        sm: 'min-h-6 gap-1.5 px-1.5 py-0.5 text-xs',
        md: 'min-h-ctl gap-2 px-2 py-1 text-sm',
      },
    },
    defaultVariants: { size: 'md' },
  },
)

/**
 * Each part's `data-name` to the `data-slot` UI SDK gives its element. Read by the generator for
 * `SLOTS` and `UI_SDK_PARTS`. The `options` form names its rows in `data-name` too (`option-row`,
 * `option-group`, `option-group-label`); when it searches it draws the list engine's slots and
 * `select-search`. Those are not parts.
 */
export const selectParts = {
  select: 'select',
  'select-trigger': 'select-trigger',
  'select-value': 'select-value',
  'select-content': 'select-content',
  'select-item': 'select-item',
  'select-group': 'select-group',
  'native-select': 'native-select',
} as const

type Layout = {
  /** Layout only (`w-full`, `w-40`, `flex-1`). Height belongs to `size`. */
  className?: string
}

/** The accessible name a select trigger must carry: a label, or the id of one. */
export type SelectName = { 'aria-label': string } | { 'aria-labelledby': string }

/** One choice: the shared `ListOption` (value, label, description, icon or avatar, keywords, hint). */
export type SelectOption<Value = string> = ListOption<Value>

/** What the value callbacks report: UI SDK's details, `reason`, `cancel()` and `canceled`. */
export type SelectChangeDetails = Parameters<NonNullable<UiSelectProps['onValueChange']>>[1]
/** What `onOpenChange` reports: the same shape, with its own reasons. */
export type SelectOpenChangeDetails = Parameters<NonNullable<UiSelectProps['onOpenChange']>>[1]

type SelectRootProps<Value> = {
  value?: Value | null | undefined
  defaultValue?: Value | null | undefined
  onValueChange?: ((value: Value | null, details: SelectChangeDetails) => void) | undefined
  open?: boolean | undefined
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean, details: SelectOpenChangeDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  disabled?: boolean | undefined
  readOnly?: boolean | undefined
  required?: boolean | undefined
  name?: string | undefined
  /** The id of the trigger. */
  id?: string | undefined
  /** The id of a form the value submits with, when the select sits outside it. */
  form?: string | undefined
  autoComplete?: string | undefined
  /** Locks the page behind the open list. A sheet is never modal. */
  modal?: boolean | undefined
  isItemEqualToValue?: ((item: Value, value: Value) => boolean) | undefined
  /** The trigger's text for an object value with no label of its own. */
  itemToStringLabel?: ((value: Value) => string) | undefined
  /** The string a non-string value is identified and submitted by. */
  itemToStringValue?: ((value: Value) => string) | undefined
}

/** A value to label map, or a list of them: what the closed trigger shows for a value. */
export type SelectItems =
  | Record<string, ReactNode>
  | ReadonlyArray<{ value: unknown; label: ReactNode }>
  | ReadonlyArray<{ items: ReadonlyArray<{ value: unknown; label: ReactNode }> }>

/** An `items` list with its groups opened. */
function itemEntries(items: SelectItems): ReadonlyArray<{ value: unknown; label: ReactNode }> {
  if (!Array.isArray(items)) return []
  return items.flatMap((entry) => ('items' in entry ? entry.items : [entry]))
}

type SelectShared<Value> = SelectRootProps<Value> &
  Layout &
  VariantProps<typeof selectTriggerVariants> & {
    /**
     * How the list opens: `auto` is a bottom sheet on a phone (compact width, coarse pointer) and
     * the anchored popup elsewhere; `popup` and `sheet` force one.
     */
    present?: OverlayPresent
  }

/**
 * `Select` takes its choices as `options` (the trigger is built for you and must be named) or as
 * parts (`SelectTrigger`, `SelectContent`, ...); the two forms are a union.
 */
export type SelectProps<Value = string> =
  | (SelectShared<Value> &
      SelectName & {
        /**
         * Options and groups (`{ label, options }`). A loader `(query, { signal }) => Promise<...>`
         * makes the select searchable and asks it for every query.
         */
        options: ListSource<Value>
        /** Shown in the trigger while no value is selected. */
        placeholder?: string
        /**
         * A search field at the top of the open list, ranked with `rank`. On by itself for a loader
         * or more than 100 options, which also window the list.
         */
        searchable?: boolean
        /** Orders and filters the options for the search text. Default `defaultRank`. */
        rank?: RankFn<ListOption<Value>> | undefined
        /** Shown when the search matches nothing. Default the message key `select.empty`. */
        empty?: ReactNode
        /**
         * The windowing port of a searchable list: pass `VirtualList` from
         * `basalt-ui/ui/virtual-list` and past 100 rows only the rows in view mount.
         */
        virtual?: ListVirtual | undefined
        items?: never
        children?: never
      })
  | (SelectShared<Value> & {
      options?: never
      placeholder?: never
      searchable?: never
      rank?: never
      empty?: never
      virtual?: never
      /** Label lookup for `SelectValue`, so the closed trigger shows a label before the popup has mounted. */
      items?: SelectItems
      children: ReactNode
    })

/** The trigger's view of an option: its icon and label, never the description. */
function TriggerLabel({ option }: { option: Pick<SelectOption, 'label' | 'icon'> }): ReactElement {
  const { icon: Icon, label } = option
  return (
    <span className="flex min-w-0 items-center gap-2">
      {Icon !== undefined && (
        <Icon className="size-icon shrink-0 text-muted-foreground" aria-hidden="true" />
      )}
      <span className="truncate">{label}</span>
    </span>
  )
}

/** The label `items` gives a value, `undefined` when it names none. */
function itemLabel(
  items: SelectItems | undefined,
  value: unknown,
  equal: (item: unknown, value: unknown) => boolean,
): ReactNode {
  if (items === undefined) return undefined
  if (Array.isArray(items))
    return itemEntries(items).find((item) => equal(item.value, value))?.label
  return (items as Record<string, ReactNode>)[itemKey(value)]
}

/** The row's label: UI SDK drops a passed `data-slot`, so the part keeps basalt's name in `data-name`. */
function RowText({
  className,
  children,
}: {
  className?: string
  children?: ReactNode
}): ReactElement {
  return (
    <UiSelectItemText data-name="option-label" {...(className !== undefined && { className })}>
      {() => <>{children}</>}
    </UiSelectItemText>
  )
}

/** One option of the options form: the shared row, its label as the item text. */
function SelectRow<Value>({
  option,
  size,
}: {
  option: SelectOption<Value>
  size: RowSize
}): ReactElement {
  return (
    <UiSelectItem<Value>
      value={option.value}
      disabled={option.disabled ?? false}
      {...(typeof option.label === 'string' && { label: option.label })}
      data-name="option-row"
      className={selectItemVariants({ size: size === 'sm' ? 'sm' : 'md' })}
    >
      <OptionRowBody
        option={option}
        size={size}
        Text={RowText}
        check={
          <UiSelectItemIndicator className="flex">
            <CheckMark />
          </UiSelectItemIndicator>
        }
      />
    </UiSelectItem>
  )
}

/** What the root hands a trigger and its value, the parts form's included. */
type SelectState = {
  size: VariantProps<typeof selectTriggerVariants>['size']
  id: string | undefined
  value: unknown
  name: string | undefined
  disabled: boolean
  serialize: (value: unknown) => string
  equal: (item: unknown, value: unknown) => boolean
  /** The label of a value the closed trigger shows, `undefined` to leave it to the library. */
  label: (value: unknown) => ReactNode
  /** The label `items` gives `null`: what the trigger says while nothing is selected. */
  blank: ReactNode
}

const SelectContext = createContext<SelectState | null>(null)

/** The parts read the root's state, so one outside a `Select` is a mistake to say out loud. */
function useSelectState(): SelectState {
  const state = useContext(SelectContext)
  if (state === null) throw new Error('A Select part must be used inside <Select>.')
  return state
}

/**
 * A single-choice select on UI SDK. Which job, which part: fewer than 10 known values, `Select`;
 * row-level or an OS picker on phones, `NativeSelect`; search, async, multi or 50+ options,
 * `Combobox`; free text with suggestions, `Autocomplete`.
 *
 * Give `options` for the common case, or compose parts when an item has its own layout. The trigger
 * is named by type: pass `aria-label` or `aria-labelledby`. Works with no provider and joins a
 * `Field` when wrapped in one.
 *
 * @useWhen a person picks one of fewer than 10 known values
 * @neverWhen the list is searchable, async, multi-select or 50 or more options (Combobox)
 * @instead Combobox, RadioGroup
 *
 * @example
 * <Select aria-label="Stage" options={[{ value: 'a', label: 'Alpha' }, { value: 'b', label: 'Beta' }]} value={v} onValueChange={setV} />
 */
export function Select<Value = string>(props: SelectProps<Value>): ReactElement {
  const {
    className,
    size,
    options,
    placeholder,
    children,
    items,
    searchable,
    rank,
    empty,
    virtual,
    present,
    ...rest
  } = props
  const scope = useControlScope()
  const {
    'aria-label': label,
    'aria-labelledby': labelledBy,
    open: openProp,
    defaultOpen,
    onOpenChange,
    ...root
  } = rest as SelectRootProps<Value> & Partial<{ 'aria-label': string; 'aria-labelledby': string }>
  const name =
    label !== undefined ? { 'aria-label': label } : { 'aria-labelledby': labelledBy ?? '' }
  const presenter = useOverlayRoot<SelectOpenChangeDetails>({
    present,
    open: openProp,
    defaultOpen,
    onOpenChange,
    name,
  })
  const rowSize: RowSize = size ?? scope?.size ?? 'md'
  const searches =
    options !== undefined &&
    (searchable === true ||
      typeof options === 'function' ||
      flatOptions(options).length > VIRTUAL_THRESHOLD)

  if (options !== undefined && searches) {
    return (
      <div data-slot="select" className={cn(selectVariants(), scopeClass(scope), className)}>
        <SearchableSelect
          {...(root as SearchRootProps)}
          {...presenter.root}
          sheet={presenter.overlay}
          naming={name}
          options={options as ListSource<unknown>}
          rank={(rank ?? defaultRank) as RankFn<ListOption<unknown>>}
          size={size ?? scope?.size}
          rowSize={rowSize}
          placeholder={placeholder}
          empty={empty}
          port={virtual}
        />
      </div>
    )
  }
  return (
    <div data-slot="select" className={cn(selectVariants(), scopeClass(scope), className)}>
      <OverlayProvider value={presenter.overlay}>
        <PlainSelect<Value>
          root={root}
          presenter={presenter.root}
          sheet={presenter.overlay.sheet}
          size={size}
          rowSize={rowSize}
          name={name}
          options={options as ListItems<Value> | undefined}
          placeholder={placeholder}
          items={items}
        >
          {children}
        </PlainSelect>
      </OverlayProvider>
    </div>
  )
}

/** The non-searchable select: UI SDK's root, with the value mirrored for the field and the trigger. */
function PlainSelect<Value>({
  root,
  presenter,
  sheet,
  size,
  rowSize,
  name,
  options,
  placeholder,
  items,
  children,
}: {
  root: SelectRootProps<Value>
  presenter: {
    open: boolean
    onOpenChange: (open: boolean, details: SelectOpenChangeDetails) => void
  }
  sheet: boolean
  size: VariantProps<typeof selectTriggerVariants>['size']
  rowSize: RowSize
  name: SelectName
  options: ListItems<Value> | undefined
  placeholder: string | undefined
  items: SelectItems | undefined
  children: ReactNode
}): ReactElement {
  const {
    value,
    defaultValue,
    onValueChange,
    id,
    name: ownName,
    disabled: ownDisabled,
    modal,
    isItemEqualToValue,
    itemToStringLabel,
    itemToStringValue,
    ...native
  } = root
  const [picked, setPicked] = useState<Value | null>(defaultValue ?? null)
  const current = value === undefined ? picked : value
  const field = useFieldBridgeRoot({ name: ownName, disabled: ownDisabled })
  const toString = (entry: unknown): string =>
    itemToStringValue !== undefined && entry !== null && entry !== undefined
      ? itemToStringValue(entry as Value)
      : itemKey(entry)
  const equal = (item: unknown, other: unknown): boolean =>
    other !== null && other !== undefined && isItemEqualToValue !== undefined
      ? isItemEqualToValue(item as Value, other as Value)
      : Object.is(item, other)
  const flat = options === undefined ? undefined : flatOptions(options)
  const label = (entry: unknown): ReactNode => {
    const option = flat?.find((o) => equal(o.value, entry))
    if (option !== undefined) return <TriggerLabel option={option} />
    return itemLabel(items, entry, equal) ?? itemToStringLabel?.(entry as Value)
  }
  const blank = Array.isArray(items)
    ? itemEntries(items).find((item) => item.value === null)?.label
    : (items as Record<string, ReactNode> | undefined)?.['null']
  const state: SelectState = {
    blank,
    size,
    id,
    value: current,
    name: field.name,
    disabled: field.disabled,
    serialize: toString,
    equal,
    label,
  }
  const uiProps = {
    ...native,
    ...presenter,
    // A sheet is basalt's own modal layer: it dismisses, and the list inside it stays non-modal.
    ...(sheet ? { modal: false, dismissible: false } : { modal: modal ?? true }),
    ...(value !== undefined && { value }),
    ...(value === undefined && defaultValue !== undefined && { defaultValue }),
    ...(field.name !== undefined && { name: field.name }),
    ...(field.disabled && { disabled: true }),
    ...(isItemEqualToValue !== undefined && { isItemEqualToValue }),
    ...(itemToStringLabel !== undefined && { itemToLabel: itemToStringLabel }),
    itemToValue: toString,
    onValueChange: (next: Value | null, details: SelectChangeDetails): void => {
      onValueChange?.(next, details)
      if (!details.canceled) setPicked(() => next)
    },
  } as unknown as UiSelectProps<Value>
  return (
    <SelectContext value={state}>
      <UiSelect<Value> {...uiProps}>
        {options === undefined ? (
          children
        ) : (
          <>
            <SelectTrigger size={size} {...name}>
              <SelectValue {...(placeholder !== undefined && { placeholder })} />
            </SelectTrigger>
            <SelectContent>
              {options.map((entry, at) =>
                isGroup(entry) ? (
                  <UiSelectGroup key={`group:${at}`} data-name="option-group">
                    <UiSelectGroupLabel
                      data-name="option-group-label"
                      className={groupLabelVariants({ size: rowSize })}
                    >
                      {entry.label}
                    </UiSelectGroupLabel>
                    {entry.options.map((option) => (
                      <SelectRow key={toString(option.value)} option={option} size={rowSize} />
                    ))}
                  </UiSelectGroup>
                ) : (
                  <SelectRow key={toString(entry.value)} option={entry} size={rowSize} />
                ),
              )}
            </SelectContent>
          </>
        )}
      </UiSelect>
    </SelectContext>
  )
}

/** The root props a searchable select forwards to UI SDK's Combobox. */
type SearchRootProps = Pick<
  SelectRootProps<unknown>,
  | 'value'
  | 'defaultValue'
  | 'onValueChange'
  | 'open'
  | 'defaultOpen'
  | 'onOpenChange'
  | 'disabled'
  | 'readOnly'
  | 'required'
  | 'name'
  | 'form'
  | 'id'
  | 'isItemEqualToValue'
  | 'itemToStringValue'
>

/**
 * A select with a search field: UI SDK's Combobox with the input inside the popup, a trigger drawn
 * as the select's own, and the engine's rows (windowed past 100 when `virtual` is given).
 */
function SearchableSelect({
  naming: label,
  options,
  rank,
  size,
  rowSize,
  placeholder,
  empty,
  port,
  value,
  defaultValue,
  onValueChange,
  open,
  defaultOpen,
  onOpenChange,
  sheet,
  id,
  name: ownName,
  disabled: ownDisabled,
  isItemEqualToValue,
  itemToStringValue,
  ...root
}: SearchRootProps & {
  sheet: ReturnType<typeof useOverlayRoot<SelectOpenChangeDetails>>['overlay']
  port: ListVirtual | undefined
  naming: { 'aria-label': string } | { 'aria-labelledby': string }
  options: ListSource<unknown>
  rank: RankFn<ListOption<unknown>>
  size: 'md' | 'sm' | null | undefined
  rowSize: RowSize
  placeholder: string | undefined
  empty: ReactNode
}): ReactElement {
  const anchor = useRef<HTMLButtonElement | null>(null)
  const t = useMessages(select, common, base)
  const field = useFieldBridgeRoot({ name: ownName, disabled: ownDisabled })
  const {
    list,
    highlight,
    selectedIndex,
    virtual,
    root: engine,
  } = useListRoot({
    options,
    rank,
    value,
    defaultValue,
    onValueChange,
    open,
    defaultOpen,
    onOpenChange,
    searchInPopup: true,
    virtual: port,
  })
  const inputName = 'aria-label' in label ? label['aria-label'] : undefined
  const selected: unknown = engine.value
  const toString = itemToStringValue ?? itemKey
  const rows = (
    <>
      <ComboboxInput
        {...(inputName !== undefined
          ? { 'aria-label': inputName }
          : { 'aria-labelledby': (label as { 'aria-labelledby': string })['aria-labelledby'] })}
        // oxlint-disable-next-line jsx-a11y/no-autofocus -- the person opened this search field; a sheet moves the focus itself
        autoFocus={!sheet.sheet}
        data-name="select-search"
        placeholder={t('common.search')}
        className="mb-1 h-ctl w-full shrink-0 rounded-chip border border-input bg-field px-2 text-sm text-foreground focus-ring placeholder:text-faint"
      />
      <OptionListBody
        list={list}
        size={rowSize}
        kind="combobox"
        highlight={highlight}
        virtual={virtual}
        empty={empty}
        selectedIndex={selectedIndex}
      />
    </>
  )
  const contentClass = cn('relative', virtual !== undefined && 'overflow-hidden')
  return (
    <OverlayProvider value={sheet}>
      <ListCombobox
        {...(root as object)}
        {...engine}
        itemToValue={toString as (value: unknown) => string}
        {...(isItemEqualToValue !== undefined && { isItemEqualToValue })}
        {...(field.name !== undefined && { name: field.name })}
        {...(field.disabled && { disabled: true })}
        {...(sheet.sheet && { modal: false, dismissible: false })}
        button={() => anchor.current}
      >
        <SearchTrigger
          anchor={anchor}
          {...label}
          id={id}
          value={selected}
          serialized={selected === null || selected === undefined ? '' : toString(selected)}
          name={field.name}
          disabled={field.disabled}
          isEqual={isItemEqualToValue ?? Object.is}
          className={selectTriggerVariants({ size })}
        >
          {selected === null || selected === undefined ? (
            <span className="truncate text-faint">{placeholder}</span>
          ) : (
            <TriggerLabel option={list.find(selected) ?? { label: list.textOf(selected) }} />
          )}
          <Chevron />
        </SearchTrigger>
        {sheet.sheet ? (
          <ListSheet height="tall" finalFocus={() => anchor.current}>
            <ComboboxContent
              data-name="select-content"
              render={inFlow}
              // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
              className={cn(SHEET_LIST_CLASS, contentClass, 'static!')}
            >
              {rows}
            </ComboboxContent>
          </ListSheet>
        ) : (
          <PopupFrame
            kind="combobox"
            // the trigger: UI SDK's own anchor is the search field, which stands in this popup
            anchor={anchor}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a popover with a search field is a dialog, and UI SDK draws the element
            role="dialog"
            aria-label={t('base.popup.list')}
            data-name="select-content"
            className={cn(
              selectContentVariants(),
              'flex-col overflow-hidden open:flex',
              contentClass,
            )}
          >
            {rows}
          </PopupFrame>
        )}
      </ListCombobox>
    </OverlayProvider>
  )
}

/** The searchable select's trigger, bridged to a Base UI `Field` as the plain one is. */
function SearchTrigger({
  anchor,
  id,
  value,
  serialized,
  name,
  disabled,
  isEqual,
  className,
  children,
  'aria-label': ariaLabel,
  'aria-labelledby': labelledBy,
}: {
  /** What the popup is placed against. */
  anchor: RefObject<HTMLButtonElement | null>
  id: string | undefined
  value: unknown
  serialized: string
  name: string | undefined
  disabled: boolean
  isEqual: (item: unknown, value: unknown) => boolean
  className: string
  children: ReactNode
  'aria-label'?: string
  'aria-labelledby'?: string
}): ReactElement {
  const bridge = useFieldBridge({
    input: wrappedInput,
    id,
    value,
    serialized,
    name,
    disabled,
    isEqual,
    'aria-labelledby': labelledBy,
    'aria-describedby': undefined,
  })
  const { onFocus, onBlur, ...props } = bridge.props
  return (
    <ComboboxTrigger
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role, jsx-a11y/role-has-required-aria-props -- a button that opens a listbox is a combobox; UI SDK writes its aria-expanded and aria-controls
      role="combobox"
      {...(ariaLabel !== undefined && { 'aria-label': ariaLabel })}
      {...(labelledBy !== undefined && { 'aria-labelledby': labelledBy })}
      {...props}
      ref={mergeRefs(bridge.ref as Ref<HTMLButtonElement>, anchor)}
      onFocus={onFocus}
      onBlur={onBlur}
      data-name="select-trigger"
      className={className}
    >
      {children}
    </ComboboxTrigger>
  )
}

export type SelectTriggerProps = Omit<
  ComponentProps<typeof UiSelectTrigger>,
  'className' | 'children' | 'ref'
> &
  Layout &
  VariantProps<typeof selectTriggerVariants> &
  SelectName & { children?: ReactNode; ref?: Ref<HTMLButtonElement> | undefined }

/**
 * The closed control of a parts-form `Select`. It must be named: pass `aria-label` or
 * `aria-labelledby`, or a missing name fails to type-check.
 *
 * @example
 * <SelectTrigger aria-label="Stage"><SelectValue placeholder="Pick one" /></SelectTrigger>
 */
export function SelectTrigger({
  size,
  className,
  children,
  ref,
  onFocus,
  onBlur,
  ...props
}: SelectTriggerProps): ReactElement {
  const scope = useControlScope()
  const state = useSelectState()
  const given = props as {
    id?: string
    'aria-label'?: string
    'aria-labelledby'?: string
    'aria-describedby'?: string
  }
  const bridge = useFieldBridge({
    input: selectFormInput,
    id: given.id ?? state.id,
    value: state.value,
    serialized: state.serialize(state.value),
    name: state.name,
    disabled: state.disabled,
    isEqual: state.equal,
    'aria-labelledby': given['aria-labelledby'],
    'aria-describedby': given['aria-describedby'],
  })
  const { onFocus: fieldFocus, onBlur: fieldBlur, ...field } = bridge.props
  const { ref: bridgeRef } = bridge
  const merged = useCallback(
    (el: HTMLButtonElement | null) => {
      bridgeRef.current = el
      if (typeof ref === 'function') ref(el)
      else if (ref) ref.current = el
    },
    [bridgeRef, ref],
  )
  return (
    <UiSelectTrigger
      {...props}
      {...field}
      data-name="select-trigger"
      ref={merged}
      onFocus={(event) => {
        onFocus?.(event)
        fieldFocus()
      }}
      onBlur={(event) => {
        onBlur?.(event)
        fieldBlur(event)
      }}
      className={cn(selectTriggerVariants({ size: size ?? state.size ?? scope?.size }), className)}
    >
      {children}
      <Chevron />
    </UiSelectTrigger>
  )
}

export type SelectValueProps = Omit<
  ComponentProps<typeof UiSelectValue>,
  'className' | 'children'
> & {
  /** Layout only. */
  className?: string
  /** A node, or a function of the selected value (`null` while nothing is selected). */
  children?: ReactNode | { format(value: unknown): ReactNode }['format']
}

/**
 * The selected value inside the trigger; it shows the item's label, or `placeholder` while empty.
 *
 * @example
 * <SelectValue placeholder="Pick one" />
 */
export function SelectValue({
  className,
  placeholder,
  children,
  ...props
}: SelectValueProps): ReactElement {
  const state = useSelectState()
  const empty = placeholder ?? state.blank
  return (
    <UiSelectValue
      {...props}
      data-name="select-value"
      {...(typeof empty === 'string' && { placeholder: empty })}
      className={cn('truncate', className)}
    >
      {typeof children === 'function'
        ? (shown) => children(shown.value)
        : (children ??
          ((shown) => {
            // UI SDK counts `''` as nothing selected; an option of that value ("Any") still names it.
            if (state.value === '') return state.label('') || empty
            if (shown.placeholder) return empty
            return state.label(shown.value) ?? shown.label
          }))}
    </UiSelectValue>
  )
}

export type SelectContentProps = Omit<
  ComponentProps<typeof UiSelectContent>,
  'className' | 'children'
> &
  Layout & { children?: ReactNode }

/**
 * The popup, in the browser's top layer. It scrolls inside the room left on screen.
 *
 * @example
 * <SelectContent><SelectItem value="a">Alpha</SelectItem></SelectContent>
 */
export function SelectContent({
  className,
  children,
  onKeyDown,
  ...props
}: SelectContentProps): ReactElement {
  const overlay = useOverlay()
  if (overlay?.sheet === true) {
    const label = (props as { 'aria-label'?: string })['aria-label']
    return (
      <ListSheet {...(label !== undefined && { name: { 'aria-label': label } })}>
        <UiSelectContent
          {...props}
          {...(onKeyDown && { onKeyDown })}
          data-name="select-content"
          render={inFlow}
          // oxlint-disable-next-line basalt/tw-off-law -- UI SDK writes the position inline, which only !important outranks; no basalt-ui gap
          className={cn(SHEET_LIST_CLASS, 'static!')}
        >
          {children}
        </UiSelectContent>
      </ListSheet>
    )
  }
  return (
    <ControlScopeProvider value={null}>
      <UiSelectContent
        collisionPadding={POPUP_POSITIONER.collisionPadding}
        sideOffset={4}
        // Base UI's default, kept: a mouse opens the list with the selected row over the trigger.
        alignItemWithTrigger
        {...props}
        data-name="select-content"
        // UI SDK closes the list on the element; a Base UI dialog or sheet around it listens on the
        // document, and would close on the same Escape.
        onKeyDown={(event) => {
          onKeyDown?.(event)
          if (event.key === 'Escape') event.stopPropagation()
        }}
        className={cn(selectContentVariants(), className)}
      >
        {children}
      </UiSelectContent>
    </ControlScopeProvider>
  )
}

export type SelectItemProps = Omit<ComponentProps<typeof UiSelectItem>, 'className' | 'children'> &
  Layout &
  VariantProps<typeof selectItemVariants> & { children?: ReactNode }

/**
 * One option. The selected one carries a check.
 *
 * @example
 * <SelectItem value="a">Alpha</SelectItem>
 */
export function SelectItem({ size, className, children, ...props }: SelectItemProps): ReactElement {
  return (
    <UiSelectItem
      {...(typeof children === 'string' && { label: children })}
      {...props}
      data-name="select-item"
      className={cn(selectItemVariants({ size }), className)}
    >
      <UiSelectItemText className="min-w-0 flex-1 truncate">
        {() => <>{children}</>}
      </UiSelectItemText>
      <UiSelectItemIndicator className="flex">
        <CheckMark />
      </UiSelectItemIndicator>
    </UiSelectItem>
  )
}

export type SelectGroupProps = Omit<
  ComponentProps<typeof UiSelectGroup>,
  'className' | 'children'
> &
  Layout & {
    /** The group heading; it names the group for assistive tech. */
    label: ReactNode
    children?: ReactNode
  }

/**
 * A labelled run of items.
 *
 * @example
 * <SelectGroup label="Europe"><SelectItem value="de">Germany</SelectItem></SelectGroup>
 */
export function SelectGroup({
  className,
  label,
  children,
  ...props
}: SelectGroupProps): ReactElement {
  return (
    <UiSelectGroup
      {...props}
      data-name="select-group"
      {...(className !== undefined && { className })}
    >
      <UiSelectGroupLabel className={groupLabelVariants({ size: 'md' })}>
        {label}
      </UiSelectGroupLabel>
      {children}
    </UiSelectGroup>
  )
}
