---
name: useFreshness
use when: 'a page shows how old its data is, or wires a refresh button to the queries it reads'
never when: 'the refresh is a server job with its own state (pass the `RefreshButton` its own props)'
instead: [RefreshButton, useConnection]
subpath: basalt-ui/data
peers: ['@tanstack/react-query']
slots: []
---

# useFreshness

The freshness of the data behind `keys` (every active query when omitted) and the props of a
`RefreshButton`: `{...useFreshness().button}`. `fetch` is `error` over `paused` over `stale` over
`fresh`, `none` with no active query; `button.onSync` invalidates the keys; `button.error` is
the failing query's message. `source` reads an upstream timestamp out of the data (a Garmin
sync time) against `sourceMaxAge` and returns it as `sourceAt`; the button prints it
(`button.dataAt`) and marks it once it is too old (`button.dataStale`). The server render carries
no age, so it hydrates cleanly.
Needs a client from `createQueryClient`.

## Signature

```ts
useFreshness(keys?: readonly QueryKey[], options?: FreshnessOptions): FreshnessView
```

`FreshnessOptions`, `FreshnessView` import from `basalt-ui/data`: `import type { FreshnessOptions, FreshnessView } from 'basalt-ui/data'`.

## Example

```tsx
const freshness = useFreshness([['usage']])
<RefreshButton scope="page" {...freshness.button} />
```
