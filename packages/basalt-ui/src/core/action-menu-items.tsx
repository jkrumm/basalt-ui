import type { ReactNode } from 'react'
import { actionEnabled } from './action'
import type { Action } from './action'
import { ChordKeys } from './chord-keys'
import { LabelText } from './label-text'
import { AppLink } from './link'
import { MenuItem } from '../ui/menu'

/**
 * The rows of a menu of actions on one record, drawn alike in every Menu-based menu (a table row's
 * "..." and right-click menu, a kanban card's, an inner-nav item's): the label, the icon and, where
 * the part binds its actions' chords (`chords`: a table's rows), the chord;
 * a link opens through the installed `LinkComponent`, an action that is not enabled is disabled, a
 * loading one busy, a destructive one in the destructive ink. `after` runs once an action has run.
 */
export function actionMenuItems<R>(
  actions: readonly Action<R>[],
  record: R,
  options: { after?: () => void; chords?: boolean } = {},
): ReactNode {
  const { after, chords = false } = options
  return actions.map((action) => {
    const Icon = action.icon
    const loading = action.loading?.(record) === true
    const content = (
      <>
        <span className="min-w-0 flex-1 truncate">
          <LabelText label={action.label} />
        </span>
        {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
        {chords && action.chord !== undefined && <ChordKeys chord={action.chord} />}
      </>
    )
    const common = {
      destructive: action.destructive,
      disabled: !actionEnabled(action, record),
    }
    if (action.href !== undefined)
      return (
        // oxlint-disable-next-line jsx-a11y/control-has-associated-label -- MenuItem passes its children into the link
        <MenuItem key={action.id} {...common} render={<AppLink href={action.href} />}>
          {content}
        </MenuItem>
      )
    return (
      <MenuItem
        key={action.id}
        {...common}
        aria-busy={loading || undefined}
        onClick={() => {
          after?.()
          void action.run?.(record)
        }}
      >
        {content}
      </MenuItem>
    )
  })
}
