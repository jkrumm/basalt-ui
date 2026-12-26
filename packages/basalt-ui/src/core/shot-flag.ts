/**
 * The page side of `basalt-ui shot`'s `?shot-state=<phase>`: what the runner asked for. It acts only
 * when the runner has marked the page (an init script sets `window.__basaltShot` before any page
 * script), so a production URL that carries the parameter renders what the query returned.
 */

/** The window flag the shot runner sets before any page script. */
export const SHOT_FLAG = '__basaltShot'

/** The query parameter a shot appends to a route to ask for a state. */
export const SHOT_PARAM = 'shot-state' as const

const FORCED = ['empty', 'loading', 'error'] as const

/** The message of the error a forced `error` phase carries: a server's cause, not the parameter's name. */
export const FORCED_ERROR = 'The server did not answer. Try again in a minute.'

/** The cause of a forced `empty` whose frame wrote no `empty`: only a shot ever draws it. */
export const FORCED_EMPTY = 'Nothing here yet.'

export type ShotPhase = (typeof FORCED)[number]

/** What the runner asked for, or null: not a shot, no parameter, or a value that is not a phase. */
export function askedShot(): ShotPhase | null {
  if (typeof window === 'undefined') return null
  if ((window as unknown as Record<string, unknown>)[SHOT_FLAG] !== true) return null
  const value = new URLSearchParams(window.location.search).get(SHOT_PARAM)
  return FORCED.find((phase) => phase === value) ?? null
}
