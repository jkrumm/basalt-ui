/** One `Composer` with files, chips and a kept draft: the layout fixture of its phone width test. */
import { StrictMode, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Composer } from 'basalt-ui/ai'
import type { ComposerAttachment } from 'basalt-ui/ai'

const FIGURES = [
  { id: 'revenue', label: 'Revenue, last 30 days' },
  { id: 'margin', label: 'Gross margin by product group, second quarter' },
]

// A 4:3 picture as a data URL, so the thumbnail has something to crop.
const PICTURE = `data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30" fill="teal"/><circle cx="20" cy="15" r="9" fill="gold"/></svg>',
)}`

function Fixture(): ReactElement {
  // One unsent text per chat: the box is keyed by the chat, so each keeps its own.
  const [drafts, setDrafts] = useState({ a: '', b: '' })
  const [chat, setChat] = useState<'a' | 'b'>('a')
  const [ids, setIds] = useState(FIGURES.map((f) => f.id))
  const [attached, setAttached] = useState<readonly ComposerAttachment[]>([
    { id: '1', name: 'receipt.png', preview: PICTURE },
    { id: '2', name: 'a-long-photo-name-from-the-camera-roll.png', status: 'uploading' },
    { id: '3', name: 'whiteboard.png', status: 'failed', error: 'The upload timed out.' },
  ])
  const about = FIGURES.filter((f) => ids.includes(f.id)).map((f) => ({
    ...f,
    onRemove: () => setIds((now) => now.filter((id) => id !== f.id)),
  }))
  return (
    <div className="flex h-dvh flex-col justify-end gap-2 bg-background p-3 text-foreground">
      <output data-testid="kept">{drafts[chat]}</output>
      <button type="button" data-testid="switch" onClick={() => setChat(chat === 'a' ? 'b' : 'a')}>
        Switch chat
      </button>
      <Composer
        key={chat}
        aria-label="Message"
        placeholder="Write a message"
        defaultValue={drafts[chat]}
        onDraftChange={(text) => setDrafts((now) => ({ ...now, [chat]: text }))}
        about={about}
        // The second chat keeps its own list, as an app that uploads before the send does.
        files={
          chat === 'a'
            ? { accept: 'image/*', maxSize: 1000 }
            : {
                accept: 'image/*',
                maxSize: 1000,
                value: attached,
                onFiles: (files) =>
                  setAttached((now) => [
                    ...now,
                    ...files.map((f) => ({ id: f.name, name: f.name })),
                  ]),
                onRemove: (id) => setAttached((now) => now.filter((f) => f.id !== id)),
                onRetry: (id) =>
                  setAttached((now) =>
                    now.map((f) => (f.id === id ? { id: f.id, name: f.name } : f)),
                  ),
              }
        }
        tall
        onSend={() => undefined}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fixture />
  </StrictMode>,
)
