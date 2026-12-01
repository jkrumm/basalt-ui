// src/queries/issues.ts: one query over the URL filters, one page per cursor.
import { infiniteQueryOptions } from '@tanstack/react-query'

export type Issue = { id: string; title: string; state: 'open' | 'closed'; age: number }
export type IssuePage = { items: Issue[]; next: string | null }
export type Filters = { q: string; state: 'all' | 'open' | 'closed' }

// A stand-in for the API client.
const ISSUES: Issue[] = Array.from({ length: 60 }, (_, i) => ({
  id: `i-${i}`,
  title: `Issue ${i}`,
  state: i % 3 ? 'open' : 'closed',
  age: i,
}))
async function fetchIssues({ q, state }: Filters, cursor: string | undefined): Promise<IssuePage> {
  const from = Number(cursor ?? 0)
  const hits = ISSUES.filter(
    (issue) => (state === 'all' || issue.state === state) && issue.title.includes(q),
  )
  return {
    items: hits.slice(from, from + 20),
    next: from + 20 < hits.length ? String(from + 20) : null,
  }
}

export const issuesQuery = (filters: Filters) =>
  infiniteQueryOptions({
    queryKey: ['issues', filters] as const,
    queryFn: ({ pageParam }) => fetchIssues(filters, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.next ?? undefined,
  })
