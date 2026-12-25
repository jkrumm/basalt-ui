/** The assistant block as /ref/assistant mounts it, over its own demo data: the layout fixture of the composer's browser pick test. */
import { i18n } from '@lingui/core'
import { I18nProvider } from '@lingui/react'
import { StrictMode, useState } from 'react'
import type { ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Assistant } from '../../../../packages/basalt-ui/blocks/assistant/Assistant'
import { MODELS, mentionLoader, useSeedTurns } from '../demo/ref-assistant'

i18n.loadAndActivate({ locale: 'en', messages: {} })

function Fixture(): ReactElement {
  const turns = useSeedTurns()
  const [models, setModels] = useState<readonly string[]>(['atlas-4', 'swift-2'])
  return (
    <div className="flex h-dvh flex-col bg-background text-foreground">
      <Assistant
        turns={turns}
        status="ready"
        mentions={mentionLoader}
        models={MODELS}
        selectedModels={models}
        onModelChange={setModels}
        feedback={{}}
        onFeedback={() => undefined}
        onStop={() => undefined}
        onNew={() => undefined}
        onRegenerate={() => undefined}
        onDecide={() => undefined}
        onAdd={() => undefined}
        onSend={() => undefined}
      />
    </div>
  )
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <I18nProvider i18n={i18n}>
      <Fixture />
    </I18nProvider>
  </StrictMode>,
)
