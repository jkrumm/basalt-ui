import type { ComponentProps, ReactElement, ReactNode } from 'react'
import { actionEnabled, actionNote, actionReason, MAX_ACTION_LINES } from './action'
import { useActionLine } from './action-reason'
import { useActionRun } from './action-run-context'
import type { Action } from './action'
import { chordAria, parseChordSequence } from './chord'
import { ChordKeys } from './chord-keys'
import { LabelText } from './label-text'
import { AppLink } from './link'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'
import { MenuItem, MenuSub } from '../ui/menu'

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
 * a link opens through the installed `LinkComponent`, an action that is not enabled is disabled, or
 * grey with its reason under it (still reached by the arrows, choosing it does nothing), a loading
 * one busy, a destructive one in the destructive ink. Past seven the rest stand under More.
 * `after` runs once an action has run.
 */
export function actionMenuItems<R>(
  actions: readonly Action<R>[],
  record: R,
  options: { after?: () => void; chords?: boolean } = {},
): ReactNode {
  const rows = actions.map((action) => (
    <ActionItem key={action.id} action={action} record={record} {...options} />
  ))
  return underMore(rows)
}

/** A menu's lines, those past seven under More. */
export function underMore(rows: readonly ReactElement[]): ReactNode {
  if (rows.length <= MAX_ACTION_LINES) return rows
  return [
    ...rows.slice(0, MAX_ACTION_LINES),
    <MoreItems key="more">{rows.slice(MAX_ACTION_LINES)}</MoreItems>,
  ]
}

function MoreItems({ children }: { children: ReactNode }): ReactElement {
  const t = useMessages(common)
  return <MenuSub label={t('common.more')}>{children}</MenuSub>
}

/** One action's line. */
function ActionItem<R>({
  action,
  record,
  after,
  chords = false,
}: {
  action: Action<R>
  record: R
  after?: (() => void) | undefined
  chords?: boolean | undefined
}): ReactElement {
  const Icon = action.icon
  const loading = action.loading?.(record) === true
  const reason = actionReason(action, record)
  const line = actionNote(action, record)
  const { names, lines, sign } = useActionLine({
    line,
    reason: reason !== undefined,
    toChat: action.toChat,
  })
  const label = <LabelText label={action.label} />
  const content = (
    <>
      {line === undefined ? <span className="min-w-0 flex-1 truncate">{label}</span> : lines(label)}
      {Icon !== undefined && <Icon aria-hidden="true" size={16} />}
      {sign}
      {/* A chord that does nothing now is not printed: its room is the reason's. */}
      {chords && action.chord !== undefined && reason === undefined && (
        <span aria-hidden="true" className="contents">
          <ChordKeys chord={action.chord} />
        </span>
      )}
    </>
  )
  // Not `disabled`: the line keeps its place in the arrow order, so its reason can be read.
  if (reason !== undefined)
    return (
      <MenuItem
        {...names}
        aria-disabled="true"
        closeOnClick={false}
        onClick={(event) => event.preventDefault()}
        className={REASON_LINE}
      >
        {content}
      </MenuItem>
    )
  const common = {
    ...(chords && action.chord !== undefined && keyshortcuts(action.chord)),
    ...names,
    destructive: action.destructive,
    disabled: !actionEnabled(action, record),
  }
  if (action.href !== undefined)
    return (
      <MenuItem {...common} render={<AppLink href={action.href} />}>
        {content}
      </MenuItem>
    )
  return (
    <RunItem action={action} record={record} common={common} loading={loading} after={after}>
      {content}
    </RunItem>
  )
}

/** A line that says why it cannot be done: grey, the reason readable at full ink. */
const REASON_LINE = 'text-muted-foreground'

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
