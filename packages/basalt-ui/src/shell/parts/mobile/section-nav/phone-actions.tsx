/**
 * The global actions an app marks `mobile: 'more'`: the phone header leaves them out, so the rail
 * behind More draws one row each at its foot, above search, at the rail's row height. A `button`
 * returns the app, then runs; a `popover` opens its content from its row and a `custom` action
 * renders in place, both with More open.
 */
import type { MouseEvent, ReactElement } from 'react'
import { useFormat } from '../../../../core/format'
import { CountBadge } from '../../../../ui/badge'
import { Popover, PopoverContent, PopoverTrigger } from '../../../../ui/popover'
import type { GlobalAction, ShellBox } from '../../../contract'

/** The box of a `custom` or `popover` action here: one rail row on a compact screen. */
const BOX: ShellBox = { height: 32, sizeClass: 'compact' }

const ROW =
  'flex h-8 w-full min-w-0 touch-manipulation items-center gap-2 rounded-ctrl px-2.5 text-start text-sm text-muted-foreground outline-none hover:bg-accent hover:text-foreground focus-ring'

function Lead({ action }: { action: Exclude<GlobalAction, { kind: 'custom' }> }): ReactElement {
  const Icon = action.icon
  return (
    <>
      <span className="grid size-6 shrink-0 place-items-center">
        <Icon className="size-icon" aria-hidden />
      </span>
      <span className="min-w-0 flex-1 truncate">{action.label}</span>
    </>
  )
}

function ActionRow({ action, close }: { action: GlobalAction; close: () => void }): ReactElement {
  const format = useFormat()
  if (action.kind === 'custom') {
    return (
      // Clipped to one row, with the focus ring's room around it, as in the header: the 4 px vertical padding
      // is the room, and the 40 px box is a 32 px row by its vertical margins.
      <div className="-my-1 flex h-10 min-w-0 items-center overflow-hidden px-2.5 py-1">
        {action.render(BOX)}
      </div>
    )
  }
  if (action.kind === 'button') {
    return (
      <button
        type="button"
        className={ROW}
        onClick={() => {
          close()
          action.onClick()
        }}
      >
        <Lead action={action} />
      </button>
    )
  }
  const count = action.badge ?? 0
  // The panel is portalled out of the rail, so the rail's own link listener never sees its links.
  const onClick = (event: MouseEvent<HTMLDivElement>): void => {
    if (event.target instanceof Element && event.target.closest('a[href]') !== null) close()
  }
  return (
    <Popover>
      <PopoverTrigger
        aria-label={count > 0 ? `${action.label} (${format.number(count)})` : action.label}
        className={ROW}
      >
        <Lead action={action} />
        {count > 0 && <CountBadge count={count} />}
      </PopoverTrigger>
      <PopoverContent aria-label={action.label} side="top" align="start" onClick={onClick}>
        {action.content(BOX)}
      </PopoverContent>
    </Popover>
  )
}

export function PhoneActions({
  actions,
  close,
}: {
  actions: readonly GlobalAction[]
  close: () => void
}): ReactElement | null {
  const rows = actions.filter((action) => action.mobile === 'more')
  if (rows.length === 0) return null
  return (
    <div data-slot="shell-phone-actions" className="flex shrink-0 flex-col gap-px px-1.5">
      {rows.map((action) => (
        <ActionRow key={action.id} action={action} close={close} />
      ))}
    </div>
  )
}
