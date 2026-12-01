import { queryOptions } from '@tanstack/react-query'
import { CAMPAIGNS } from '../demo/reach-campaigns'
import type { Campaign } from '../demo/reach-campaigns'

/** The account's campaigns over the 30-day window, as the page reads them: a query, so it has loading and error frames. */
export const campaignsQuery = queryOptions({
  queryKey: ['reach', 'campaigns'],
  queryFn: async (): Promise<readonly Campaign[]> => CAMPAIGNS,
})
