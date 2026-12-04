/** The assistant block as /ref/assistant mounts it, over its own demo data: the layout fixture of the composer's browser pick test. */
import { i18n } from '@lingui/core'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { Assistant } from '../../../../packages/basalt-ui/blocks/assistant/Assistant'
import { MODELS, TURNS, mentionLoader } from '../demo/ref-assistant'

i18n.loadAndActivate({ locale: 'en', messages: {} })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <Assistant
        turns={TURNS}
        status="ready"
        mentions={mentionLoader}
        models={MODELS}
        onStop={() => undefined}
        onNew={() => undefined}
        onRegenerate={() => undefined}
        onDecide={() => undefined}
        onAdd={() => undefined}
        onSend={() => undefined}
      />
    </div>
  </StrictMode>,
)
