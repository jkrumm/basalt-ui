/** One `Composer` with files, chips and a kept draft: the layout fixture of its phone width test. */
import { StrictMode, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Composer } from 'basalt-ui/ai'

const FIGURES = [
  { id: 'revenue', label: 'Revenue, last 30 days' },
  { id: 'margin', label: 'Gross margin by product group, second quarter' },
]

function Fixture(): ReactElement {
  // One unsent text per chat: the box is keyed by the chat, so each keeps its own.
  const [drafts, setDrafts] = useState({ a: '', b: '' })
  const [chat, setChat] = useState<'a' | 'b'>('a')
  const [ids, setIds] = useState(FIGURES.map((f) => f.id))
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
        files={{ accept: 'image/*', maxSize: 1000 }}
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
