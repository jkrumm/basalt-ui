---
name: bindInvalidation
use when: 'an app pushes changes over a channel and queries should refetch from them instead of polling'
never when: 'the frame carries the whole entity and a cache write is enough (use `patch` alone and have `map` skip it), or the data is only polled'
instead: [liveQuery, optimistic]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# bindInvalidation

Binds a channel's frames to the cache. `start()` (call it in a root effect) subscribes and
returns the stop; it is idempotent, and a QueryClient takes one binding at a time. Only
`pushed` queries (see `liveQuery`) are ever invalidated. An unparseable frame invalidates every
pushed query, at most once a minute (`unreadableEveryMs`). A frame `map` throws on counts as
unparseable and shares that limit: the first refetches at once, later ones together when the
time ends. A reset, a gap and an `'all'` that `map` returns are not limited. The first
time the stream goes live joins the boot requests (`cancelRefetch: false`); every later
live, and every `reset` (a 410 or a cursorless reconnect), is a gap and applies `onGap`.
It also tells the live runtime whether the stream is live, which moves `pushed` queries
between `fallback` and `safety`. A flush never cancels a running fetch: it joins it and fetches
once more when it ends, so a fetch slower than the frames still delivers. An entry a pending
`optimistic` mutation has written is left alone, unmarked, so a window focus does not fetch it
either; that mutation's settle refetches it. In a hidden tab a flush starts no fetch: it marks
the queries, and each mounted one is read once when the tab shows. `patch` still runs there. A
query that feeds the title or a badge sets `background: true` on its class and polls on.
It also feeds the channel's state to `useConnection` (stream word, last frame, connect failures)
until the stop. Beat events are the channel's (`beats`) and never reach `map`;
pass the channel's `greeting` so the greeting does not reach `map` either.
Console wiring (software-factory apps/console; replaces its live.ts, policy.ts and debounce.ts):
`createChannel({ url: '/v1/stream', greeting: 'hello', schema })`, then
`bindInvalidation(client, channel, { roots: ROOTS, aggregates: ['kpis', 'friction'], greeting: 'hello', map: (change) => BY_KIND[change.kind] ?? 'all' })`,
then hand it to the provider (`<BasaltProvider live={live}>`): it starts once on the client and stops on unmount.

## Signature

```ts
bindInvalidation<F, R extends string>(client: QueryClient, channel: Channel<F>, o: BindInvalidationOptions<F, R>): { start(): () => void; }
```

`Channel` import from `basalt-ui`: `import type { Channel } from 'basalt-ui'`.

## Example

```tsx
// main.tsx, on the `routerDefaults` path: the module-level client of the scaffold
const queryClient = createQueryClient()
const live = bindInvalidation(queryClient, channel, {
  roots: ['needs', 'flow', 'issue', 'kpis', 'friction'],
  aggregates: ['kpis', 'friction'],
  map: (change) => BY_KIND[change.kind] ?? 'all',
})
// ...createRouter({ context: { queryClient }, ...defaults.options, Wrap: QueryClientProvider })
createRoot(root).render(
  <BasaltProvider link={defaults.link} live={live}>
    <RouterProvider router={router} />
  </BasaltProvider>,
)
```
