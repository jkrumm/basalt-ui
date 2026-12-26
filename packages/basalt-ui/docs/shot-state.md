---
name: shotState
use when: 'a page draws a figure or sentence of its own from a query, outside any frame, and `basalt-ui shot` must score its empty, loading and error states'
never when: 'the query is only a frame''s `phase` (the frame obeys by itself), or the state is derived from fixed props'
instead: [QueryState]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# shotState

Returns the query result with the phase a shot asked for, else the result itself. A redirect drops the parameter
unless its search spreads `keepShotState(location.search)`.

## Signature

```ts
shotState<T extends QueryStateLike & { data?: unknown; }>(result: T, options?: ShotStateOptions<T["data"]>): T
```

`QueryStateLike` import from `basalt-ui/cards`: `import type { QueryStateLike } from 'basalt-ui/cards'`.

## Example

```tsx
// @check
import { queryOptions, useQuery } from '@tanstack/react-query'
import { shotState } from 'basalt-ui/data'

type Run = { id: string; km: number }
// an app defines this under src/queries/ and imports it
const runsQuery = queryOptions({ queryKey: ['runs'], queryFn: async (): Promise<Run[]> => [] })

export function RunCount() {
  const result = shotState(useQuery(runsQuery))
  return <p>{result.data === undefined ? '…' : `${result.data.length} runs`}</p>
}
```
