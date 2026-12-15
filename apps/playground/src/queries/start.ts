import { queryOptions } from '@tanstack/react-query'
import { liveQuery } from 'basalt-ui/data'
import { BEAT_MS, beatAt, companyAt } from '../demo/start/live'

const LOADED = Date.now()

/**
 * The start page's company, polled like a live backend: a ticker every receipt, so the open orders,
 * the figures, the chart and the notes move while the page is open.
 */
export const startQuery = liveQuery(
  queryOptions({
    queryKey: ['start', 'company'],
    queryFn: async () => companyAt(beatAt(Date.now() - LOADED)),
  }),
  { class: 'ticker', every: BEAT_MS },
)
