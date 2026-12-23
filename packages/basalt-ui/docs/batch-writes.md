---
name: batchWrites
use when: 'one click sets or clears several control fields'
never when: 'the click writes one field (call its setter), or it moves to another page (`navTarget`, a typed `Link`)'
instead: [defineControls]
subpath: basalt-ui/router
peers: ['@tanstack/react-router']
slots: []
---

# batchWrites

Writes several control fields in one navigation: every URL write made inside `run` (a
`useValue()` setter, `choose()`, `clear()`, a `useReset()` callback, of any store) leaves as one
navigate per router when the outermost batch ends, with one history entry if any of them is a
push write, so one Back undoes them all; otherwise it replaces. `run` is synchronous: a write
after an `await` is outside the batch. Device and memory fields are written at once.

## Signature

```ts
batchWrites(run: () => void): void
```

## Example

```tsx
batchWrites(() => {
  setStatus(['open'])
  setOwner('me')
  list.field.q.clear()
})
```
