/**
 * A body that redraws after every render of the table it came from. A page's aside holds the entry
 * it was shown, and only the aside's own renders draw it: without this, a detail that reads a value
 * outside its row (a currency, a newer callback) stays as it was at the tap. Only the body
 * re-renders, so no entry and no table render follows from it.
 */
import { useSyncExternalStore } from 'react'
import type { ReactNode } from 'react'

export type RenderFeed<L> = {
  subscribe(listener: () => void): () => void
  /** What the table's latest render published; `undefined` before its first effect. */
  read(): L | undefined
  publish(latest: L): void
}

export function createRenderFeed<L>(): RenderFeed<L> {
  const listeners = new Set<() => void>()
  let current: L | undefined
  return {
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
    read: () => current,
    publish(latest) {
      current = latest
      for (const listener of listeners) listener()
    },
  }
}

export function FollowRender<L>({
  feed,
  draw,
}: {
  feed: RenderFeed<L>
  draw: (latest: L) => ReactNode
}): ReactNode {
  const latest = useSyncExternalStore(feed.subscribe, feed.read, feed.read)
  return latest === undefined ? null : draw(latest)
}
