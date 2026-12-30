---
name: notify
use when: 'a result needs a short, passing note the user can ignore'
never when: 'the message must be read to continue, or belongs next to a field'
instead: [Alert, Dialog]
subpath: basalt-ui
peers: []
slots: []
---

# notify

Show a toast. Returns its id. Errors stay until dismissed; every other kind closes after 5 s; an
explicit `autoClose` under 5000 is raised to 5000. An identical payload within 1,500 ms returns
the first toast's id and shows nothing new. A `key` makes a re-emit update the earlier toast of
that key in place, under the same id, instead of stacking beside it. `undo` offers Undo, which inverts the change; `action` adds
one more button beside it for a follow-up (`run` fires at most once, the toast closes after it).
Every call with `undo` also enters the undo history (`notify.undoLast`, `notify.redo`). A later
call with the same `key` and no `undo` removes that key's changes from it.

## Signature

```ts
notify(kind: NotifyKind, input: NotificationPayload): string
```

`NotificationPayload` import from `basalt-ui`: `import type { NotificationPayload } from 'basalt-ui'`.

## Example

```tsx
notify('success', { message: 'Saved' })
notify('error', { message: 'Upload failed', title: 'photo.jpg' })
notify('error', { message: 'Sync failed', key: 'sync' })
notify('info', { message: 'Sending…', key: 'send', autoClose: false, undo: { revert: cancel } })
notify('success', { message: 'Sent', key: 'send' })
notify('info', { message: 'Category set', action: { label: 'Always for Rewe', run: () => saveRule() } })
notify('error', { title: 'TV off failed', message: 'soundbar.off: no IR answer', details: ['tv.off: ok', 'soundbar.off: no IR answer'] })
```
