import { queryOptions } from '@tanstack/react-query'
import { liveQuery } from 'basalt-ui/data'
import type { Snapshot } from '../demo/cbbi'

/** The snapshot is a lazy chunk, so the page's route stays small and the read has a loading phase. */
export const cbbiQuery = liveQuery(
  queryOptions({
    queryKey: ['dashboard', 'cbbi'],
    queryFn: async (): Promise<Snapshot> => (await import('../demo/cbbi.snapshot.json')).default,
  }),
  'static',
)
