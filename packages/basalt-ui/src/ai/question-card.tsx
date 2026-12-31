import { useEffect, useEffectEvent, useId, useRef, useState } from 'react'
import type { ReactElement } from 'react'
import { useOverflows } from '../common/use-overflows'
import { cn } from '../core/cn'
import { confirmsComposition } from '../core/commit-key'
import { ai } from '../core/messages/ai'
import { common } from '../core/messages/common'
import { lists } from '../core/messages/lists'
import { useMessages } from '../core/messages/use-messages'
import { Button } from '../ui/button'
import { Input } from '../ui/input'
import { Kbd } from '../ui/kbd'
import { Radio, RadioGroup } from '../ui/radio-group'
import { CheckGlyph, ChevronGlyph } from './glyphs'

/** What was chosen: one of the answers, or the person's own words. */
export type QuestionAnswer = { value: string } | { text: string }

export type QuestionCardProps = {
  /** Who asks, as a sentence (`Mail in daily use asks`). */
  who: string
  /**
   * Names the matter where one card steps through several: a new name starts from its own proposal
   * with empty words. Left out, all its words name it, so pass it where they change while open (a
   * countdown in `unanswered`).
   */
  matterId?: string
  /** The one matter, in one sentence. */
  question: string
  /** Why it is asked. Folded to two lines, with More, where it runs longer in the card's width. */
  why?: string | undefined
  /** Two to four answers. Keys 1 to 4 pick them in this order. */
  answers: readonly { value: string; label: string }[]
  /** The `value` of the answer the asker proposes: marked, and chosen until the person picks. */
  proposed: string
  /** A last row for the person's own words. Default true. */
  ownWords?: boolean | undefined
  /**
   * The own words the matter starts with, read when the card mounts or the matter changes. Words
   * here choose the own row, so Enter sends them and not the proposal.
   */
  defaultOwnText?: string | undefined
  /**
   * The own words after every keystroke, so an app keeps the draft per `matterId` and gives it back
   * as `defaultOwnText`; drop it once the answer has arrived.
   */
  onDraftChange?: ((text: string) => void) | undefined
  /** What happens without an answer (`No answer: after 12 hours`). */
  unanswered?: string | undefined
  /** Several matters at once: this is number `current` of `total`, and the arrows ask for another. */
  step?: { current: number; total: number; onStep: (next: number) => void } | undefined
  /** Set once answered: the card becomes one thin line, the question and this answer. */
  answered?: string | undefined
  /** Send the answer. A returned promise holds the buttons; a rejected one shows that it did not arrive. */
  onAnswer: (answer: QuestionAnswer) => void | Promise<unknown>
  /** Put the matter aside; without it there is no button. */
  onLater?: (() => void) | undefined
  /** Layout only (`w-full`, `max-w-3xl`). */
  className?: string
}

const ROW =
  'flex min-h-8 cursor-pointer items-center gap-3 rounded-ctrl px-2 py-1 hover:bg-accent has-data-checked:bg-inset pointer-coarse:min-h-11'

/** The key that picks a row, for a keyboard; the radio names itself, so it is not read out. */
const keycap = (n: number): ReactElement => (
  <span aria-hidden="true" className="flex shrink-0 pointer-coarse:hidden">
    <Kbd>{String(n)}</Kbd>
  </span>
)

/** The own-words row among the radios; no app's answer value starts with a NUL. */
const OWN = '\u0000own'

type Draft = {
  matter: string
  pick: string | undefined
  text: string
  sent: boolean
  failed: boolean
  /** The person unfolded the reason. */
  more: boolean
}

/**
 * One question to a person: who asks, one matter, two to four answers with the proposed one chosen,
 * their own words, and what happens without an answer. It takes the full width it is given, so it
 * can stand docked over a composer. A long reason folds to two lines with More, so the answers stay
 * in reach; unfolding it keeps the pick and the typed words. While it is open, keys 1 to 4 pick an answer and Enter sends
 * it, from inside the card, or with nothing focused while it is the only open card. Several matters are stepped through; the
 * pick and the typed words reset when the matter changes. The card keeps the words only while it is
 * mounted: an app that unmounts it keeps them with `onDraftChange` and `defaultOwnText`.
 *
 * @useWhen a model or an agent asks the person to choose, and can propose one answer
 * @neverWhen a tool call waits for a yes or a no (use ApprovalCard), or the person confirms an action of their own (use a Dialog)
 * @instead ApprovalCard, Dialog
 *
 * @example
 * <QuestionCard who="Mail asks" question="Ask for the passkey each time?" proposed="12h"
 *   answers={[{ value: '12h', label: 'After 12 hours' }, { value: 'each', label: 'Every time' }]}
 *   onAnswer={(answer) => send(answer)} />
 */
