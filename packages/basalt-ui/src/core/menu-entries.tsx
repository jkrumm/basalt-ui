/**
 * The entries of an object's menu that a plain action list cannot draw: a submenu of choices and an
 * action that carries a tick. It is imported by the lazily loaded popup alone, so a table, a tree or a
 * nav that draws `actionMenuItems` pays nothing for the submenu or the checkbox row.
 */
import { Fragment } from 'react'
import type { ReactElement, ReactNode } from 'react'
import { actionEnabled, isSubmenu } from './action'
import type { CheckedAction, MenuEntry, SubmenuAction } from './action'
import { actionMenuItems } from './action-menu-items'
import { LabelText } from './label-text'
import { readLabel } from './label'
import { useLocale } from './use-locale'
import { MenuCheckboxItem, MenuSub } from '../ui/menu'

/** What an entry's rows need from the menu: `after` runs once an action has run. */
type Options = { after?: () => void; chords?: boolean }

function ticked(entry: MenuEntry): entry is CheckedAction & { run: () => void | Promise<void> } {
  return (
    !isSubmenu(entry) &&
    'checked' in entry &&
    entry.checked !== undefined &&
    entry.run !== undefined
  )
}

/**
 * A group's rows: an action as `actionMenuItems` draws it, one with `checked` set as a toggle row
 * (the current choice carries the tick; it closes the menu once run) and a submenu as a nested list.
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
          onCheckedChange={() => {
            options.after?.()
            void entry.run()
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
  return (
    <MenuSub
      label={readLabel(entry.label, locale)}
      icon={Icon === undefined ? undefined : <Icon aria-hidden="true" size={16} />}
    >
      {entryMenuItems(entry.items, options)}
    </MenuSub>
  )
}
