---
name: useQueue
use when: 'a reader works through a list and each act takes the open item out of it'
never when: 'the act has no Undo: leave its result on screen until the reader moves on'
instead: [notify]
subpath: basalt-ui/page
peers: []
slots: []
---

# useQueue

Work a list item by item: when the open item leaves the list (done, archived, deleted), `onOpen`
gets the nearest item after it that remains, else the nearest before it, else `null`. A link to an
item that is not listed, a change of `view` and a loading list move nothing. Use it only where the
act that removes an item offers Undo (`notify` with `undo`).

## Signature

```ts
useQueue({ ids, open, onOpen, view }: QueueOptions): void
  ids: readonly string[]  // The listed ids in the order the list shows them; `undefined` while the list loads
  open: string | null  // The open item's id; `null` when none is open
  onOpen: (id: string | null) => void  // Opens an item, or closes the reader on `null`
  view: string  // What the list is a list of (folder, filter, search): a change of it moves nothing
```

`QueueOptions` import from `basalt-ui/page`: `import type { QueueOptions } from 'basalt-ui/page'`.

## Example

```tsx
useQueue({ ids: listed?.map((m) => m.id), open: openId, onOpen: setOpenId, view: folder })
```
