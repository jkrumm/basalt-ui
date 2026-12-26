import { useLayoutEffect, useRef } from 'react'

export type QueueOptions = {
  /** The listed ids in the order the list shows them; `undefined` while the list loads. */
  ids: readonly string[] | undefined
  /** The open item's id; `null` when none is open. */
  open: string | null
  /** Opens an item, or closes the reader on `null`. */
  onOpen: (id: string | null) => void
  /** What the list is a list of (folder, filter, search): a change of it moves nothing. */
  view: string
}

/**
 * Work a list item by item: when the open item leaves the list (done, archived, deleted), `onOpen`
 * gets the nearest item after it that remains, else the nearest before it, else `null`. A link to an
 * item that is not listed, a change of `view` and a loading list move nothing. Use it only where the
 * act that removes an item offers Undo (`notify` with `undo`).
 *
 * @useWhen a reader works through a list and each act takes the open item out of it
 * @neverWhen the act has no Undo: leave its result on screen until the reader moves on
 * @instead notify
 *
 * @example
 * useQueue({ ids: listed?.map((m) => m.id), open: openId, onOpen: setOpenId, view: folder })
 */
export function useQueue({ ids, open, onOpen, view }: QueueOptions): void {
  const last = useRef<{ ids: readonly string[]; view: string } | undefined>(undefined)
  // No dependency list: an app builds `ids` on each render, and the ref already tells what changed.
  useLayoutEffect(() => {
    if (ids === undefined) return
    const before = last.current
    last.current = { ids, view }
    if (before === undefined || before.view !== view || open === null) return
    const at = before.ids.indexOf(open)
    if (at === -1 || ids.includes(open)) return
    const left = new Set(ids)
    const remains = (id: string): boolean => left.has(id)
    onOpen(
      before.ids.slice(at + 1).find(remains) ?? before.ids.slice(0, at).findLast(remains) ?? null,
    )
  })
}
