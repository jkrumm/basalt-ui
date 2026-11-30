import { queryOptions } from '@tanstack/react-query'
import { VISITS } from '../demo/ref-schedule'
import type { Visit } from '../demo/ref-schedule'

/** The schedule as the app reads it: a query, so the page shows its loading and error frames. */
export const visitsQuery = queryOptions({
  queryKey: ['ref', 'visits'],
  queryFn: async (): Promise<readonly Visit[]> => VISITS,
})
