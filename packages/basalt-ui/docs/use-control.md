---
name: useControl
use when: 'a component reads or writes a field, a `persisted` store, a synced state or any other handle basalt returns'
never when: 'the value lives in component state only (`useState`), or a part already takes the handle (`state={handle}`): pass it and let the part read'
instead: [defineControls]
subpath: basalt-ui
peers: []
slots: []
---

# useControl

Reads a state handle: `[value, set]` for a field, a stored value or a table's state, the whole
`{ value, set, status }` for a synced state. Call it where a hook may be called.

## Signature

```ts
useControl<R>(handle: ValueHandle<R>): R
  useValue: () => R
```

`ValueHandle` import from `basalt-ui`: `import type { ValueHandle } from 'basalt-ui'`.

## Example

```tsx
const [q, setQ] = useControl(list.field.q)
const { value, set, status } = useControl(prefs)
```
