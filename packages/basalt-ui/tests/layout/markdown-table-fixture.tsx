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

// Five columns with figures and units, as a chat answer in a phone's column writes them.
const BOOKS = [
  '| Book | Why | Series | Rating (count) | English, price |',
  '|-|-|-|-|-|',
  '| Empire of the Example, Writer | vampire hunters in a world without sun | 1 of 3 | 4.7 (17,805) | TB 10,99 € |',
  '| The Samples, Author | monster squad with a vampire, dark humour | book 1, closed ending | 4.6 (14,149) | HC 18,35 €, TB 11,57 € |',
].join('\n')

const PAIRS = [
  '| Package | Command |',
  '| - | - |',
  '| Router | bun run build --filter=basalt-ui-with-a-long-tail |',
].join('\n')

// Too wide for its box even at the width where a table no longer stacks.
const WIDE = [
  '| Change | Package | Range | From | To |',
  '|-|-|-|-|-|',
  '| #173 | @tanstack/react-router | 2026-10-02/2026-12-29 | basalt-ui/content-v3 | rehype-sanitize/strict |',
].join('\n')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex flex-col gap-6 bg-background p-3 text-foreground">
      <Message from="assistant">{partView([{ type: 'text', text: TABLE }])}</Message>
      <Prose density="chat" measure={false} className="min-w-0 wrap-anywhere">
        <Markdown contentTrust="untrusted">{TABLE}</Markdown>
      </Prose>
      <div data-testid="books">
        <Prose density="chat" measure={false}>
          <Markdown contentTrust="untrusted">{BOOKS}</Markdown>
        </Prose>
      </div>
      <div data-testid="bubble" className="flex flex-col items-end">
        <div className="max-w-full">
          <Markdown contentTrust="untrusted">{BOOKS}</Markdown>
        </div>
      </div>
      <div data-testid="wide" className="w-[30rem] max-w-full wrap-anywhere">
        <Markdown contentTrust="untrusted">{WIDE}</Markdown>
      </div>
      <div data-testid="squeezed" className="w-24 wrap-anywhere">
        <Markdown contentTrust="untrusted">{PAIRS}</Markdown>
      </div>
    </div>
  </StrictMode>,
)
