// src/queries/deploys.ts: the deploy rows, and the page's state filter (a URL field).
import { queryOptions } from '@tanstack/react-query'
import { defineControls, field } from 'basalt-ui/router'

export type Deploy = { id: string; env: string; state: 'ok' | 'failed' | 'running'; at: string }

export const deployFilters = defineControls({
  id: 'deploys',
  scope: 'page',
  fields: { state: field.enum(['all', 'ok', 'failed'], 'all') },
})

export const deploysQuery = queryOptions({
  queryKey: ['deploys'] as const,
  queryFn: async (): Promise<Deploy[]> => [
    { id: 'd1', env: 'prod', state: 'ok', at: '14:02' },
    { id: 'd2', env: 'prod', state: 'failed', at: '13:40' },
    { id: 'd3', env: 'stage', state: 'running', at: '13:10' },
  ],
})
