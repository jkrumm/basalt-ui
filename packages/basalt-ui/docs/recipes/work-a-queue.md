---
name: work-a-queue
use-when: a reader works through a list item by item (review, approve, archive) and the next one opens by itself
---

`useQueue` opens the next item when an act takes the open one out of the list. Pass `ids` in list order (`undefined` while loading): when the open id leaves, it opens the nearest after it, else before, else none. `view` is whatever makes it another list (folder, filter, search); changing it moves nothing. Open the next item only where the act has Undo: `notify` with `undo` offers it, and your revert puts the item back and reopens it. Without Undo, keep the item in `ids` so its result stays until the reader moves on. A bulk act offers one Undo for all of it, and its toast says what does not come back.

```tsx
import { notify } from 'basalt-ui'
import { useQueue } from 'basalt-ui/page'
import { useHotkey } from 'basalt-ui/shell'
import { Button } from 'basalt-ui/ui/button'
import { useRef, useState } from 'react'

const DOCUMENTS = ['Invoice 4411', 'Delivery note 88', 'Quote 207']
const DONE = 'Done'

export function ReviewQueue() {
  const [done, setDone] = useState<readonly string[]>([])
  const [open, setOpen] = useState<string | null>(DOCUMENTS[0] ?? null)
  const waiting = DOCUMENTS.filter((id) => !done.includes(id))
  useQueue({ ids: waiting, open, onOpen: setOpen, view: 'waiting' })

  const toast = useRef('')
  const finish = (id: string) => {
    setDone((now) => [...now, id])
    toast.current = notify('success', {
      message: `${id} is done. Press Z to undo.`,
      undo: {
        revert: () => {
          setDone((now) => now.filter((other) => other !== id))
          setOpen(id)
        },
      },
    })
  }
  useHotkey('E', () => open !== null && finish(open), { enabled: open !== null })
  useHotkey('Z', () => notify.undo(toast.current))

  return (
    <>
      <ul>
        {waiting.map((id) => (
          <li key={id}>
            <Button variant="ghost" aria-pressed={id === open} onClick={() => setOpen(id)}>
              {id}
            </Button>
          </li>
        ))}
      </ul>
      {open !== null && <Button onClick={() => finish(open)}>{DONE}</Button>}
    </>
  )
}
```
