/**
 * The entries of an object's menu that a plain action list cannot draw: a submenu of choices and an
 * action that carries a tick. It is imported by the lazily loaded popup alone, so a table, a tree or a
 * nav that draws `actionMenuItems` pays nothing for the submenu or the checkbox row.
 */
import { cn } from './cn'
import { confirmsComposition } from './commit-key'
import { foldText } from './list/rank'
import { Fragment, use, useId, useState } from 'react'
import type { KeyboardEvent, MouseEvent, ReactElement, ReactNode } from 'react'
import { actionEnabled, actionNote, actionReason, isSubmenu } from './action'
import type { CheckedAction, MenuEntry, SubmenuAction } from './action'
import { actionMenuItems, underMore } from './action-menu-items'
import { useActionLine } from './action-reason'
import { useActionRun } from './action-run-context'
import { AppLink } from './link'
import type { LinkHref } from './ports'
import { LabelText } from './label-text'
import { readLabel } from './label'
import { common } from './messages/common'
import { select } from './messages/select'
import { useMessages } from './messages/use-messages'
import { useLocale } from './use-locale'
import { CheckMark } from './list/option-row'
import { MenuCloseContext } from './menu-close'
import { Input } from '../ui/input'
import { MenuCheckboxItem, MenuSub, menuItemVariants } from '../ui/menu'

/** What an entry's rows need from the menu: `after` runs once an action has run. */
type Options = { after?: () => void; chords?: boolean }

function ticked(entry: MenuEntry): entry is CheckedAction & { checked: boolean } {
  return !isSubmenu(entry) && 'checked' in entry && entry.checked !== undefined
}

/**
 * A group's rows: an action as `actionMenuItems` draws it, one with `checked` set as a toggle row
 * (the current choice carries the tick; it closes the menu once chosen) and a submenu as a nested
 * list, filterable where the entry asks for it.
 */
export function entryMenuItems(entries: readonly MenuEntry[], options: Options): ReactNode {
  return underMore(entryRows(entries, options))
}

/** The rows with no fold: a submenu's choices are one list to pick from, all of them in it. */
function entryRows(entries: readonly MenuEntry[], options: Options): ReactElement[] {
  return entries.map((entry): ReactElement => {
    if (isSubmenu(entry)) return <EntrySubmenu key={entry.id} entry={entry} options={options} />
    if (ticked(entry)) return <TickedItem key={entry.id} entry={entry} options={options} />
    return <Fragment key={entry.id}>{actionMenuItems([entry], undefined, options)}</Fragment>
  })
}

