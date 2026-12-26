// A recipe file the playground typecheck compiles; gen-recipes copies the region into the doc.
// #region recipe:work-a-queue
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
      // oxlint-disable-next-line basalt/label-literal -- recipe code the package docs print; it binds no catalogue; no basalt-ui gap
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
// #endregion
