import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { actionEnabled } from './action'
import { useActionRun } from './action-run-context'
import type { Action } from './action'
import { chordAria, parseChordSequence } from './chord'
import { ChordKeys } from './chord-keys'
import { LabelText } from './label-text'
import { AppLink } from './link'
import { MenuItem } from '../ui/menu'

/** `aria-keyshortcuts` for a one-step chord; a sequence (`g n`) has no spelling there and is named by its label. */
function keyshortcuts(chord: string): { 'aria-keyshortcuts'?: string } {
  const steps = parseChordSequence(chord)
  return steps.length === 1 && steps[0] !== undefined
    ? { 'aria-keyshortcuts': chordAria(steps[0]) }
    : {}
}

/**
 * The rows of a menu of actions on one record, drawn alike in every Menu-based menu (a table row's
 * "..." and right-click menu, a kanban card's, an inner-nav item's): the label, the icon and, where
 * the part binds its actions' chords (`chords`: a table's rows), the chord, drawn for the eye and named
 * to assistive tech as the item's `aria-keyshortcuts`, so the item's name is its label alone;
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
        {chords && action.chord !== undefined && (
          <span aria-hidden="true" className="contents">
            <ChordKeys chord={action.chord} />
          </span>
        )}
      </>
    )
    const common = {
      destructive: action.destructive,
      disabled: !actionEnabled(action, record),
      ...(chords && action.chord !== undefined && keyshortcuts(action.chord)),
    }
    if (action.href !== undefined)
      return (
        <MenuItem key={action.id} {...common} render={<AppLink href={action.href} />}>
          {content}
        </MenuItem>
      )
    return (
      <RunItem
        key={action.id}
        action={action}
        record={record}
        common={common}
        loading={loading}
        after={after}
      >
        {content}
      </RunItem>
    )
  })
}

/** A handler's item: it runs through the nearest `ActionRunScope`, which asks first where the action says so. */
function RunItem<R>({
  action,
  record,
  common,
  loading,
  after,
  children,
}: {
  action: Action<R>
  record: R
  common: ComponentProps<typeof MenuItem>
  loading: boolean
  after: (() => void) | undefined
  children: ReactNode
}): ReactElement {
  const run = useActionRun()
  return (
    <MenuItem
      {...common}
      aria-busy={loading || undefined}
      onClick={() => {
        after?.()
        run(action, record)
      }}
    >
      {children}
    </MenuItem>
  )
}
