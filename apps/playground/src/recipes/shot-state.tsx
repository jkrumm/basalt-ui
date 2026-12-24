/** Recipe: a query hook the `basalt-ui shot` runner can force into empty, loading and error. */
import type { QueryStateLike } from 'basalt-ui/cards'

// #region recipe:shot-state
import { useQuery } from '@tanstack/react-query'
import { keepShotState, shotState } from 'basalt-ui/data'
// src/queries/runs.ts: export const runsQuery = queryOptions({ queryKey: ['runs'], queryFn })
import { runsQuery } from '../queries/runs'

export function useRuns() {
  const result = shotState(useQuery(runsQuery))
  return result
}

/** The search a redirect hands on: the link's own, and `?shot-state` of the current one. */
export const redirectSearch = (link: { search: object }, current: object) => ({
  ...link.search,
  ...keepShotState(current),
})
// #endregion

/** What a frame takes as its `phase`: the forced result is one. */
export const asPhase = (result: QueryStateLike): QueryStateLike => result
