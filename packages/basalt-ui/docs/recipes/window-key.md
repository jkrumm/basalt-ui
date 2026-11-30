---
name: window-key
use-when: a query key holds a time window ending now
---

A window that ends at "now" mints a new query key on every render tick, and each new key starts `pending`.
Floor `to` onto the finest step the server's data has, so the key rotates only when a new step can exist. `stepMs` is above zero.
A bare `keepPreviousData` is wrong here: it draws the `24h` numbers under a just-selected `7d` label. The gate forwards them only for the same key prefix and the same span.
Spread `queryKey` and `placeholderData` into the `queryOptions()` definition under `src/queries/`; a fixed window (a picked date range) needs neither.
The returned `to` is up to one step behind the clock: compute an age or a staleness verdict from a real clock.

```ts
import { keepPreviousData } from '@tanstack/react-query'
import type { QueryKey } from '@tanstack/react-query'

type TimeWindow = { from: number; to: number }
type Previous = { queryKey: QueryKey } | undefined

// Same key prefix and same span: the same query at an earlier moment.
function sameWindowedQuery(key: QueryKey, previous: QueryKey): boolean {
  if (key.length !== previous.length || key.length < 2) return false
  const [from, to] = key.slice(-2)
  const [prevFrom, prevTo] = previous.slice(-2)
  if (typeof from !== 'number' || typeof to !== 'number') return false
  if (typeof prevFrom !== 'number' || typeof prevTo !== 'number') return false
  return (
    to - from === prevTo - prevFrom && key.slice(0, -2).every((part, i) => part === previous[i])
  )
}

/** Floors `to` onto `stepMs` and shifts `from` by the same delta, so the span stays exact. */
export function windowKey(window: TimeWindow, stepMs: number, scope: readonly unknown[] = []) {
  const to = Math.floor(window.to / stepMs) * stepMs
  const from = window.from - (window.to - to)
  const queryKey: QueryKey = [...scope, from, to]
  const placeholderData = <T>(data: T | undefined, previous: Previous): T | undefined =>
    previous && sameWindowedQuery(queryKey, previous.queryKey) ? keepPreviousData(data) : undefined
  return { from, to, queryKey, placeholderData }
}
```
