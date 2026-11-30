import { queryOptions } from '@tanstack/react-query'
import { DEPLOYS } from '../demo/deploys'
import type { Deploy } from '../demo/deploys'

/** The states page's one list of deploys, read in each phase a query passes through. */
export const deploysQuery = queryOptions({
  queryKey: ['kit-states', 'deploys'],
  queryFn: async (): Promise<readonly Deploy[]> => DEPLOYS,
})
