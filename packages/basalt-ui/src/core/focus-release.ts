/**
 * The grace a list gives a shared chart focus when the pointer leaves it. The pointer crossing from
 * one list to the next (two cards side by side at 1800 px, two stacked at 390 px) spends a moment
 * over the gap between them; clearing there drops the dim and the readout, and the next list's row
 * brings them back, so the page flickers. A pointer leave asks the focus to release instead: the
 * clear runs after `RELEASE_MS` unless something sets the focus first (a row of any list, the
 * chart's own pointer, a key). The window is the measured crossing of a card gap by the lead's
 * pointer sweep (60 ms at the gap, then 340 ms before the next card); a blur, an Escape and a tap
 * still clear at once. The focus store (`core/focus-store`) owns the timer.
 */
export const RELEASE_MS = 500

/** The key a focus scope carries its store under (`core/focus-store` `FOCUS_STORE`, one registry symbol). */
const STORE = Symbol.for('basalt.focusStore')

type Release = (clear: () => void) => void
type Releasing = { readonly [STORE]?: { readonly release: Release } }

/**
 * The release of a focus scope or of a handle that carries one: runs `clear` after the grace, or at once
 * for a focus with no store (a series link a page wrote by hand).
 */
export function releaseOf(focus: object): Release {
  const own = (focus as Releasing)[STORE] ?? (focus as { scope?: Releasing }).scope?.[STORE]
  return own === undefined ? (clear) => clear() : own.release
}
