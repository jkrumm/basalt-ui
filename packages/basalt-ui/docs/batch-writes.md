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

`batchWrites(run)` writes several control fields in one navigation, so one Back undoes them all.
Every URL write made inside `run` (a `useValue()` setter, `choose()`, `clear()` or `useReset()`
callback, of any store) leaves as one navigate per router when the outermost batch ends. It adds
one history entry if any write is a push write and otherwise replaces; a `useReset()` callback
by itself replaces, even for push fields. `run` is synchronous, so writes after an `await` miss
the batch. Device and memory fields are written at once.
A field a write names keeps that value even when another write in the batch `resets` it, in either
order.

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
