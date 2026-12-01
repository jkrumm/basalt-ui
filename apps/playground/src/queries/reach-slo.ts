import { queryOptions } from '@tanstack/react-query'
import { SLOS } from '../demo/reach-slo'
import type { Slo } from '../demo/reach-slo'

/** The SLO store as the app reads it: a query, so the page draws its loading, empty and error frames. */
export const slosQuery = queryOptions({
  queryKey: ['reach', 'slo'],
  queryFn: async (): Promise<readonly Slo[]> => SLOS,
})
