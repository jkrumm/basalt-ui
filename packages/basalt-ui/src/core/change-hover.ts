/**
 * The one hovered or focused change of the page, by its id: every mark, row or bar that stands for
 * the same change lights together. Held outside React and without a provider, so parts of a page
 * that share no parent join by the id alone; only the items whose answer changes render.
 */
import { useEffect, useRef, useSyncExternalStore } from 'react'

/** The changes held, one entry per source (each hook's pointer and its keyboard), the newest last. */
const holders = new Map<object, string>()
let lit: string | null = null
const listeners = new Set<() => void>()

function publish(): void {
  lit = [...holders.values()].at(-1) ?? null
  for (const listener of listeners) listener()
}

function hold(by: object, change: string): void {
  holders.delete(by)
  holders.set(by, change)
  publish()
}

/** Lets go of `by`'s own hold alone: a row stays lit while the pointer leaves a mark inside it. */
function release(by: object): void {
  if (holders.delete(by)) publish()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export type ChangeHover = {
  /** This change is the one under a pointer or the keyboard, here or anywhere else on the page. */
  lit: boolean
  /** Call on pointer enter. */
  enter: () => void
  /** Call on pointer leave; it lets go only of this pointer's own hold. */
  leave: () => void
  /** Call on focus. The keyboard's hold is its own, so a passing pointer never drops it. */
  focus: () => void
  /** Call on blur. */
  blur: () => void
}

/** `undefined` is a part that stands for no change: it is never lit and holds nothing. */
export function useChangeHover(change: string | undefined): ChangeHover {
  const isLit = useSyncExternalStore(
    subscribe,
    () => change !== undefined && lit === change,
    () => false,
  )
  const sources = useRef({ pointer: {}, keyboard: {} })
  // A part removed under the pointer gets no leave: it lets go as it unmounts or takes another change.
  useEffect(() => {
    const { pointer, keyboard } = sources.current
    return () => {
      for (const by of [pointer, keyboard]) if (holders.get(by) === change) release(by)
    }
  }, [change])
  return {
    lit: isLit,
    enter: () => change !== undefined && hold(sources.current.pointer, change),
    leave: () => release(sources.current.pointer),
    focus: () => change !== undefined && hold(sources.current.keyboard, change),
    blur: () => release(sources.current.keyboard),
  }
}
