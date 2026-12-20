/**
 * The entries of an object's menu that a plain action list cannot draw: a submenu of choices and an
 * action that carries a tick. It is imported by the lazily loaded popup alone, so a table, a tree or a
 * nav that draws `actionMenuItems` pays nothing for the submenu or the checkbox row.
 */
import { Fragment, useState } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { actionEnabled, isSubmenu } from './action'
import type { CheckedAction, MenuEntry, SubmenuAction } from './action'
import { actionMenuItems } from './action-menu-items'
import { AppLink } from './link'
import { LabelText } from './label-text'
import { readLabel } from './label'
import { common } from './messages/common'
import { select } from './messages/select'
import { useMessages } from './messages/use-messages'
import { useLocale } from './use-locale'
import { Menu } from '../ui/base-menu'
import { Input } from '../ui/input'
import { MenuCheckboxItem, MenuItem, MenuSub } from '../ui/menu'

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
  return entries.map((entry): ReactElement => {
    if (isSubmenu(entry)) return <EntrySubmenu key={entry.id} entry={entry} options={options} />
    if (ticked(entry)) {
      const Icon = entry.icon
      return (
        <MenuCheckboxItem
          key={entry.id}
          disabled={!actionEnabled(entry, undefined)}
          aria-busy={entry.loading?.(undefined) === true || undefined}
          checked={entry.checked === true}
          closeOnClick
          render={entry.href === undefined ? undefined : <AppLink href={entry.href} />}
          onCheckedChange={() => {
            options.after?.()
            void entry.run?.()
          }}
        >
          <span className="min-w-0 flex-1 truncate">
            <LabelText label={entry.label} />
          </span>
          {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
        </MenuCheckboxItem>
      )
    }
    return <Fragment key={entry.id}>{actionMenuItems([entry], undefined, options)}</Fragment>
  })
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
  return <MenuSub {...row}>{entryMenuItems(entry.items, options)}</MenuSub>
}

/**
 * A submenu on Base UI's filterable menu: the field holds the focus and the list is walked with
 * `aria-activedescendant`, the first match highlighted while text is typed, so Enter runs it. The
 * popup and, on a phone, the sheet keep one size while the matches change.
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
  const locale = useLocale()
  const t = useMessages(select, common)
  const [query, setQuery] = useState('')
  const text = query.trim()
  const { onCreate } = entry
  const creatable =
    onCreate !== undefined &&
    text !== '' &&
    !entry.items.some((item) => readLabel(item.label, locale).toLowerCase() === text.toLowerCase())
  return (
    <Menu.FilterProvider autoHighlight locale={locale} value={query} onValueChange={setQuery}>
      <MenuSub label={label} icon={icon}>
        <Menu.Input
          render={<Input />}
          aria-label={t('common.search')}
          placeholder={t('common.search')}
        />
        <Menu.Empty className="px-2 py-1.5 text-sm text-muted-foreground empty:hidden">
          {t('select.empty')}
        </Menu.Empty>
        <Menu.List className="mt-1 max-h-64 w-56 overflow-y-auto outline-none in-data-[present=sheet]:h-80 in-data-[present=sheet]:max-h-[50dvh] in-data-[present=sheet]:w-full">
          {entryMenuItems(entry.items, options)}
          {creatable && (
            <MenuItem
              onClick={() => {
                options.after?.()
                void onCreate(text, undefined)
              }}
            >
              <span className="min-w-0 flex-1 truncate">{t('combobox.create', text)}</span>
            </MenuItem>
          )}
        </Menu.List>
      </MenuSub>
    </Menu.FilterProvider>
  )
}
