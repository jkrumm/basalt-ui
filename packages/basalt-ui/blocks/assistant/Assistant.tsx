import { ApprovalCard, Composer, Message, partView } from 'basalt-ui/ai'
import type {
  ComposerMessage,
  ComposerProps,
  ComposerStatus,
  MessageAction,
  ToolView,
} from 'basalt-ui/ai'
import { Page, PageBar } from 'basalt-ui/page'
import { ScrollArea } from 'basalt-ui/ui/scroll-area'
import { Status } from 'basalt-ui/ui/status'
import { ClipboardList, FileSpreadsheet, SquarePen } from 'lucide-react'
import type { ReactElement } from 'react'
import type { Decision, MentionTarget, Turn, TurnPart } from './model'
import { ASSISTANT_WORDS } from './words'
import type { AssistantWords } from './words'

/** The tool's name as the model calls it: an identifier, not a word. */
const PLACE_ORDER = 'place_order'

export type Feedback = Extract<MessageAction, { kind: 'feedback' }>['value']
type Mentions = NonNullable<ComposerProps<MentionTarget>['mentions']>['source']
type Models = NonNullable<ComposerProps['model']>['options']

export type AssistantProps = {
  /** The conversation so far, oldest first; the last assistant turn may still stream. */
  turns: readonly Turn[]
  /** The chat's status, from `useChat`. */
  status: ComposerStatus
  /** Sends the text with its mentions and files; a rejection gives the draft back. */
  onSend: (message: ComposerMessage<MentionTarget>) => unknown
  /** Stops the reply that streams, `useChat`'s `stop`. */
  onStop: () => void
  /** Asks for the reply to a turn again. */
  onRegenerate: (turnId: string) => void
  /** Answers a tool call that waits for approval. */
  onDecide: (decision: Decision) => void
  /** Starts an empty conversation. */
  onNew: () => void
  /** Adds what the composer's add menu names, a report or an order, to the message. */
  onAdd: (kind: 'report' | 'order') => void
  /** What `@` lists: suppliers and parts, grouped, or a loader. */
  mentions: Mentions
  /** The models the picker offers, grouped. */
  models: Models
  /** The ids of the models picked, empty while none is. */
  selectedModels: readonly string[]
  /** The reader picked other models: every id now picked. */
  onModelChange: (models: string[]) => void
  /** The reader's rating of each rated answer, by turn id. */
  feedback: Readonly<Record<string, Feedback>>
  /** The reader rated an answer, or took the rating back (`null`). */
  onFeedback: (turnId: string, value: Feedback) => void
  /** The draft the composer opens with. */
  draft?: string
  /** The words the thread writes; the English default when none is passed. */
  words?: AssistantWords
}

const textOf = (turn: Turn): string =>
  turn.parts.flatMap((part) => (part.type === 'text' ? [part.text] : [])).join('\n\n')

const written = (value: unknown): string =>
  typeof value === 'string' ? value : JSON.stringify(value)

/** The call's arguments as the card's rows, a list one entry a line. */
const detailsOf = (args: unknown) =>
  Object.entries(args ?? {}).map(([label, value]) => ({
    label,
    value: Array.isArray(value) ? value.map(written).join('\n') : written(value),
    mono: true,
  }))

/** The renderer of `place_order`, which asks first: its card, or its name where nothing was asked. */
const orderRenderer =
  (parts: readonly TurnPart[], onDecide: AssistantProps['onDecide']) => (view: ToolView) => {
    // `ToolView` carries no id, so the request is found by the arguments themselves.
    const approval = parts.find((part) => 'input' in part && part.input === view.args)?.approval
    const failure = view.state === 'error' && <Status tone="bad">{view.error ?? view.name}</Status>
    const refused = view.state === 'denied' || approval?.approved === false
    const unasked =
      approval === undefined ||
      (approval.approved === undefined && (view.state === 'done' || view.state === 'error'))
    if (!refused && unasked) {
      return (
        <>
          <span className="font-mono text-sm">{PLACE_ORDER}</span>
          {failure}
        </>
      )
    }
    const decide = (approved: boolean) => () => {
      if (approval !== undefined) onDecide({ id: approval.id, tool: view.name, approved })
    }
    return (
      <>
        <ApprovalCard
          name={view.name}
          state={refused ? 'denied' : approval?.approved ? 'approved' : 'pending'}
          details={detailsOf(view.args)}
          reason={approval?.reason}
          onApprove={decide(true)}
          onDeny={decide(false)}
        />
        {failure}
      </>
    )
  }

/**
 * An assistant over the inventory: the conversation as turns, each answer with its folded
 * reasoning, and the composer at the foot with mentions, attachments and a model picker.
 */
export function Assistant({
  turns,
  status,
  onSend,
  onStop,
  onRegenerate,
  onDecide,
  onNew,
  onAdd,
  mentions,
  models,
  selectedModels,
  onModelChange,
  feedback,
  onFeedback,
  draft,
  words = ASSISTANT_WORDS,
}: AssistantProps): ReactElement {
  const busy = status === 'submitted' || status === 'streaming'
  const last = turns.at(-1)
  const actionsOf = (turn: Turn): MessageAction[] =>
    turn.from === 'user'
      ? [{ kind: 'copy', text: textOf(turn) }]
      : [
          { kind: 'copy', text: textOf(turn) },
          {
            kind: 'feedback',
            value: feedback[turn.id] ?? null,
            onChange: (value) => onFeedback(turn.id, value),
          },
          { kind: 'regenerate', onSelect: () => onRegenerate(turn.id), disabled: busy },
        ]

  return (
    <Page area="ref-assistant" fill>
      <PageBar actions={[{ id: 'new', label: words.newChat, icon: SquarePen, onClick: onNew }]} />
      <div data-shot="assistant" className="flex min-h-0 flex-1 flex-col">
        <div className="grid min-h-0 flex-1 grid-rows-1 p-1">
          <ScrollArea aria-label={words.conversation}>
            <ol className="flex flex-col items-center gap-6 py-6">
              {turns.map((turn) => {
                const live = busy && turn === last && turn.from === 'assistant'
                return (
                  <li key={turn.id} className="flex w-full max-w-3xl flex-col px-4">
                    <Message from={turn.from} streaming={live} actions={actionsOf(turn)}>
                      {turn.from === 'user'
                        ? textOf(turn)
                        : partView(turn.parts, {
                            settled: !live,
                            toolRenderers: { [PLACE_ORDER]: orderRenderer(turn.parts, onDecide) },
                          })}
                    </Message>
                  </li>
                )
              })}
            </ol>
          </ScrollArea>
        </div>
        <div className="flex justify-center px-4 pb-4">
          <Composer<MentionTarget>
            aria-label={words.composer.label}
            placeholder={words.composer.placeholder}
            className="w-full max-w-3xl"
            {...(draft !== undefined && { defaultValue: draft })}
            status={status}
            onStop={onStop}
            onSend={onSend}
            mentions={{ source: mentions }}
            add={[
              {
                id: 'report',
                label: words.composer.add.report,
                icon: FileSpreadsheet,
                onSelect: () => onAdd('report'),
              },
              {
                id: 'order',
                label: words.composer.add.order,
                icon: ClipboardList,
                onSelect: () => onAdd('order'),
              },
            ]}
            files={{ accept: 'image/*,.pdf,.csv', maxSize: 10_000_000, maxFiles: 4 }}
            model={{
              'aria-label': words.composer.models,
              multiple: true,
              options: models,
              value: selectedModels,
              onValueChange: onModelChange,
            }}
          />
        </div>
      </div>
    </Page>
  )
}