function TickedItem({ entry, options }: { entry: CheckedAction; options: Options }): ReactElement {
  const Icon = entry.icon
  const reason = actionReason(entry, undefined)
  const line = actionNote(entry, undefined)
  const { names, lines, sign } = useActionLine({
    line,
    reason: reason !== undefined,
    toChat: entry.toChat,
  })
  const label = <LabelText label={entry.label} />
  return (
    <MenuCheckboxItem
      {...names}
      {...(reason === undefined
        ? { disabled: !actionEnabled(entry, undefined), closeOnClick: true }
        : {
            'aria-disabled': true,
            closeOnClick: false,
            className: 'text-muted-foreground',
          })}
      aria-busy={entry.loading?.(undefined) === true || undefined}
      checked={entry.checked === true}
      {...(entry.href !== undefined &&
        reason === undefined && { render: <AppLink href={entry.href} /> })}
      onCheckedChange={() => {
        if (reason !== undefined) return
        options.after?.()
        void entry.run?.()
      }}
    >
      {line === undefined ? <span className="min-w-0 flex-1 truncate">{label}</span> : lines(label)}
      {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
      {sign}
    </MenuCheckboxItem>
  )
}

function EntrySubmenu({
  entry,
  options,
}: {
  entry: SubmenuAction
  options: Options
}): ReactElement {
  const locale = useLocale()
  const Icon = entry.icon
  const row = {
    label: readLabel(entry.label, locale),
    icon: Icon === undefined ? undefined : <Icon aria-hidden="true" size={16} />,
  }
  if (entry.search === true || entry.onCreate !== undefined)
    return <SearchSubmenu {...row} entry={entry} options={options} />
  return <MenuSub {...row}>{entryRows(entry.items, options)}</MenuSub>
}

/** One entry's row in a filtered submenu. */
function SearchEntry({ item, row }: { item: CheckedAction; row: SearchRow }): ReactElement {
  const Icon = item.icon
  const reason = actionReason(item, undefined)
  const line = actionNote(item, undefined)
  const { names, lines, sign } = useActionLine({
    line,
    reason: reason !== undefined,
    toChat: item.toChat,
  })
  const label = <LabelText label={item.label} />
  return (
    <SearchItem
      names={names}
      checked={item.checked}
      destructive={reason === undefined ? item.destructive : undefined}
      busy={item.loading?.(undefined)}
      href={reason === undefined ? item.href : undefined}
      row={row}
      muted={reason !== undefined}
    >
      {line === undefined ? <span className="min-w-0 flex-1 truncate">{label}</span> : lines(label)}
      {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
      {sign}
      {ticked(item) && item.checked === true && <CheckMark />}
    </SearchItem>
  )
}

/** One row of the filtered list; the field keeps the focus, so it is highlighted and never focused. */
type SearchRow = {
  id: string
  disabled: boolean
  highlighted: boolean
  onPick: () => void
  onPoint: () => void
}

function SearchItem({
  checked,
  destructive,
  busy,
  href,
  row,
  names,
  muted,
  children,
}: {
  /** The ids that name a row with a reason, and describe it. */
  names?: { 'aria-labelledby'?: string; 'aria-describedby'?: string } | undefined
  muted?: boolean | undefined
  /** Set for a row that shows a tick. */
  checked?: boolean | undefined
  destructive?: boolean | undefined
  busy?: boolean | undefined
  href?: LinkHref | undefined
  row: SearchRow
  children: ReactNode
}): ReactElement {
  const props = {
    id: row.id,
    role: checked === undefined ? 'menuitem' : 'menuitemcheckbox',
    ...(checked !== undefined && { 'aria-checked': checked }),
    ...names,
    // A row with a reason keeps its full ink for the reason: grey, not faded.
    ...(row.disabled && { 'aria-disabled': true, ...(muted !== true && { 'data-disabled': '' }) }),
    ...(busy === true && { 'aria-busy': true }),
    ...(row.highlighted && { 'data-highlighted': '' }),
    'data-name': 'menu-search-item',
    className: cn(menuItemVariants({ destructive }), muted === true && 'text-muted-foreground'),
    // the field keeps the focus: a press on a row must not take it
    onMouseDown: (event: MouseEvent) => event.preventDefault(),
    onPointerMove: row.onPoint,
    onClick: (event: MouseEvent) => {
      if (row.disabled) return event.preventDefault()
      row.onPick()
    },
  }
  return href === undefined ? (
    <div {...props}>{children}</div>
  ) : (
    <AppLink href={href} {...props}>
      {children}
    </AppLink>
  )
}

/**
 * A submenu with a field above its items: the field holds the focus and the list is walked with
 * `aria-activedescendant`, the first match highlighted, so Enter runs it. The popup and, on a
 * phone, the sheet keep one size while the matches change.
 */
function SearchSubmenu({
  label,
  icon,
  entry,
  options,
}: {
  label: string
  icon: ReactNode
  entry: SubmenuAction
  options: Options
}): ReactElement {
  return (
    <MenuSub label={label} icon={icon}>
      <SearchList label={label} entry={entry} options={options} />
    </MenuSub>
  )
}

/** The open submenu's field and rows: mounted with them, so each opening starts unfiltered. */
function SearchList({
  label,
  entry,
  options,
}: {
  label: string
  entry: SubmenuAction
  options: Options
}): ReactElement {
  const locale = useLocale()
  const t = useMessages(select, common)
  const run = useActionRun()
  const close = use(MenuCloseContext)
  const listId = useId()
  const [query, setQuery] = useState('')
  const [at, setAt] = useState(0)
  const text = query.trim()
  const { onCreate } = entry
  const needle = foldText(text, locale)
  const found = entry.items.filter((item) =>
    foldText(readLabel(item.label, locale), locale).includes(needle),
  )
  const creatable =
    onCreate !== undefined &&
    text !== '' &&
    !entry.items.some((item) => readLabel(item.label, locale).toLowerCase() === text.toLowerCase())
  const count = found.length + (creatable ? 1 : 0)
  const active = Math.min(at, count - 1)
  const rowId = (index: number): string => `${listId}-${index}`
  const row = (index: number, disabled: boolean, pick: () => void): SearchRow => ({
    id: rowId(index),
    disabled,
    highlighted: index === active,
    onPoint: () => setAt(index),
    onPick: () => {
      options.after?.()
      close()
      pick()
    },
  })
  // the field keeps the focus, so nothing scrolls the list to the highlighted row by itself
  const step = (to: number, field: HTMLInputElement): void => {
    setAt(to)
    field.ownerDocument.getElementById(rowId(to))?.scrollIntoView?.({ block: 'nearest' })
  }
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    // Escape closes the submenu and Tab leaves it: the menu's keys, all others are the field's
    if (event.key === 'Escape' || event.key === 'Tab') return
    // at the start of the field the arrow that goes back closes the submenu
    const field = event.currentTarget
    const back = getComputedStyle(field).direction === 'rtl' ? 'ArrowRight' : 'ArrowLeft'
    if (event.key === back && field.selectionStart === 0 && field.selectionEnd === 0) return
    event.stopPropagation()
    if (confirmsComposition(event) || count === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      step((active + 1) % count, field)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      step((active - 1 + count) % count, field)
    } else if (event.key === 'Enter') {
      event.preventDefault()
      event.currentTarget.ownerDocument.getElementById(rowId(active))?.click()
    }
  }
  return (
    <>
      <Input
        ref={focusOnMount}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a text field that steers a list of menu rows: no native element is that
        role="combobox"
        aria-expanded="true"
        aria-controls={listId}
        {...(count > 0 && { 'aria-activedescendant': rowId(active) })}
        aria-label={t('common.search')}
        placeholder={t('common.search')}
        autoComplete="off"
        value={query}
        onChange={(event) => {
          setQuery(event.currentTarget.value)
          setAt(0)
          // the first match is highlighted again: back to the top of the list it heads
          const list = event.currentTarget.ownerDocument.getElementById(listId)
          if (list !== null) list.scrollTop = 0
        }}
        onKeyDown={onKeyDown}
      />
      {count === 0 && (
        <p className="px-2 py-1.5 text-sm text-muted-foreground">{t('select.empty')}</p>
      )}
      <div
        id={listId}
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- rows of a menu are grouped by role; a fieldset is for form fields
        role="group"
        aria-label={label}
        className="mt-1 max-h-64 w-full overflow-y-auto in-data-[present=sheet]:h-80 in-data-[present=sheet]:max-h-[50dvh]"
      >
        {found.map((item, index) => (
          <SearchEntry
            key={item.id}
            item={item}
            row={row(index, !actionEnabled(item, undefined), () => {
              if (ticked(item)) void item.run?.()
              else run(item, undefined)
            })}
          />
        ))}
        {creatable && (
          <SearchItem row={row(found.length, false, () => void onCreate(text, undefined))}>
            <span className="min-w-0 flex-1 truncate">{t('combobox.create', text)}</span>
          </SearchItem>
        )}
      </div>
    </>
  )
}

/** The field takes the focus as its submenu opens, after UI SDK has placed it. */
function focusOnMount(input: HTMLInputElement | null): void {
  // a list sheet holds the focus itself, which leaves the on-screen keyboard down until a tap
  if (input !== null && input.closest('[data-list-sheet]') === null) {
    requestAnimationFrame(() => input.focus())
  }
}
