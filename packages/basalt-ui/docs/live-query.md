---
name: liveQuery
use when: 'a query is polled, pushed, cross-device or static and its cadence belongs in the factory, not the component'
never when: 'an observer would set its own `staleTime` or `refetchInterval`; the class owns both'
instead: [createSyncedState, createQueryClient]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# liveQuery

Gives a query its freshness class: `staleTime`, focus refetch, `meta.basalt.live` and a
function-form `refetchInterval` follow the class, so no component sets a cadence. `'static'` is
`staleTime: Infinity`, never the string `'static'` (that makes the query immune to invalidation).
The class is one of four: `'static'`, `'standard'` (strings), `{ class: 'ticker', every }` and
`{ class: 'pushed', fallback, safety }` (objects).
A ticker runs `every` after the previous result, skips while hidden (unless `background`),
offline, mutating (`pauseWhileMutating`), under a pending `optimistic` write or after a 401/403, and a function `every` returning
`false` means idle (staleness 30 s, not 0). A `pushed` query polls at `fallback`
while the stream is down and at `safety` while it is live; `safety: false` never polls while live.
Either may be a function `(query) => number | false`, as a ticker's `every`: `false` sets no timer
for that query (frames still invalidate it), and with no number from either it is stale after 30 s,
like an idle ticker. In a hidden tab a `pushed` query pauses its poll and frames only mark it; it is
read once when the tab shows. A `ticker` or `pushed` query does not poll or refetch on window focus or
reconnect while its `pauseWhileMutating` mutation, or an `optimistic` write to its entry, is in flight. `background: true` keeps the poll running there. Needs a client from `createQueryClient`.

## Signature

```ts
liveQuery<T extends QueryOptionsLike>(options: T, freshness: Freshness<DataOf<T>>): T
```

`Freshness` import from `basalt-ui/data`: `import type { Freshness } from 'basalt-ui/data'`.

## Example

```tsx
// src/queries/gym.ts
export const gymQuery = () =>
  liveQuery(queryOptions({ queryKey: ['gym'], queryFn }), { class: 'ticker', every: 5_000 })

// a cadence function reads the query's data, typed from `queryFn`
export const deployQuery = () =>
  liveQuery(queryOptions({ queryKey: ['deploy'], queryFn: fetchDeploy }), {
    class: 'ticker',
    every: (q) => (q.state.data?.running ? 10_000 : 60_000),
  })
```
