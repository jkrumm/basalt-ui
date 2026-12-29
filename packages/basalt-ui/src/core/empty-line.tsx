/**
 * The one-line empty state: `EmptyState` `tier="line"` and the flat `RowList` draw it. It sits in
 * `core` because no composite imports another.
 */
import type { ReactElement } from 'react'
import { AppLink } from './link'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'
import type { CardAction, Empty } from './phase'

const ACT = 'shrink-0 border-0 bg-transparent p-0 link'

export function EmptyLine({ cause, action, filtered }: Omit<Empty, 'when'>): ReactElement {
  const t = useMessages(common)
  return (
    <div
      data-slot="empty-state"
      data-tier="line"
      className="flex h-8 min-w-0 items-center gap-2 text-sm text-faint"
    >
      <p data-slot="empty-state-why" title={cause} className="m-0 truncate">
        {cause}
      </p>
      {filtered === undefined ? (
        action !== undefined && <Act action={action} />
      ) : (
        <Act action={{ label: t('common.clearFilters'), onClick: filtered.reset }} />
      )}
    </div>
  )
}

/** The line's one act: a link or a button, in the text's own size. */
function Act({ action }: { action: CardAction }): ReactElement {
  const props = { 'data-slot': 'empty-state-action', className: ACT }
  if ('href' in action) {
    return (
      <AppLink {...props} href={action.href}>
        {action.label}
      </AppLink>
    )
  }
  return (
    <button {...props} type="button" onClick={action.onClick}>
      {action.label}
    </button>
  )
}
