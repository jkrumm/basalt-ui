/**
 * The guard a record panel puts around what would drop unsaved edits: closing it, stepping to
 * another record, switching how it opens. A form inside the panel holds the guard while it is dirty
 * (`useUnsaved`), the panel asks it before it proceeds, and the confirm dialog answers.
 */
import {
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react'
import type { ReactElement, ReactNode } from 'react'
import { isUnsaved } from './form-dirty'
import type { FormLike } from './ports'

export type LeaveGuard = {
  /**
   * Marks unsaved edits inside; call the result once they are saved, discarded or gone. With
   * `unsaved` the hold counts only while it returns true, read when something asks.
   */
  hold(unsaved?: () => boolean): () => void
  /**
   * Runs `proceed` now, or after the reader discards while something holds the guard. `onKeep`
   * runs if the reader keeps editing instead: a router blocker resets there.
   */
  request(proceed: () => void, onKeep?: () => void): void
  /** Whether a request waits for the reader's answer. */
  pending(): boolean
  subscribe(listener: () => void): () => void
  /** The reader keeps editing: the waiting request is dropped. */
  keep(): void
  /** The reader discards: the waiting request runs, and what it triggers passes unasked. */
  discard(): void
  /** Runs `run` with every request it triggers passing unasked: an inner panel's discard. */
  pass(run: () => void): void
  /** How often the reader discarded here: a panel keys its body by it, so the dropped text goes. */
  discards(): number
}

let discarding = false

/**
 * Whether a discard runs right now, in this call stack: what it writes was answered, so a second
 * guard over the same edits (`useUnsavedGuard`) lets it through.
 */
export const isDiscarding = (): boolean => discarding

export function createLeaveGuard(): LeaveGuard {
  const holds = new Set<{ unsaved: () => boolean }>()
  let waiting: { proceed: () => void; onKeep: (() => void) | undefined } | null = null
  let passing = false
  let discards = 0
  const listeners = new Set<() => void>()
  const set = (next: typeof waiting): void => {
    waiting = next
    for (const listener of listeners) listener()
  }
  const pass = (run: () => void): void => {
    const was = passing
    passing = true
    try {
      run()
    } finally {
      passing = was
    }
  }
  return {
    hold(unsaved = () => true) {
      const hold = { unsaved }
      holds.add(hold)
      return () => {
        holds.delete(hold)
      }
    },
    request(proceed, onKeep) {
      if (passing || ![...holds].some((hold) => hold.unsaved())) proceed()
      else set({ proceed, onKeep })
    },
    pending: () => waiting !== null,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    keep() {
      const dropped = waiting
      set(null)
      dropped?.onKeep?.()
    },
    discard() {
      const request = waiting
      discards += 1
      set(null)
      const was = discarding
      discarding = true
      try {
        pass(() => request?.proceed())
      } finally {
        discarding = was
      }
    },
    pass,
    discards: () => discards,
  }
}

/**
 * A hold on `guard` also holds `outer`, the guard of the panel around it, so either one asks; a
 * discard answered here lets what it triggers in `outer` pass, so one question covers both.
 */
function linked(guard: LeaveGuard, outer: LeaveGuard): LeaveGuard {
  return {
    ...guard,
    discard() {
      outer.pass(() => guard.discard())
    },
    hold(unsaved) {
      const releases = [guard.hold(unsaved), outer.hold(unsaved)]
      return () => {
        for (const release of releases) release()
      }
    },
  }
}

/** The guard of the record panel around a part; `null` outside one. */
export const LeaveGuardContext = createContext<LeaveGuard | null>(null)

/**
 * Holds `guard` while `form` has unsaved edits. The form is read when something asks: a push can move
 * its defaults without a render of the part that holds.
 */
export function useFormHold(guard: LeaveGuard | null, form: FormLike<unknown>): void {
  useEffect(() => {
    if (guard === null) return undefined
    const release = guard.hold(() => isUnsaved(form))
    // Read on every change too, so the live defaults are known once the fields have unmounted.
    const subscription = form.store.subscribe(() => void isUnsaved(form))
    return () => {
      subscription.unsubscribe()
      release()
    }
  }, [guard, form])
}

/** Holds the enclosing record panel's guard while `form` has unsaved edits; nothing outside a panel. */
export function useUnsaved(form: FormLike<unknown>): void {
  useFormHold(useContext(LeaveGuardContext), form)
}

/**
 * The guard a panel asks before it closes. A panel owns its guard and mounts the question
 * (`owned`); a hold inside it also holds the panel around it, so a dirty form in a dialog over a
 * peek makes both ask, while a clean dialog over a dirty peek closes at once. `share` is for a
 * panel that shows the same record as the host around it (a `Peek` a table opens): it asks the
 * host's guard, which the host already answers.
 */
export function useLeaveGuard({ share = false }: { share?: boolean } = {}): {
  guard: LeaveGuard
  owned: boolean
} {
  const inherited = useContext(LeaveGuardContext)
  const [own] = useState(createLeaveGuard)
  const chained = useMemo(
    () => (inherited === null ? own : linked(own, inherited)),
    [own, inherited],
  )
  if (share && inherited !== null) return { guard: inherited, owned: false }
  return { guard: chained, owned: true }
}

type PanelKind = 'peek' | 'dock'

const panels: Record<PanelKind, Set<LeaveGuard>> = { peek: new Set(), dock: new Set() }

/**
 * Lends an open panel's guard to what closes or swaps the panel from outside it: `usePeek`'s window
 * Escape and its record links. `owned: false` lends nothing: that panel is a table's, which
 * `usePeek` does not close.
 */
export function usePanelGuard(kind: PanelKind, guard: LeaveGuard, owned = true): void {
  useEffect(() => {
    if (!owned) return undefined
    panels[kind].add(guard)
    return () => {
      panels[kind].delete(guard)
    }
  }, [kind, guard, owned])
}

/** Runs `proceed` once every open panel of `kind` lets go of what it holds; at once with none. */
export function requestLeave(kind: PanelKind, proceed: () => void): void {
  const ask = [...panels[kind]].reduce<() => void>(
    (next, guard) => () => guard.request(next),
    proceed,
  )
  ask()
}

/** The count of discards a panel keys its body by: one with no key of its own drops the text too. */
export function useDiscards(guard: LeaveGuard): number {
  return useSyncExternalStore(guard.subscribe, guard.discards, guard.discards)
}

/**
 * The open state of a Base UI root whose every close asks `guard` first: Escape, an outside press,
 * the close button and a swipe all arrive as `onOpenChange(false)`, which the caller's handler sees
 * only after the reader discards. A root the caller leaves uncontrolled is held here, so it stays
 * open while the question is up.
 */
export function useGuardedOpen<Details>({
  guard,
  open,
  defaultOpen,
  onOpenChange,
}: {
  guard: LeaveGuard
  open: boolean | undefined
  defaultOpen: boolean | undefined
  onOpenChange: ((open: boolean, details: Details) => void) | undefined
}): { open: boolean; onOpenChange: (open: boolean, details: Details) => void } {
  const [held, setHeld] = useState(defaultOpen === true)
  const controlled = open !== undefined
  return {
    open: controlled ? open : held,
    onOpenChange(next, details) {
      const apply = (): void => {
        if (!controlled) setHeld(next)
        onOpenChange?.(next, details)
      }
      if (next) {
        apply()
        return
      }
      guard.request(apply)
      // The question mounts while the key that asked for it is still being dispatched, and would
      // take that key as its own answer: the close that asks consumes it.
      if (guard.pending()) {
        ;(details as { event?: Event } | undefined)?.event?.stopImmediatePropagation?.()
      }
    },
  }
}

/**
 * Hands a record's body its opener's `guard` (a table's, which asks before a row switch) wherever
 * a host draws it, keeping the host's own: a `PageAside` still asks before its close.
 */
export function LeaveScope({
  guard,
  children,
}: {
  guard: LeaveGuard
  children?: ReactNode
}): ReactElement {
  const outer = useContext(LeaveGuardContext)
  const value = useMemo(
    () => (outer === null || outer === guard ? guard : linked(guard, outer)),
    [guard, outer],
  )
  return createElement(LeaveGuardContext, { value }, children)
}
