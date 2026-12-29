/**
 * The ruler of a `Conversation`: a column of ticks at the start of a wide one, one per marked
 * message. It is one tab stop (arrow keys move between the ticks) and each tick is named. Ticks
 * close up when there are more than fit.
 */
import type { ReactElement, Ref } from 'react'
import { cn } from '../core/cn'
import { ai } from '../core/messages/ai'
import { useMessages } from '../core/messages/use-messages'
import { Toolbar, ToolbarButton } from '../ui/toolbar'
import { Tooltip } from '../ui/tooltip'

/** A tick of a conversation's ruler: its name, and a status color where the turn needs one. */
export type ConversationTick = {
  /** What the turn is, in a line: shown on hover and focus and read by a screen reader. */
  label: string
  /** `brand` for one that asks something of the reader; without it the tick is neutral. */
  tone?: 'brand' | 'good' | 'warn' | 'bad' | undefined
}

const FILL = { brand: 'bg-brand', good: 'bg-good', warn: 'bg-warn', bad: 'bg-bad' } as const

type ConversationRulerProps = {
  ref: Ref<HTMLDivElement>
  ticks: readonly (ConversationTick & { id: string })[]
  current: string | undefined
  onPress: (id: string) => void
}

export function ConversationRuler({
  ref,
  ticks,
  current,
  onPress,
}: ConversationRulerProps): ReactElement {
  const t = useMessages(ai)
  return (
    <div
      ref={ref}
      data-slot="ai-conversation-ruler"
      className="pointer-events-none absolute inset-y-0 start-0 hidden w-8 flex-col justify-center py-3 @wide:flex"
    >
      <Toolbar
        aria-label={t('ai.conversationTurns')}
        orientation="vertical"
        loopFocus={false}
        className="pointer-events-auto max-h-full min-h-0 flex-nowrap gap-0"
      >
        {ticks.map(({ id, label, tone }) => (
          <Tooltip key={id} label={label} side="right" delay={0}>
            <ToolbarButton
              render={
                <button
                  type="button"
                  aria-label={label}
                  aria-current={id === current || undefined}
                  onClick={() => onPress(id)}
                  className="flex h-3 min-h-0 w-8 shrink items-center justify-center focus-ring pointer-coarse:h-11"
                >
                  <span
                    aria-hidden="true"
                    className={cn(
                      'h-0.5 rounded-full',
                      tone
                        ? FILL[tone]
                        : id === current
                          ? 'bg-foreground'
                          : 'bg-muted-foreground/50',
                      id === current ? 'w-5' : 'w-3',
                    )}
                  />
                </button>
              }
            />
          </Tooltip>
        ))}
      </Toolbar>
    </div>
  )
}
