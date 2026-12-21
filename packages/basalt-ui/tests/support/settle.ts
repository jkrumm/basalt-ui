/**
 * `settle()` and `frame()`: how a unit test waits for React and the DOM to catch up.
 *
 * A test waits for a signal, never for a number of milliseconds (`scripts/check-test-waits.ts`
 * rejects `setTimeout` with a delay in a src test). Without `until`, `settle()` is the shipped
 * `settled()` (basalt-ui/testing): it flushes what React queued and lets a Base UI mount land. With
 * `until`, it settles, then polls the assertion until it passes or the deadline (`timeoutMs`, a
 * ceiling and not a delay) runs out, then rethrows the last failure.
 */
import { settled } from '../../src/testing/settled'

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

/** Lets React and the DOM catch up, then, with `until`, polls it until it passes. */
export async function settle(options: SettleOptions = {}): Promise<void> {
  const deadline = Date.now() + (options.timeoutMs ?? DEFAULT_TIMEOUT_MS)
  for (;;) {
    await settled()
    if (options.until === undefined) return
    try {
      options.until()
      return
    } catch (error) {
      if (Date.now() > deadline) throw error
    }
  }
}
