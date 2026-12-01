import { queryOptions } from '@tanstack/react-query'
import { CRON_JOBS } from '../demo/reach-run-history'
import type { CronJob } from '../demo/reach-run-history'

/** The cron history as the app reads it: a query, so the page draws its loading, empty and error frames. */
export const cronJobsQuery = queryOptions({
  queryKey: ['reach', 'run-history'],
  queryFn: async (): Promise<readonly CronJob[]> => CRON_JOBS,
})
