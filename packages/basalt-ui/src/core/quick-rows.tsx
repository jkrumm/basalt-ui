/**
 * The labelled rows of icon-only buttons at the top of an object's menu (a date row, a priority row):
 * each row is one group of the menu, each button a menu item named by its label (an aria-label and a
 * tooltip), and the arrow keys move inside a row. It is drawn by the popup that loads lazily, so a card
 * with no open pays nothing for it.
 */
import { Fragment, useId } from 'react'
import type { KeyboardEvent, ReactElement } from 'react'
import { actionEnabled, actionReason } from './action'
import type { Action } from './action'
import { useActionRun } from './action-run-context'
import { cn } from './cn'
import { readLabel } from './label'
import { AppLink } from './link'
import { useLocale } from './use-locale'
import { MenuGroup, MenuItem, MenuSeparator } from '../ui/menu'
import { RichTooltip } from './rich-tooltip'

/** One row: its name and the actions drawn as icon buttons, in order. */
export type QuickRow = { label: string; actions: readonly Action[] }

const ITEM = '[role="menuitem"]:not([data-disabled])'

/**
 * The row is one stop for the up and down arrows: Left and Right move inside it (mirrored under
 * `dir="rtl"`), Down and Up leave it for the nearest item below or above, never one of its own.
 */
function rowKeys(event: KeyboardEvent<HTMLElement>): void {
  const row = event.currentTarget
  const own = [...row.querySelectorAll<HTMLElement>(ITEM)]
  const at = own.findIndex((el) => el === document.activeElement)
  if (at < 0) return
  const horizontal = event.key === 'ArrowRight' || event.key === 'ArrowLeft'
  if (horizontal) {
    const forward = (event.key === 'ArrowRight') !== (getComputedStyle(row).direction === 'rtl')
    event.preventDefault()
    event.stopPropagation()
    own[at + (forward ? 1 : -1)]?.focus()
    return
  }
  if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
  const down = event.key === 'ArrowDown'
  const menu = row.closest('[role="menu"]')
  const outside = [...(menu?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])].filter(
    (el) => !row.contains(el) && !el.hasAttribute('data-disabled'),
  )
  const edge = own[down ? own.length - 1 : 0]
  const beyond = outside.filter(
    (el) =>
      edge !== undefined &&
      Boolean(
        edge.compareDocumentPosition(el) &
        (down ? Node.DOCUMENT_POSITION_FOLLOWING : Node.DOCUMENT_POSITION_PRECEDING),
      ),
  )
  const next = down ? beyond[0] : beyond[beyond.length - 1]
  if (next === undefined) return
  event.preventDefault()
  event.stopPropagation()
  next.focus()
}

function QuickButton({ action, after }: { action: Action; after: () => void }): ReactElement {
  const locale = useLocale()
  const run = useActionRun()
  const label = readLabel(action.label, locale)
  const Icon = action.icon
  const reason = actionReason(action, undefined)
  const describedBy = useId()
  const common = {
    'aria-label': label,
    destructive: reason === undefined ? action.destructive : undefined,
    ...(reason === undefined && { disabled: !actionEnabled(action, undefined) }),
    className: cn(
      'size-8 shrink-0 justify-center p-0 pointer-coarse:size-11',
      reason !== undefined && 'text-muted-foreground',
    ),
  }
  const content =
    Icon === undefined ? (
      <span className="truncate px-1 text-xs">{label}</span>
    ) : (
      <Icon aria-hidden="true" size={16} />
    )
  return (
    <RichTooltip title={label} {...(reason !== undefined && { description: reason })}>
      {reason !== undefined ? (
        <MenuItem
          {...common}
          aria-disabled="true"
          aria-describedby={describedBy}
          closeOnClick={false}
          onClick={(event) => event.preventDefault()}
        >
          {content}
          <span id={describedBy} hidden>
            {reason}
          </span>
        </MenuItem>
      ) : action.href !== undefined ? (
        <MenuItem {...common} render={<AppLink href={action.href} />}>
          {content}
        </MenuItem>
      ) : (
        <MenuItem
          {...common}
          onClick={() => {
            after()
            run(action, undefined)
          }}
        >
          {content}
        </MenuItem>
      )}
    </RichTooltip>
  )
}

/** The rows, each a labelled group, then one separator before the menu's own entries. */
export function QuickRows({
  rows,
  after,
}: {
  rows: readonly QuickRow[]
  after: () => void
}): ReactElement {
  const shown = rows.filter((row) => row.actions.length > 0)
  return (
    <>
      {shown.map((row) => (
        <Fragment key={row.label}>
          <MenuGroup label={row.label}>
            <div
              role="presentation"
              data-slot="quick-row"
              className={cn('flex flex-wrap items-center gap-1 px-1 pb-1')}
              onKeyDown={rowKeys}
            >
              {row.actions.map((action) => (
                <QuickButton key={action.id} action={action} after={after} />
              ))}
            </div>
          </MenuGroup>
          <MenuSeparator />
        </Fragment>
      ))}
    </>
  )
}
