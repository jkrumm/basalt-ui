/**
 * `settle()` and `frame()`: how a unit test waits for React and the DOM to catch up.
 *
 * A test waits for a signal, never for a number of milliseconds (`scripts/check-test-waits.ts`
 * rejects `setTimeout` with a delay in a src test). Without `until`, `settle()` flushes one
 * animation frame inside `act`, which lets a state update and a Base UI mount land. With `until`,
 * it polls the assertion on each frame until it passes or the deadline (`timeoutMs`, a ceiling and
 * not a delay) runs out, then rethrows the last failure.
 */
import { act } from 'react'

export type SettleOptions = {
  /** Assertion to poll: it passes by returning and waits again by throwing. */
  until?: () => void
  /** Ceiling in milliseconds for `until`; the wait ends as soon as the assertion passes. */
  timeoutMs?: number
}

const DEFAULT_TIMEOUT_MS = 2000

/** Resolves on the next animation frame where the runtime has one, else on the next microtask. */
export function frame(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => resolve())
    else queueMicrotask(resolve)
  })
}

/** Lets React and the DOM catch up: one frame inside `act`, repeated until `until` passes. */
export async function settle(options: SettleOptions = {}): Promise<void> {
  const deadline = Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  for (;;) {
    await act(async () => {
      await frame()
    })
    if (options.until === undefined) return
    try {
      options.until()
      return
    } catch (error) {
      if (Date.now() > deadline) throw error
    }
  }
}
