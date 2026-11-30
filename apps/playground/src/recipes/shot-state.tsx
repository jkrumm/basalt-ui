/** Recipe: a query hook the `basalt-ui shot` runner can force into empty, loading and error. */
import type { QueryStateLike } from 'basalt-ui/cards'

// #region recipe:shot-state
import { useQuery } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'
// src/queries/runs.ts: export const runsQuery = queryOptions({ queryKey: ['runs'], queryFn })
import { runsQuery } from '../queries/runs'

export function useRuns() {
  const result = shotState(useQuery(runsQuery))
  return result
}
// #endregion

/** What a frame takes as its `phase`: the forced result is one. */
export const asPhase = (result: QueryStateLike): QueryStateLike => result
