/**
 * The menu of the marks of a drawn part (a dot of a chart), in the card menus' native popover. Its own
 * module, loaded by a part that was given actions, so no other part carries it.
 */
import { useEffect, useId, useRef } from 'react'
import type { ReactElement } from 'react'
import type { Action } from './action'
import { POPOVER, PopoverItems, usePopoverContext } from './card-menu'
import type { ContextHandlers, ContextPoint } from './context-trigger'
import { isMenuKey } from './menu-key'
import { bindActions } from './standard-actions'

/**
 * The handlers of a part with something to offer in places only: where `takes` says no, the press goes
 * on as if the part had no menu, to the browser or to the card around it.
 */
function onlyWhere(
  h: ContextHandlers,
  host: HTMLElement,
  takes: (at: ContextPoint | null) => boolean,
): ContextHandlers {
  // The mark ends with the press: left on, a right click beside the dots would pass the card by.
  const unmark = (): void => {
    host.removeAttribute('data-context-trigger')
  }
  return {
    ...h,
    touchend: (e) => {
      unmark()
      h.touchend(e)
    },
    touchcancel: () => {
      unmark()
      h.touchcancel()
    },
    contextmenu: (e) => {
      if (takes({ x: e.clientX, y: e.clientY })) h.contextmenu(e)
    },
    keydown: (e) => {
      if (isMenuKey(e) && takes(null)) h.keydown(e)
    },
    touchstart: (e) => {
      const touch = e.touches[0]
      // Marked for this press alone: a card around the part reads it and leaves the press to it.
      const taken = touch !== undefined && takes({ x: touch.clientX, y: touch.clientY })
      host.toggleAttribute('data-context-trigger', taken)
      if (taken) h.touchstart(e)
      else h.touchcancel()
    },
  }
}

/**
 * A right click, a long press and Shift+F10 on the element it is drawn in open the `actions` of the
 * record there: `recordAt` names the mark at a point, or the focused one for a key (`null`). Where it
 * names none, the press is not the part's.
 */
export function PointMenu<R>({
  actions,
  recordAt,
}: {
  actions: readonly Action<R>[]
  recordAt: (at: ContextPoint | null, host: HTMLElement) => R | null
}): ReactElement {
  const id = useId()
  // The gate is bound once: it reads the record of the last commit, so a key finds today's focus.
  const latest = useRef(recordAt)
  useEffect(() => {
    latest.current = recordAt
  })
  const entries = usePopoverContext(
    id,
    (popover) => popover.parentElement,
    true,
    (host, at) => {
      const record = recordAt(at, host)
      return record === null ? [] : bindActions(actions, record)
    },
    (handlers, host) => onlyWhere(handlers, host, (at) => latest.current(at, host) !== null),
  )
  return (
    <div id={id} popover="auto" data-slot="point-menu" className={POPOVER}>
      <PopoverItems
        entries={entries}
        own={entries.length}
        close={() => document.getElementById(id)?.hidePopover()}
      />
    </div>
  )
}
