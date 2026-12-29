/** A chat answer with a table, as an assistant turn and in an app's own `wrap-anywhere` Prose. */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Message, partView } from 'basalt-ui/ai'
import { Markdown } from 'basalt-ui/content'
import { Prose } from 'basalt-ui/page'

const TABLE = [
  'What shipped this week:',
  '',
  '| Change | Package | What it does | Date |',
  '| - | - | - | - |',
  '| #173 | basalt-ui | The composer keeps the draft when a send fails and says why | 2026-12-29 |',
  '| #1204 | @tanstack/react-router | Run `bun run build --filter=basalt-ui` before the layout tests read the new sheet | 2026-12-28 |',
  '| #98 | rehype-sanitize | Raw HTML is dropped from every answer a model writes | 2026-12-21 |',
  '| #2556 | react-markdown | Footnotes link back to the sentence that named them | 2026-11-30 |',
  '| #7 | remark-gfm | Task lists and strikethrough render in answers | 2026-10-02 |',
].join('\n')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex flex-col gap-6 bg-background p-3 text-foreground">
      <Message from="assistant">{partView([{ type: 'text', text: TABLE }])}</Message>
      <Prose density="chat" measure={false} className="min-w-0 wrap-anywhere">
        <Markdown contentTrust="untrusted">{TABLE}</Markdown>
      </Prose>
      <div data-testid="squeezed" className="w-24 wrap-anywhere">
        <Markdown contentTrust="untrusted">{TABLE}</Markdown>
      </div>
    </div>
  </StrictMode>,
)
