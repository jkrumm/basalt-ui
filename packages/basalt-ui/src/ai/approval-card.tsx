/**
 * `ApprovalCard`: a tool call that waits for the person. Pending shows what the call would do over
 * Approve and Deny; approved and denied replace the two buttons by one result line. The state is a
 * prop: the chat and its wire stay the app's, and nothing resolves without a click.
 */
import { useEffect, useRef } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { ai } from '../core/messages/ai'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import { Status } from '../ui/status'

export type ApprovalCardProps = {
  /** The tool's name. */
  name: string
  /** `ToolView.state` `awaiting-approval` is pending, `denied` is denied, a state after the yes is approved. */
  state: 'pending' | 'approved' | 'denied'
  /** What the call would do, one labelled value per row. */
  details?: readonly { label: string; value: string; mono?: boolean }[] | undefined
  /** Why it was denied; shown only then, as plain text. */
  reason?: string | undefined
  onApprove?: (() => void) | undefined
  onDeny?: (() => void) | undefined
}

/** Every `data-slot` this module renders. */
export const approvalCardParts = ['ai-approval'] as const

/**
 * The approval of one tool call. The result line is a status region that takes focus once, after a
 * click made on this card, unless the person has moved to another control since.
 *
 * @useWhen a model's tool call must not run until the person says yes
 * @neverWhen the person confirms an action of their own (use a Dialog), or the call needs no answer (ReasoningTrace shows it)
 * @instead Dialog, ReasoningTrace
 *
 * @example
 * <ApprovalCard name="deleteFile" state="pending" details={[{ label: 'path', value: '/tmp/a', mono: true }]} />
 */
export function ApprovalCard({
  name,
  state,
  details,
  reason,
  onApprove,
  onDeny,
}: ApprovalCardProps): ReactElement {
  const t = useMessages(ai)
  const root = useRef<HTMLFieldSetElement>(null)
  const result = useRef<HTMLOutputElement>(null)
  const clicked = useRef(false)
  const resolved = state === 'approved' || state === 'denied'

  useEffect(() => {
    if (!clicked.current || !resolved) return
    clicked.current = false
    // The pressed button is gone, so focus sits on the body; a control elsewhere keeps it.
    const at = document.activeElement
    if (at === null || at === document.body || root.current?.contains(at)) result.current?.focus()
  }, [resolved])

  const answer = (respond: (() => void) | undefined) => () => {
    clicked.current = true
    respond?.()
  }

  return (
    <fieldset
      ref={root}
      aria-label={name}
      data-slot="ai-approval"
      data-state={state}
      className="relative m-0 flex w-full min-w-0 flex-col gap-2 rounded-ctrl border-0 bg-inset p-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <span className="min-w-0 font-mono text-sm break-all text-foreground">{name}</span>
        {state === 'pending' && <Status tone="warn">{t('ai.toolAwaitingApproval')}</Status>}
      </div>
      {details !== undefined && details.length > 0 && (
        <dl className="m-0 grid grid-cols-[fit-content(40%)_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm leading-6">
          {details.map((row, at) => (
            <div key={at} className="contents">
              <dt className="break-words text-muted-foreground">{row.label}</dt>
              <dd className={cn('m-0 break-words whitespace-pre-wrap', row.mono && 'font-mono')}>
                {row.value}
              </dd>
            </div>
          ))}
        </dl>
      )}
      {state === 'pending' && (
        <div className="flex flex-wrap gap-2 pointer-coarse:gap-5">
          <Button variant="primary" onClick={answer(onApprove)}>
            {t('ai.approve')}
          </Button>
          <Button onClick={answer(onDeny)}>{t('ai.deny')}</Button>
        </div>
      )}
      {/* Always mounted, so a screen reader hears the line arrive; empty it takes no room. */}
      <output
        ref={result}
        tabIndex={-1}
        className={cn(
          resolved
            ? 'flex animate-enter-item flex-col items-start gap-1 self-start rounded-ctrl focus-ring'
            : 'absolute',
        )}
      >
        {state === 'approved' && <Status tone="good">{t('ai.approved')}</Status>}
        {state === 'denied' && (
          <>
            <Status tone="neutral">{t('ai.toolDenied')}</Status>
            {typeof reason === 'string' && reason !== '' && (
              <span className="text-sm break-words whitespace-pre-wrap text-muted-foreground">
                {reason}
              </span>
            )}
          </>
        )}
      </output>
    </fieldset>
  )
}
