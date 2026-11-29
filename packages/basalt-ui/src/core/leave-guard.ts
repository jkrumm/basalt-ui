/**
 * The guard a record panel puts around what would drop unsaved edits: closing it, stepping to
 * another record, switching how it opens. A form inside the panel holds the guard while it is dirty
 * (`useUnsaved`), the panel asks it before it proceeds, and the confirm dialog answers.
 */
import { createContext, useContext, useEffect } from 'react'

export type LeaveGuard = {
  /** Marks unsaved edits inside; call the result once they are saved, discarded or gone. */
  hold(): () => void
  /** Runs `proceed` now, or after the reader discards while something holds the guard. */
  request(proceed: () => void): void
  /** Whether a request waits for the reader's answer. */
  pending(): boolean
  subscribe(listener: () => void): () => void
  /** The reader keeps editing: the waiting request is dropped. */
  keep(): void
  /** The reader discards: the waiting request runs, and what it triggers passes unasked. */
  discard(): void
}

export function createLeaveGuard(): LeaveGuard {
  let held = 0
  let waiting: (() => void) | null = null
  let passing = false
  const listeners = new Set<() => void>()
  const set = (next: (() => void) | null): void => {
    waiting = next
    for (const listener of listeners) listener()
  }
  return {
    hold() {
      held += 1
      let released = false
      return () => {
        if (released) return
        released = true
        held -= 1
      }
    },
    request(proceed) {
      if (passing || held === 0) proceed()
      else set(proceed)
    },
    pending: () => waiting !== null,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    keep: () => set(null),
    discard() {
      const proceed = waiting
      set(null)
      passing = true
      try {
        proceed?.()
      } finally {
        passing = false
      }
    },
  }
}

/** The guard of the record panel around a part; `null` outside one. */
export const LeaveGuardContext = createContext<LeaveGuard | null>(null)

/** Holds the enclosing record panel's guard while `dirty`; nothing outside a panel. */
export function useUnsaved(dirty: boolean): void {
  const guard = useContext(LeaveGuardContext)
  useEffect(() => (dirty && guard !== null ? guard.hold() : undefined), [dirty, guard])
}
