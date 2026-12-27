---
name: combineQueries
use when: 'a card, table or page summary draws from two or more queries and needs one phase'
never when: 'the frame has one query (pass it as it is) or each query has its own frame'
instead: [QueryState]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# combineQueries

One query result for a part that several queries feed, so every `phase` prop takes it and page
code asks `phaseTag` what it shows. The first that applies wins: a first load that failed, offline (a paused
first load), loading, stale (a refresh that failed, or placeholder data), ready. Retry refetches
only the queries that failed. One query comes back as a frame reads it.

## Signature

```ts
combineQueries(...queries: readonly QueryStateLike[]): QueryStateLike & { data?: unknown; fetchStatus?: "fetching" | "paused" | "idle"; }
```

`QueryStateLike` import from `basalt-ui/cards`: `import type { QueryStateLike } from 'basalt-ui/cards'`.

## Example

```tsx
const pace = useQuery(paceQuery)
const quota = useQuery(quotaQuery)
<PageSummary phase={combineQueries(pace, quota)} sentence={sentence} />
```
