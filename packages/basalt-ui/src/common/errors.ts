/**
 * The message table (Blueprint audit §3). Every basalt diagnostic — thrown or logged — is built
 * here, so the prefix, the `Component: …` shape and the em-dash-then-remedy rhythm are one decision
 * instead of 60. It is the generalisation of `assertQueryStateLike`, which was the ONLY component
 * in the library naming itself in its own failure (isomorphic finding F-ERR-1: the other 54 fail as
 * raw `TypeError`s that `RootBoundary` swallows into a blank subtree).
 *
 * Every builder returns a string; nothing here throws or logs. The caller decides which it is —
 * `assertRequiredProps` throws, `useValidateProps` logs, the mount guards log.
 */

import { bodySentence, isObject, readable } from './server-error'

/** The one namespace every basalt message opens with. */
export const BASALT_PREFIX = '[basalt]'

function message(component: string, body: string): string {
  return `${BASALT_PREFIX} ${component}: ${body}`
}

/**
 * A prop the component reads into and cannot render without. This is the F-ERR-1 message: the
 * component names itself and the prop, instead of the read landing as
 * `undefined is not an object (evaluating 'field.useValue')`.
 */
export function requiredProp(component: string, prop: string, hint?: string): string {
  return message(component, `prop "${prop}" is required${hint === undefined ? '.' : ` — ${hint}`}`)
}

/** A prop with a closed value set that got something outside it. */
export function oneOf(
  component: string,
  prop: string,
  allowed: readonly string[],
  got: unknown,
): string {
  return message(
    component,
    `prop "${prop}" must be one of ${allowed.map((value) => `'${value}'`).join(' | ')} — ` +
      `got ${JSON.stringify(got)}.`,
  )
}

/**
 * A prop the component ACCEPTS, reads nothing from, and cannot report as wrong — because a SECOND
 * prop it was passed alongside decides the same thing and won.
 *
 * Distinct from {@link oneOf} (read, and the
 * value is out of range): this one renders something the caller did not ask for and nothing in the
 * type system, the linter or the console says so. A 1.x chart's `height` under `fill` was the
 * reference case — weatherorb passed both for the life of the file and never learnt that eight height
 * constants and a whole `compact` branch changed no pixel.
 */
export function ignoredProp(component: string, prop: string, because: string): string {
  return message(component, `prop "${prop}" is ignored because ${because}`)
}

/**
 * A numeric `height` the caller stated that, once the legend band is taken out, leaves the plot
 * under the floor. The frame keeps the plot at the floor and grows past the number, so the chart
 * is taller than the caller asked for and nothing else says why.
 */
export function plotBelowFloor(component: string, height: number, floor: number): string {
  return message(
    component,
    `prop "height" (${height}) leaves less than the ${floor}px plot floor once the legend band is ` +
      'subtracted, so the frame grows past it. Raise the height or drop the legend.',
  )
}

/**
 * An imperative call needs a layer that is not there — it did not load, or the
 * mount that subscribes to its event bus is disabled. Both halves are named because the remedy
 * differs: install it, or stop turning it off.
 */
export function missingLayer(component: string, layer: string, remedy: string): string {
  return message(component, `needs ${layer}, which is not available — ${remedy}.`)
}

/** A single-mount component found a second instance alive (`BasaltProvider`, `Notifications`). */
export function duplicateMount(component: string): string {
  return message(
    component,
    'more than one instance is mounted at once — mount exactly one, at the app root.',
  )
}

/** Two frames inside one `ChartCard` both want the header legend slot (`docs/waves/PLAN.md` wave
 * 3, P2-9) — only the first to mount keeps it, every later one falls back to its own band legend
 * rather than silently overwriting the portal. */
export function legendSlotContention(component: string): string {
  return message(
    component,
    'more than one chart in this ChartCard wants the header legend slot — only the first keeps it, the rest fall back to their own band legend.',
  )
}

// ── Transport-agnostic error decoding ────────────────────────────────────────────────────────────
//
// Deliberately in this module, with NO `@tanstack/react-query` import — `dashboard/query-state.tsx`
// renders server messages and must not drag the query peer into the root barrel's graph to do it.

/**
 * The HTTP status behind a thrown envelope (Eden Treaty's `{ status, value }`, a `Response`-shaped
 * throw), when there is one. Use it to BRANCH — 404 → "not found" copy — rather than to build a
 * message; `toErrorMessage` never puts the status in its text.
 *
 * @example
 * if (errorStatus(err) === 404) return <EmptyState title="Gone" />
 */
export function errorStatus(err: unknown): number | undefined {
  if (err === null || typeof err !== 'object') return undefined
  const status = (err as { status?: unknown }).status
  return typeof status === 'number' ? status : undefined
}

/** Strings that technically decoded but tell a reader nothing. `JSON.stringify` produces most. */
const UNUSABLE_MESSAGES = new Set(['', '{}', '[]', 'null', 'undefined', '[object Object]'])

function decodeError(err: unknown): string {
  // An Eden error is an Error whose message is the body's JSON: the body's sentence comes before it.
  const body = isObject(err) && 'value' in err ? bodySentence(err.value) : undefined
  if (body !== undefined) return body
  if (err instanceof Error) {
    // An Eden Error with a body: its message is that body's JSON, so only a readable message is kept.
    if (isObject((err as { value?: unknown }).value)) return readable(err.message) ?? ''
    return err.message
  }
  if (typeof err === 'string') return err
  if (typeof err === 'object' && err !== null) {
    const obj = err as Record<string, unknown>
    if (typeof obj['message'] === 'string') return obj['message']
    // A { value } envelope with no readable sentence: its JSON is never the message.
    if ('value' in obj) return ''
  }
  try {
    return JSON.stringify(err) ?? ''
  } catch {
    return String(err)
  }
}

/**
 * Extract a human-readable message from an unknown thrown value (e.g. the raw Eden envelope
 * thrown by `unwrap`). Removes the 8-line three-branch boilerplate consumers duplicate.
 *
 * Resolution order:
 *   1. `Error` instance       → the `value`'s sentence when it carries one; else err.message, kept only when it is readable under an Eden body
 *   2. `{ value: ... }`       → the body's sentence: detail, else message, else error (`bodySentence`)
 *   3. `{ message: string }`  → message (Eden / Elysia error shape)
 *   4. plain string           → itself
 *   5. anything else          → `JSON.stringify`
 *
 * **If that yields nothing a human can read** (`''`, `'{}'`, `'[]'`, `'null'`, `'undefined'`,
 * `'[object Object]'` — the shapes `JSON.stringify` produces for an opaque envelope) the `fallback`
 * is returned instead, with no status code in it (a reader gets no use from a number; branch on
 * `errorStatus` for 404 copy). Without that
 * guard the caller renders a literal `{}` at the user, or — for `toErrorMessage(undefined)` —
 * the actual value `undefined`, since `JSON.stringify(undefined)` is not a string at all.
 *
 * @example
 * try {
 *   await unwrap(api.resource.post({ body }))
 * } catch (e) {
 *   toast(toErrorMessage(e, 'Could not create share'))   // → "slug already in use"
 *                                                        // → "Could not create share" (a body that says nothing)
 * }
 */
export function toErrorMessage(err: unknown, fallback = 'The request failed.'): string {
  const decoded = decodeError(err).trim()
  return UNUSABLE_MESSAGES.has(decoded) ? fallback : decoded
}
