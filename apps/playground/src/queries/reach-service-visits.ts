import { keepPreviousData, queryOptions } from '@tanstack/react-query'
import { planFor } from '../demo/reach-service-visits'
import type { Kitchen } from '../demo/reach-service-visits'

export const serviceVisitsKey = ['reach', 'service-visits'] as const

/** The stand-in server: the plan is derived per window, and a booking turns due visits into awaiting ones. */
const booked = new Set<string>()

export const serviceVisitsApi = {
  plan: async (start: string): Promise<readonly Kitchen[]> => planFor(start, booked),
  book: async (ids: readonly string[]): Promise<void> => {
    for (const id of ids) booked.add(id)
  },
  unbook: async (ids: readonly string[]): Promise<void> => {
    for (const id of ids) booked.delete(id)
  },
}

/** One window of the plan, keyed by the Monday that opens it; a step keeps the last window on screen while the next loads. */
export const serviceVisitsQuery = (start: string) =>
  queryOptions({
    queryKey: [...serviceVisitsKey, start],
    queryFn: () => serviceVisitsApi.plan(start),
    placeholderData: keepPreviousData,
  })
