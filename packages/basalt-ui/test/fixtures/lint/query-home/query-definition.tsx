// Blocks: see structure-rest/color-literal.tsx.

// @invalid
import { queryOptions } from '@tanstack/react-query'
const runsQuery = queryOptions({ queryKey: ['runs'], queryFn: () => api.runs() })

// @invalid
import { infiniteQueryOptions as pages } from '@tanstack/react-query'
export const runPages = pages({ queryKey: ['runs'], queryFn, initialPageParam: 0, getNextPageParam })

// @invalid
import { liveQuery } from 'basalt-ui/data'
const runs = useQuery(liveQuery(runsQuery, 'standard'))

// @invalid
// @filename app/src/routes/runs.tsx
import * as data from 'basalt-ui/data'
export const live = data.liveQuery(runsQuery, 'static')

// @invalid
// @filename app/src/demo/runs.ts
// @errors query-definition,query-definition
import { queryOptions } from '@tanstack/react-query'
import { liveQuery } from 'basalt-ui/data'
export const runQuery = (id) => liveQuery(queryOptions({ queryKey: ['run', id], queryFn }), 'static')

// @valid
// @filename app/src/queries/runs.ts
import { queryOptions } from '@tanstack/react-query'
import { liveQuery } from 'basalt-ui/data'
export const runsQuery = liveQuery(queryOptions({ queryKey: ['runs'], queryFn }), 'standard')

// @valid
// @filename app/src/queries/deals/pipeline.ts
import { queryOptions } from '@tanstack/react-query'
export const pipeline = queryOptions({ queryKey: ['deals'], queryFn })

// @valid
import { liveQuery } from 'dexie'
const rows = liveQuery(() => db.runs.toArray())

// @valid
const rows = useQuery(api.runs.list.queryOptions({ input: { limit: 10 } }))

// @valid
import { runsQuery } from '../queries/runs'
const runs = useQuery(runsQuery)

// @valid
// @filename app/src/runs.test.tsx
import { liveQuery } from 'basalt-ui/data'
const observed = liveQuery({ queryKey: ['runs'], queryFn }, 'standard')
