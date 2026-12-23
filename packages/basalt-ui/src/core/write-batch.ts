/**
 * The batch behind `batchWrites`: a control store queues its URL writes while one is open and
 * registers its flush here; outside a batch every write navigates at once. `./controls` and
 * `./router` meet here without importing each other; only `batchWrites` is public, through
 * `basalt-ui/router`.
 */
let depth = 0
let resetting = 0
const flushers = new Set<() => void>()

export const batching = (): boolean => depth > 0

/** Inside a reset (`clearTogether`): its unsets replace, a push field's too. */
export const resettingBatch = (): boolean => resetting > 0

/** Runs `flush` when the outermost batch ends. */
export function onBatchEnd(flush: () => void): void {
  flushers.add(flush)
}

/**
 * `batchWrites(run)` writes several control fields in one navigation, so one Back undoes them all.
 * Every URL write made inside `run` (a `useValue()` setter, `choose()`, `clear()` or `useReset()`
 * callback, of any store) leaves as one navigate per router when the outermost batch ends. It adds
 * one history entry if any write is a push write and otherwise replaces; a `useReset()` callback
 * by itself replaces, even for push fields. `run` is synchronous, so writes after an `await` miss
 * the batch. Device and memory fields are written at once.
 * A field a write names keeps that value even when another write in the batch `resets` it, in either
 * order.
 *
 * @useWhen one click sets or clears several control fields
 * @neverWhen the click writes one field (call its setter), or it moves to another page (`navTarget`, a typed `Link`)
 * @instead defineControls
 *
 * @example
 * ```ts
 * batchWrites(() => {
 *   setStatus(['open'])
 *   setOwner('me')
 *   list.field.q.clear()
 * })
 * ```
 */
export function batchWrites(run: () => void): void {
  depth += 1
  try {
    run()
  } finally {
    depth -= 1
    if (depth === 0) {
      const pending = [...flushers]
      flushers.clear()
      for (const flush of pending) flush()
    }
  }
}

/**
 * Unsets `handles` in one batch that replaces: every URL field leaves in one navigate per router and
 * a device or memory field is dropped with them. The one reset a store's `useReset({ only })` and a
 * `FilterSet`'s `Reset all` share.
 */
export function clearTogether(handles: readonly { clear(): void }[]): void {
  batchWrites(() => {
    resetting += 1
    try {
      for (const handle of handles) handle.clear()
    } finally {
      resetting -= 1
    }
  })
}
