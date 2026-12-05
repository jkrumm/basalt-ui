import type { CSSProperties } from 'react'

/**
 * When a row, a bar or a mark arrives, in ms after it mounts: `undefined` for no enter at all (it is
 * there at once), `0` to arrive at once with the part's own enter. A negative or non-finite number
 * counts as `undefined`.
 */
export type EnterDelay<T> = (item: T) => number | undefined

/** The enter of `animate-enter-item`: a fade and a 4 px rise on the base step, gone under reduced motion. */
const ENTER_CLASS = 'animate-enter-item'

/**
 * The class and the delay of one row that enters on the app's own clock. The class is the part's own
 * enter (`animate-enter-item`), which creates no animation under `prefers-reduced-motion: reduce`, so
 * the delay has nothing to wait for there. `undefined` leaves the row as it is.
 */
export function enterOf(
  delay: number | undefined,
): { className: string; style: CSSProperties } | undefined {
  if (delay === undefined || !Number.isFinite(delay) || delay < 0) return undefined
  return { className: ENTER_CLASS, style: { animationDelay: `${delay}ms` } }
}
