import { queryOptions } from '@tanstack/react-query'
import { leadsBy } from '../demo/reach-inbound-leads'
import type { Grain, LeadPeriod } from '../demo/reach-inbound-leads'

/** Inbound leads summed at the grain the card asks for, as a server would sum them. */
export const inboundLeadsQuery = (grain: Grain) =>
  queryOptions({
    queryKey: ['reach', 'inbound-leads', grain],
    queryFn: async (): Promise<readonly LeadPeriod[]> => leadsBy(grain),
  })
