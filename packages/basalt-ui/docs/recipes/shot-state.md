---
name: shot-state
use-when: text a page draws outside a frame must follow the empty, loading and error states `basalt-ui shot` asks for
---

`basalt-ui shot` reloads each route with `?shot-state=empty`, `loading` or `error` and crops the anchors that declare the state with `data-phase` or `data-shot-states`. A crop equal to the ready crop is `craft-7/states-ignored`, unless the ready frame already draws that state (live data that is empty): then the shot carries a note and the finding is P2.
A card with no `data-phase` of its own that a wrapper replaces (a `CardGrid` of cards inside `QueryState`) is `absent` there, not an error, and the state is scored on its full-page shot.
A frame (card, chart, stat, list, table, `QueryState`) whose `phase` is the query obeys by itself. For a figure or sentence the page draws outside a frame, pass the query result through `shotState` from `basalt-ui/data` once, in the hook that owns the query.
The helper acts only when the shot runner has marked the page, so a production URL that carries the parameter renders what the query returned. It ships in the production bundle on purpose: `shot` renders the built app.
A redirect that builds its own search drops `?shot-state`. Keep it by spreading `keepShotState` from `basalt-ui/data`: `search: { ...link.search, ...keepShotState(location.search) }`. It carries only `shot-state`, and the `basalt/router-search` lint rule accepts it.

`empty` keeps the loaded `data` emptied in place: an array becomes `[]`, `{ rows, total }` becomes `{ rows: [], total: 0 }`, so the page reads `result.data.rows` as it does live. Where that rule is wrong for the shape (an object keyed by id), pass it: `shotState(result, { empty: { rows: [], total: 0 } })`. A query that failed or returns a scalar has no shape to keep and gets `[]`; without `empty`, a pending query with no data (one that never ran included) stays pending until its data arrives; with `empty`, the given value is the empty.

```tsx
import { useQuery } from '@tanstack/react-query'
import { keepShotState, shotState } from 'basalt-ui/data'
// src/queries/runs.ts: export const runsQuery = queryOptions({ queryKey: ['runs'], queryFn })
import { runsQuery } from '../queries/runs'

export function useRuns() {
  const result = shotState(useQuery(runsQuery))
  return result
}

/** The search a redirect hands on: the link's own, and `?shot-state` of the current one. */
export const redirectSearch = (link: { search: object }, current: object) => ({
  ...link.search,
  ...keepShotState(current),
})
```
