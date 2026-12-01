// src/queries/run-detail.ts: one query, read by the route loader and by the page.
import { queryOptions } from '@tanstack/react-query'

export type RunDetail = { id: string; title: string; splits: number[] }

export const runDetailQuery = (id: string) =>
  queryOptions({
    queryKey: ['run-detail', id] as const,
    queryFn: async (): Promise<RunDetail> => ({ id, title: `Run ${id}`, splits: [5.1, 5.3, 4.9] }), // stand-in API
  })
