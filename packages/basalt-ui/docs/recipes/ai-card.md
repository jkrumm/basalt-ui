---
name: ai-card
use-when: a card shows a model summary that streams in (a personalised or generated note), held at one height
---

`useCompletion` streams into `Markdown` as untrusted text. The panel's `bodySize` height is the body box at every phase: `loading` until the first token, `ready` after, so the card never moves; a longer one scrolls inside it. Serve it with `streamText(...).toUIMessageStreamResponse()`.
`data-state` and `aria-busy` mark the live text. Trust stays `untrusted`: a generated summary is model text.

```tsx
import { useCompletion } from '@ai-sdk/react' // basalt-agent-allow: one completion, no thread
import { DataPanel } from 'basalt-ui/cards'
import { Markdown } from 'basalt-ui/content'
import { ScrollArea } from 'basalt-ui/ui/scroll-area'
import { useEffect } from 'react'

export function AiCard({ api, prompt }: { api: string; prompt: string }) {
  const { completion, complete, stop, isLoading, error } = useCompletion({ api })
  useEffect(() => {
    void complete(prompt)
    return stop // unmount or a new prompt ends the request
  }, [complete, prompt, stop])
  const phase = error
    ? { tag: 'error' as const, message: error.message }
    : completion
      ? 'ready'
      : 'loading'
  return (
    <DataPanel
      title="Summary"
      phase={phase}
      bodySize={{ height: 160 }}
      body={() => (
        <ScrollArea aria-label="Summary" className="max-h-64">
          <div
            data-state={isLoading ? 'streaming' : 'settled'}
            aria-busy={isLoading}
            className="px-(--basalt-card-edge)"
          >
            <Markdown contentTrust="untrusted" streaming={isLoading}>
              {completion}
            </Markdown>
          </div>
        </ScrollArea>
      )}
    />
  )
}
```
