import { queryOptions } from '@tanstack/react-query'
import { JOBS } from '../demo/reach-job-tiles'
import type { Job } from '../demo/reach-job-tiles'

/** The scheduler's jobs with their last 24 hours, as the app reads them: a query, so every tile and the table share its phase. */
export const jobHealthQuery = queryOptions({
  queryKey: ['reach', 'job-tiles'],
  queryFn: async (): Promise<readonly Job[]> => JOBS,
})
