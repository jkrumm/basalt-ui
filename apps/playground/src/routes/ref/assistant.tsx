import { msg } from '@lingui/core/macro'
import { useLingui } from '@lingui/react/macro'
import { createFileRoute } from '@tanstack/react-router'
import { defineControls, field } from 'basalt-ui/router'
import { useState } from 'react'
import type { ReactElement } from 'react'
import { Assistant } from '../../../../../packages/basalt-ui/blocks/assistant/Assistant'
import type { Feedback } from '../../../../../packages/basalt-ui/blocks/assistant/Assistant'
import type { Turn } from '../../../../../packages/basalt-ui/blocks/assistant/model'
import { label } from '../../demo/i18n'
import { MODELS, answerApproval, mentionLoader, useSeedTurns } from '../../demo/ref-assistant'
import { useAssistantWords } from '../../demo/ref-words'
import { unwired } from '../../demo/unwired'

/** `?draft=` opens the composer with a draft: `?draft=Ask @nord` shows the mention list open. */
const assistantControls = defineControls({
  id: 'ref-assistant',
  scope: 'page',
  fields: { draft: field.string('') },
})

let turnId = 100

function AssistantRoute(): ReactElement {
  const { t } = useLingui()
  const { draft } = assistantControls.useValues()
  // Null until the reader sends or starts over: the seeded exchanges follow the language till then.
  const seeded = useSeedTurns()
  const [own, setTurns] = useState<readonly Turn[] | null>(null)
  const turns = own ?? seeded
  const words = useAssistantWords()
  const [models, setModels] = useState<readonly string[]>(['atlas-4', 'swift-2'])
  const [feedback, setFeedback] = useState<Readonly<Record<string, Feedback>>>({})
  return (
    <Assistant
      words={words}
      turns={turns}
      status="ready"
      draft={draft}
      mentions={mentionLoader}
      models={MODELS}
      selectedModels={models}
      onModelChange={setModels}
      feedback={feedback}
      onFeedback={(id, value) => setFeedback((before) => ({ ...before, [id]: value }))}
      onStop={unwired}
      onNew={() => setTurns([])}
      onRegenerate={unwired}
      onDecide={(decision) => setTurns((before) => answerApproval(before ?? seeded, decision))}
      onAdd={unwired}
      onSend={({ text }) => {
        turnId += 2
        setTurns((before) => [
          ...(before ?? seeded),
          { id: `t${turnId}`, from: 'user', parts: [{ type: 'text', text }] },
          {
            id: `t${turnId + 1}`,
            from: 'assistant',
            parts: [
              {
                type: 'text',
                text: t`This reference page has no model behind it: the reply is fixed.`,
              },
            ],
          },
        ])
      }}
    />
  )
}

export const Route = createFileRoute('/ref/assistant')({
  staticData: { title: label(msg`Assistant`) },
  validateSearch: assistantControls.validateSearch,
  search: { middlewares: assistantControls.middlewares },
  component: AssistantRoute,
})
