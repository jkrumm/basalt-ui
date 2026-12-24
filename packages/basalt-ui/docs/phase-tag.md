---
name: phaseTag
use when: 'page code must know whether a query or a combined read shows data, to word a heading or a count'
never when: 'a part takes `phase` itself (pass it the query) or a region renders one result'
instead: [combineQueries, QueryState]
subpath: basalt-ui/cards
peers: []
slots: []
---

# phaseTag

What a frame given this `phase` shows, for page code that words something of its own: the data is
on screen at `'ready'` and `'stale'`; `'loading'`, `'offline'` and `'error'` have none. Takes a
`Phase`, a query or the result of `combineQueries`. Never `'empty'`: that needs the frame's `empty`.

## Signature

```ts
phaseTag(phase: Phase | QueryStateLike): Exclude<PhaseTag, "empty">
```

`Phase`, `PhaseTag`, `QueryStateLike` import from `basalt-ui/cards`: `import type { Phase, PhaseTag, QueryStateLike } from 'basalt-ui/cards'`.

## Example

```tsx
const read = combineQueries(pace, quota)
const tag = phaseTag(read)
const shows = tag === 'ready' || tag === 'stale'
```
