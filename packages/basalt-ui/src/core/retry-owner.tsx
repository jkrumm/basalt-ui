import { useLayoutEffect, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { common } from './messages/common'
import { useMessages } from './messages/use-messages'

/**
 * One Retry for frames that share a source. Internal: no barrel exports it.
 *
 * The shared source is the `retry` function itself (the one `Phase` object a page hands to every
 * frame, or the stable wrapper `resolvePhase` makes per query `refetch`). Of the frames whose error
 * arm shows the same `retry`, the first to mount draws the button and the rest say where it is
 * (`RetryElsewhere`, naming the owner's frame); when the owner unmounts the next one takes over. A
 * `ChartCard` takes no part: a card holding a query is read alone (its own shot, its own corner of
 * the page), so its error arm always draws Retry.
 */
type Member = {
  set: (owner: boolean, ownerName: string | undefined) => void
  name: string | undefined
}

const groups = new WeakMap<() => void, Member[]>()

function sync(members: readonly Member[]): void {
  const ownerName = members[0]?.name
  members.forEach((member, i) => {
    member.set(i === 0, ownerName)
  })
}

/** Whether this frame draws the Retry, and, when it does not, the frame that does. */
export type RetryRole = { readonly owner: boolean; readonly ownerName: string | undefined }

/**
 * The frame's part in one Retry. A frame with no retry, or none beside it, is its own owner. The
 * registration is a layout effect, so the first client paint already shows one button; a server
 * render has no layout effects, so its HTML carries every frame's button until hydration.
 *
 * @example
 * const { owner, ownerName } = useRetryRole(resolved.retry, title)
 */
export function useRetryRole(retry: (() => void) | undefined, name?: string): RetryRole {
  const [role, setRole] = useState<RetryRole>({ owner: true, ownerName: undefined })
  const registered = useRef<Member | null>(null)
  // Registered once per retry, so the order of a group is the order its frames mounted in.
  useLayoutEffect(() => {
    if (retry === undefined) return undefined
    const member: Member = {
      set: (owner, ownerName) => {
        setRole((prev) =>
          prev.owner === owner && prev.ownerName === ownerName ? prev : { owner, ownerName },
        )
      },
      name: undefined,
    }
    registered.current = member
    const members = groups.get(retry) ?? []
    groups.set(retry, members)
    members.push(member)
    sync(members)
    return () => {
      registered.current = null
      members.splice(members.indexOf(member), 1)
      sync(members)
    }
  }, [retry])
  // A title that arrives or changes renames the frame in place; it never moves the button.
  useLayoutEffect(() => {
    const member = registered.current
    if (member === null || retry === undefined) return
    member.name = name?.trim() || undefined
    sync(groups.get(retry) ?? [])
  }, [retry, name])
  return retry === undefined ? { owner: true, ownerName: undefined } : role
}

/**
 * True when this frame draws the Retry. A frame with no retry, or none beside it, is its own owner.
 *
 * @example
 * const showRetry = useRetryOwner(resolved.retry)
 */
export function useRetryOwner(retry: (() => void) | undefined): boolean {
  return useRetryRole(retry).owner
}

/**
 * What a frame whose Retry a sibling draws shows in its place: where the button is, named by the
 * owner's title.
 */
export function RetryElsewhere({
  ownerName,
  className,
}: {
  ownerName: string | undefined
  className?: string | undefined
}): ReactElement {
  const t = useMessages(common)
  return (
    <span data-slot="retry-elsewhere" className={className ?? 'text-xs text-muted-foreground'}>
      {t('common.retryOn', ownerName ?? '')}
    </span>
  )
}
