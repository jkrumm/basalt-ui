/**
 * `shotState`: the page side of `basalt-ui shot`'s `?shot-state=<phase>`. A shot reloads each route
 * with `?shot-state=empty|loading|error` to see a state the live data never reaches; the page only
 * obeys when it routes its query result through here. It acts when the shot runner has marked the
 * page (an init script sets `window.__basaltShot` before any page script), so a production URL that
 * carries the parameter renders what the query returned.
 *
 * The helper ships in the production bundle on purpose: `shot` renders the built app, so a
 * dev-only branch would be folded away and the state could never be forced.
 */
import type { QueryStateLike } from '../core/ports'

/** The window flag the shot runner sets before any page script. */
export const SHOT_FLAG = '__basaltShot'

/** The query parameter a shot appends to a route to ask for a state. */
export const SHOT_PARAM = 'shot-state' as const

/** The phase fields of a settled, error-free result. */
const CLEAR = { isPending: false, isError: false, isRefetchError: false, error: null } as const

const FORCED = ['empty', 'loading', 'error'] as const

/** The message of the error a forced `error` phase carries: a server's cause, not the parameter's name. */
const FORCED_ERROR = 'The server did not answer. Try again in a minute.'
type Forced = (typeof FORCED)[number]

/** What the runner asked for, or null: not a shot, no parameter, or a value that is not a phase. */
function asked(): Forced | null {
  if (typeof window === 'undefined') return null
  if ((window as unknown as Record<string, unknown>)[SHOT_FLAG] !== true) return null
  const value = new URLSearchParams(window.location.search).get(SHOT_PARAM)
  return FORCED.find((phase) => phase === value) ?? null
}

type ShotStateOptions<Data> = {
  /** The `data` an empty phase carries, of the query's own type. Defaults to the loaded data emptied in place (see `emptyShape`); pass it for a shape that rule does not empty. */
  empty?: Data | undefined
}

/**
 * `value` emptied in place: an array becomes `[]`, a plain object keeps its keys with each value emptied, a number
 * becomes 0, a Map or Set an empty one, and every other scalar stays. A query's `{ rows, total }` keeps both fields, so
 * the frame reads `data.rows` and draws its empty arm instead of throwing on a missing field.
 */
export function emptyShape(value: unknown): unknown {
  if (Array.isArray(value)) return []
  if (value instanceof Map) return new Map()
  if (value instanceof Set) return new Set()
  if (typeof value === 'number') return 0
  if (typeof value !== 'object' || value === null) return value
  if (Object.getPrototypeOf(value) !== Object.prototype) return value
  return Object.fromEntries(Object.entries(value).map(([key, part]) => [key, emptyShape(part)]))
}

/** The empty of a loaded value: its shape emptied for a container, `[]` for a scalar or no data. */
function shaped(data: unknown): unknown {
  const empty = emptyShape(data)
  return typeof data === 'object' && data !== null && empty !== data ? empty : []
}

/**
 * The `shot-state` parameter of a search and nothing else, to spread into the `search` of a redirect.
 *
 * A redirect that builds its own search drops the parameter, the page it opens renders at rest and `basalt-ui shot`
 * reports `craft-7/states-ignored`. `basalt/router-search` accepts a search made of spreads with this call among them:
 * `{ ...link.search, ...keepShotState(location.search) }`.
 *
 * @useWhen a `beforeLoad` redirect or a `<Navigate>` leads to a page `basalt-ui shot` scores
 * @neverWhen the navigation keeps the current search already, or a key other than `shot-state` must be carried
 * @instead shotState
 *
 * @example
 * // @check
 * import { keepShotState } from 'basalt-ui/data'
 *
 * // an app takes this from its store: mailControls.field.cleanup.link(true)
 * const link = { search: { cleanup: true } }
 *
 * // a route's beforeLoad: throw redirect({ to: '/mail', search: cleanupSearch(location.search) })
 * export const cleanupSearch = (current: object) => ({ ...link.search, ...keepShotState(current) })
 */
export function keepShotState(search: object): { [SHOT_PARAM]?: string } {
  const value = (search as Record<string, unknown>)[SHOT_PARAM]
  return typeof value === 'string' ? { [SHOT_PARAM]: value } : {}
}

/**
 * Returns the query result with the phase a shot asked for, else the result itself. A redirect drops the parameter
 * unless its search spreads `keepShotState(location.search)`.
 *
 * The forced empty carries the loaded `data` emptied in place, so a query that returns an object (`{ rows, total }`)
 * keeps its fields (`{ rows: [], total: 0 }`) and the page reads `result.data.rows` as it does live. Pass `empty`
 * where that rule is wrong for the shape (an object keyed by id, a field whose empty is not 0 or `[]`). While the query has
 * no data yet and is pending, without `empty`, the result stays pending and the empty arm draws once the data arrives; this holds for an
 * idle pending query too (a query restoring from a persisted cache, or one that never ran). A query that failed, or
 * returns a scalar, has no shape to keep, so its empty is `[]`.
 *
 * @useWhen a page feeds a query result to a frame (`phase`, a chart, a table) and `basalt-ui shot` must score its empty, loading and error states
 * @neverWhen the page has no query to force, or a state the frame already derives from fixed props
 * @instead QueryState
 *
 * @example
 * // @check
 * import { queryOptions, useQuery } from '@tanstack/react-query'
 * import { shotState } from 'basalt-ui/data'
 * import { col, DataTable, useDataTable } from 'basalt-ui/table'
 *
 * type Run = { id: string; name: string; km: number }
 * // an app defines this under src/queries/ and imports it
 * const runsQuery = queryOptions({ queryKey: ['runs'], queryFn: async (): Promise<Run[]> => [] })
 * const c = col<Run>()
 *
 * export function Runs() {
 *   const result = shotState(useQuery(runsQuery))
 *   const t = useDataTable({
 *     id: 'runs',
 *     label: 'Runs',
 *     columns: [c.entity('name'), c.number('km', { unit: 'km' })],
 *     data: result.data,
 *     phase: result,
 *     getRowId: (run) => run.id,
 *     mode: { kind: 'client' },
 *   })
 *   return <DataTable table={t} />
 * }
 */
export function shotState<T extends QueryStateLike & { data?: unknown }>(
  result: T,
  options: ShotStateOptions<T['data']> = {},
): T {
  const phase = asked()
  if (phase === null) return result
  if (phase === 'loading') {
    return {
      ...result,
      isPending: true,
      isError: false,
      isRefetchError: false,
      error: null,
      // A real failure underneath would hold its error over the skeleton the shot asked for.
      errorUpdatedAt: 0,
      data: undefined,
    }
  }
  if (phase === 'error') {
    return {
      ...result,
      isPending: false,
      isError: true,
      isRefetchError: false,
      // A cause a reader can act on, as a server would send it: the frame prints it under its title.
      error: new Error(FORCED_ERROR),
      data: undefined,
    }
  }
  if ('empty' in options) return { ...result, ...CLEAR, data: options.empty }
  // No data yet and still pending: the shape arrives with it, so the frame waits instead of reading a guess.
  if (result.data === undefined && result.isPending) return result
  return { ...result, ...CLEAR, data: shaped(result.data) }
}
