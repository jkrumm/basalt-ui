---
name: file-drop
use-when: a form takes a file from the person, by a picker first and by dropping onto the page as an enhancement
---

`FileUpload` (`basalt-ui/ui/file-upload`) ships the picker and the drop zone: use it first. The transport, progress and limits stay the app's. This recipe is the hand-built fallback for a surface `FileUpload` does not fit.
A file picker is one focusable Button: Enter or Space opens the file dialog, so picking never requires a drop. The Button opens a visually hidden `<input type="file">` beside it. That input is out of the tab order and hidden from assistive technology, leaving the Button as the one keyboard and screen reader control.
`label` is a required string: it names the control. Dropping is an enhancement on the wrapper, and `data-over` is the only state it draws.
The recipe hands back `File[]` and holds none of them: validate the type and size where the app decides, and show the failure through the form's error.

```tsx
import { Button } from 'basalt-ui/ui/button'
import { useRef, useState } from 'react'
import type { DragEvent, ReactElement } from 'react'

/** The label is required: it names the picker for a screen reader as well as for the eye. */
export function FileDrop(p: {
  label: string
  accept?: string
  onFiles: (files: File[]) => void
}): ReactElement {
  const [over, setOver] = useState(false)
  const picker = useRef<HTMLInputElement>(null)
  const drop = (event: DragEvent): void => {
    event.preventDefault()
    setOver(false)
    p.onFiles([...event.dataTransfer.files])
  }
  return (
    <div
      data-over={over || undefined}
      className="rounded-ctrl border border-dashed border-input p-4 data-over:bg-muted"
      onDragOver={(event) => {
        event.preventDefault()
        setOver(true)
      }}
      onDragLeave={() => setOver(false)}
      onDrop={drop}
    >
      <Button variant="secondary" onClick={() => picker.current?.click()}>
        {p.label}
      </Button>
      <input
        ref={picker}
        type="file"
        multiple
        tabIndex={-1}
        aria-hidden
        className="sr-only"
        {...(p.accept !== undefined && { accept: p.accept })}
        onChange={(event) => {
          p.onFiles([...(event.currentTarget.files ?? [])])
          event.currentTarget.value = '' // the same file picked again is a change
        }}
      />
    </div>
  )
}
```
