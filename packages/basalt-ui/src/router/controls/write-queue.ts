/** The writes a `batchWrites` holds back from `defineControls`, and the one navigate they leave as. */
import { onBatchEnd } from '../../core/write-batch'
import type { Raw } from './codec'
import type { LooseRouter } from './define'
import { KEEP_KEY } from './middleware'

export const asRecord = (value: unknown): Raw =>
  typeof value === 'object' && value !== null ? (value as Raw) : {}

/** A failed navigate is reported, never swallowed and never an unhandled rejection. */
export function report(error: unknown): void {
  if (typeof reportError === 'function') reportError(error)
  else
    queueMicrotask(() => {
      throw error
    })
}

/**
 * The writes queued inside a `batchWrites`, per router; they leave together as ONE navigate when the
 * batch ends, a push if any of them is one. Outside a batch every write navigates at once. A field a
 * write names beats another write's `resets`, whatever their order.
 */
type Pending = { readonly resets: Raw; readonly patch: Raw; readonly push: boolean }

const pendingWrites = new Map<LooseRouter, Pending>()

/** `KEEP_KEY` marks of both writes; a field the later write touches without a mark loses its own. */
function mergePatch(earlier: Raw, later: Raw): Raw {
  const out: Raw = { ...earlier, ...later }
  const kept = ((earlier[KEEP_KEY] ?? []) as string[]).filter((name) => !(name in later))
  const marks = [...kept, ...((later[KEEP_KEY] ?? []) as string[])]
  if (marks.length > 0) out[KEEP_KEY] = marks
  else delete out[KEEP_KEY]
  return out
}

/** The search a setter judges against: the router's, with this batch's queued writes on top. */
export function liveSearch(router: LooseRouter): Raw {
  const search = asRecord(router.state.location.search)
  const queued = pendingWrites.get(router)
  return queued === undefined ? search : { ...search, ...queued.resets, ...queued.patch }
}

/** History moves seen per router: a Back returns to the same entry, so its key alone cannot say. */
const moved = new WeakMap<LooseRouter, { count: number }>()

export function movesOf(router: LooseRouter): number {
  const known = moved.get(router)
  if (known) return known.count
  const moves = { count: 0 }
  moved.set(router, moves)
  router.history.subscribe(() => {
    moves.count += 1
  })
  return 0
}

function flushWrites(): void {
  for (const [router, { resets, patch, push }] of pendingWrites) {
    pendingWrites.delete(router)
    // One router's failure must not strand the writes queued for the next.
    try {
      const result = router.navigate({
        to: '.',
        search: (prev) => ({ ...prev, ...resets, ...patch }),
        replace: !push,
        resetScroll: false,
      })
      if (result !== undefined) result.catch(report)
    } catch (error) {
      report(error)
    }
  }
}

export function queueWrite(router: LooseRouter, resets: Raw, patch: Raw, push: boolean): void {
  const queued = pendingWrites.get(router)
  onBatchEnd(flushWrites)
  pendingWrites.set(router, {
    resets: { ...queued?.resets, ...resets },
    patch: mergePatch(queued?.patch ?? {}, patch),
    push: push || queued?.push === true,
  })
}