export function QuestionCard({
  who,
  matterId,
  question,
  why,
  answers,
  proposed,
  ownWords = true,
  defaultOwnText = '',
  onDraftChange,
  unanswered,
  step,
  answered,
  onAnswer,
  onLater,
  className,
}: QuestionCardProps): ReactElement {
  const t = useMessages(ai)
  const tCommon = useMessages(common)
  const tLists = useMessages(lists)
  const id = useId()
  const root = useRef<HTMLDivElement>(null)
  const result = useRef<HTMLOutputElement>(null)
  const clicked = useRef(false)

  // Every word of the matter names it: a lost draft costs less than an answer sent for another matter.
  const matter = matterId ?? JSON.stringify([who, question, why, unanswered, answers])
  const fresh: Draft = {
    matter,
    pick: ownWords && defaultOwnText !== '' ? OWN : undefined,
    text: defaultOwnText,
    sent: false,
    failed: false,
    more: false,
  }
  const [held, setHeld] = useState<Draft>(fresh)
  // Another matter starts from its own proposal; the same card stays, so focus on a stepper does too.
  if (held.matter !== matter) setHeld(fresh)
  const { pick: own, text, sent, failed, more } = held.matter === matter ? held : fresh
  // Only the person's own pick is held, by value: until then the proposal is followed where it moves.
  const offered = (value: string | undefined): boolean => answers.some((a) => a.value === value)
  const pick = own === OWN || offered(own) ? own : offered(proposed) ? proposed : undefined
  const patch = (next: Partial<Draft>): void => setHeld((before) => ({ ...before, ...next }))

  const ownLabel = t('ai.questionOwn')
  const open = answered === undefined
  const chosen: QuestionAnswer | undefined =
    pick === OWN
      ? text.trim() === ''
        ? undefined
        : { text: text.trim() }
      : pick === undefined
        ? undefined
        : { value: pick }

  // Whether the reason runs past its two lines is the layout's call: the box, not a character count.
  const reason = useRef<HTMLParagraphElement>(null)
  const overflows = useOverflows(reason, {
    content: why,
    // Unfolded it has nothing to measure; Less stays. Answered, the reason is gone.
    off: !open || more,
  })

  // The matters whose answers are on their way, so a second Enter does not send one twice.
  const sending = useRef(new Set<string>())
  const send = (): void => {
    if (chosen === undefined || sending.current.has(matter)) return
    clicked.current = true
    const sentFor = matter
    const settle = (next: Partial<Draft>): void =>
      setHeld((now) => (now.matter === sentFor ? { ...now, ...next } : now))
    let going: void | Promise<unknown>
    try {
      going = onAnswer(chosen)
    } catch (error) {
      // A throw is a failed send, like a rejection.
      going = Promise.reject(error)
    }
    if (going === undefined) return
    sending.current.add(sentFor)
    settle({ sent: true, failed: false })
    const finish = (rejected: boolean): void => {
      sending.current.delete(sentFor)
      settle({ sent: false, failed: rejected })
    }
    void going.then(
      () => finish(false),
      () => finish(true),
    )
  }

  const onKey = useEffectEvent((event: KeyboardEvent) => {
    const { key, target } = event
    // A radio takes Enter itself (it must not submit a form), so there the taken key is still the card's.
    const radio = target instanceof HTMLElement && target.closest('[role=radio]') !== null
    if (event.repeat || (event.defaultPrevented && !(key === 'Enter' && radio))) return
    if (confirmsComposition({ key, keyCode: event.keyCode, nativeEvent: event })) return
    if (event.altKey || event.ctrlKey || event.metaKey) return
    if (!(target instanceof HTMLElement)) return
    // Never a key meant for another control: only from inside the card, or with nothing focused.
    if (!root.current?.contains(target)) {
      // With nothing focused the keys belong to the card only while it is the one open card.
      const only =
        document.querySelectorAll('[data-slot=ai-question][data-state=open]').length === 1
      if (target !== document.body || !only) return
    }
    const typing = target.matches('input:not([type=radio]), textarea')
    if (key === 'Enter') {
      // A radio is a button too: Enter on it sends, on any other button or link it is that control's.
      const other = target.closest('button,a')
      if (other !== null && other.getAttribute('role') !== 'radio') return
      event.preventDefault()
      send()
    } else if (!typing && !sent && /^[1-4]$/.test(key) && answers[Number(key) - 1] !== undefined) {
      event.preventDefault()
      patch({ pick: answers[Number(key) - 1]!.value })
    }
  })

  useEffect(() => {
    if (!open) return
    const listen = (event: KeyboardEvent): void => onKey(event)
    // key-listener: the card's own 1 to 4 and Enter, live only while it is open; ai parts use no shell or hotkeys.
    window.addEventListener('keydown', listen)
    return () => window.removeEventListener('keydown', listen)
  }, [open])

  useEffect(() => {
    if (!clicked.current || open) return
    clicked.current = false
    // The pressed button is gone, so focus sits on the body; a control elsewhere keeps it.
    const at = document.activeElement
    if (at === null || at === document.body || root.current?.contains(at)) result.current?.focus()
  }, [open])

  return (
    <div
      ref={root}
      {...(open && {
        role: 'group',
        'aria-labelledby': `${id}-q`,
        'aria-describedby': `${id}-who`,
      })}
      data-slot="ai-question"
      data-state={open ? 'open' : 'answered'}
      className={cn(
        'flex w-full min-w-0 flex-col',
        // The rows of answers reach the card's edge at `px-2`; everything else adds its own `px-2`.
        open &&
          'gap-2 rounded-card bg-card-face px-2 py-4 text-foreground shadow-raised forced-colors:border forced-colors:border-current',
        className,
      )}
    >
      {open && (
        <>
          <div className="flex min-h-6 items-center gap-2 px-2 text-xs text-muted-foreground">
            <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-brand-fill" />
            <span id={`${id}-who`} className="min-w-0 break-words">
              {who}
            </span>
            {step !== undefined && step.total > 1 && (
              <span className="ml-auto flex shrink-0 items-center gap-1">
                <Button
                  variant="ghost"
                  size="sm"
                  shape="icon"
                  aria-label={t('ai.questionPrevious')}
                  disabled={sent || step.current <= 1}
                  onClick={() => step.onStep(step.current - 1)}
                >
                  <span className="flex rotate-180">
                    <ChevronGlyph />
                  </span>
                </Button>
                <span className="tabular-nums">
                  {t('ai.questionStep', step.current, step.total)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  shape="icon"
                  aria-label={t('ai.questionNext')}
                  disabled={sent || step.current >= step.total}
                  onClick={() => step.onStep(step.current + 1)}
                >
                  <ChevronGlyph />
                </Button>
              </span>
            )}
          </div>
          <p id={`${id}-q`} className="m-0 px-2 font-semibold break-words">
            {question}
          </p>
          {why !== undefined && (
            <div className="flex flex-col px-2">
              <p
                ref={reason}
                id={`${id}-why`}
                className={cn(
                  'm-0 text-sm break-words text-muted-foreground',
                  !more && 'line-clamp-2 text-ellipsis',
                )}
              >
                {why}
              </p>
              {(more || overflows) && (
                <Button
                  variant="link"
                  size="sm"
                  className="self-start justify-start pointer-coarse:min-w-11"
                  aria-expanded={more}
                  aria-controls={`${id}-why`}
                  onClick={() => patch({ more: !more })}
                >
                  {more ? tLists('lists.collapseBody') : tCommon('common.more')}
                </Button>
              )}
            </div>
          )}
          <RadioGroup
            aria-labelledby={`${id}-q`}
            {...(why !== undefined && { 'aria-describedby': `${id}-why` })}
            value={pick ?? null}
            onValueChange={(value) => patch({ pick: value, failed: false })}
            disabled={sent}
            className="gap-0.5 pointer-coarse:gap-1"
          >
            {answers.map((answer, at) => (
              <label key={answer.value} className={ROW}>
                <Radio
                  value={answer.value}
                  aria-labelledby={`${id}-a${at}`}
                  aria-describedby={answer.value === proposed ? `${id}-p` : undefined}
                />
                <span id={`${id}-a${at}`} className="min-w-0 flex-1 text-sm break-words">
                  {answer.label}
                </span>
                {answer.value === proposed && (
                  <span id={`${id}-p`} className="shrink-0 text-xs text-muted-foreground">
                    {t('ai.questionProposed')}
                  </span>
                )}
                {keycap(at + 1)}
              </label>
            ))}
            {ownWords && (
              /* No pointer here: a click beside the field does nothing (the cursor law). */
              <div className={cn(ROW, 'cursor-auto')}>
                <Radio value={OWN} aria-label={ownLabel} />
                <Input
                  size="sm"
                  className="flex-1"
                  aria-label={ownLabel}
                  placeholder={ownLabel}
                  value={text}
                  disabled={sent}
                  onValueChange={(value) => {
                    patch({ pick: OWN, text: value, failed: false })
                    onDraftChange?.(value)
                  }}
                  // A click or typing chooses it; a Tab passing through leaves the choice alone.
                  onClick={() => patch({ pick: OWN })}
                />
              </div>
            )}
          </RadioGroup>
          {failed && (
            <p role="alert" className="m-0 px-2 text-sm text-bad">
              {t('ai.questionFailed')}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-end gap-2 px-2 pointer-coarse:gap-5">
            {unanswered !== undefined && (
              <span className="mr-auto min-w-0 text-xs break-words text-muted-foreground">
                {unanswered}
              </span>
            )}
            {onLater !== undefined && (
              <Button variant="ghost" disabled={sent} onClick={onLater}>
                {t('ai.questionLater')}
              </Button>
            )}
            <Button variant="primary" disabled={sent || chosen === undefined} onClick={send}>
              {t('ai.questionAnswer')}
            </Button>
          </div>
        </>
      )}
      {/* Always mounted, so a screen reader hears the line arrive; empty it takes no room. */}
      <output
        ref={result}
        tabIndex={-1}
        className={cn(
          open
            ? 'absolute'
            : 'flex animate-enter-item items-start gap-2 self-start rounded-ctrl text-sm focus-ring',
        )}
      >
        {!open && (
          <>
            <span className="flex h-[1lh] shrink-0 items-center text-muted-foreground">
              <CheckGlyph />
            </span>
            <span className="min-w-0 break-words">
              {question} <span className="text-muted-foreground">{answered}</span>
            </span>
          </>
        )}
      </output>
    </div>
  )
}
