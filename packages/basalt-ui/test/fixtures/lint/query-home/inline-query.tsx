// Blocks: see structure-rest/color-literal.tsx.

// @invalid
const runs = useQuery({ queryKey: ['runs'], queryFn: () => api.runs() })

// @invalid
function Runs({ id }) {
  return useSuspenseQuery({ queryKey: ['run', id], queryFn: () => api.run(id) })
}

// @invalid
const pages = useInfiniteQuery({ ...paging, queryKey: ['runs', filter] })

// @invalid
const options = { queryKey: ['runs'], queryFn: () => api.runs() }
const runs = useQuery(options)

// @invalid
const all = useQueries({ queries: ids.map((id) => ({ queryKey: ['run', id], queryFn: () => api.run(id) })) })

// @invalid
// @errors inline-query,inline-query
const both = useSuspenseQueries({
  queries: [{ queryKey: ['a'], queryFn: a }, { queryKey: ['b'], queryFn: b }],
})

// @invalid
// @errors inline-query,inline-query
const mixed = useQueries({
  queries: [
    ...ids.map((id) => {
      return { queryKey: ['run', id], queryFn }
    }),
    ready ? { queryKey: ['a'], queryFn: a } : aQuery,
  ],
})

// @invalid
// @filename app/src/lib/queries.ts
export const useRuns = () => usePrefetchQuery({ queryKey: ['runs'], queryFn: () => api.runs() })

// @valid
const runs = useQuery(runsQuery)

// @valid
const run = useQuery(runQuery(id))

// @valid
const names = useQuery({ ...runsQuery, select: (rows) => rows.map((row) => row.name) })

// @valid
const all = useQueries({ queries: ids.map((id) => runQuery(id)), combine: (results) => results })

// @valid
const idle = useQueries({
  queries: ids.map((id) => ({ ...runQuery(id), enabled: client.isFetching({ queryKey: runsQuery.queryKey }) === 0 })),
})

// @valid
const rows = useQuery(api.runs.list.queryOptions({ input: { limit: 10 } }))

// @valid
// @filename app/src/queries/runs.ts
export const useRuns = () => useQuery({ queryKey: ['runs'], queryFn: () => api.runs() })

// @valid
// @filename app/src/runs.test.tsx
const runs = useQuery({ queryKey: ['runs'], queryFn: () => [] })

// @valid
queryClient.setQueryData(runsQuery.queryKey, rows)
