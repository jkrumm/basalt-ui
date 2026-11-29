/**
 * The composer-mention layout fixture: the assistant block as /ref/assistant mounts it, over its
 * own demo data. `window.sent` collects what `onSend` received.
 */
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Assistant } from '../../../../packages/basalt-ui/blocks/assistant/Assistant'
import type { MentionTarget } from '../../../../packages/basalt-ui/blocks/assistant/model'
import { MODELS, TURNS, mentionLoader } from '../demo/ref-assistant'

const sent: unknown[] = []
;(window as unknown as { sent: unknown[] }).sent = sent
const draft = new URLSearchParams(location.search).get('draft') ?? undefined

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <Assistant
        turns={TURNS}
        status="ready"
        {...(draft !== undefined && { draft })}
        mentions={mentionLoader}
        models={MODELS}
        onStop={() => undefined}
        onNew={() => undefined}
        onRegenerate={() => undefined}
        onDecide={() => undefined}
        onSend={(message) =>
          void sent.push(message satisfies { mentions: readonly { value: MentionTarget }[] })
        }
      />
    </div>
  </StrictMode>,
)
