import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { Glyph } from './glyphs'
import type { Slot } from './types'

/** One step of an agent plan: what it does and how far it got. */
export type SitePlanStep = {
  label: string
  state: 'done' | 'running' | 'queued' | 'failed'
  /** The state's word, "Done": read aloud, not drawn. */
  stateLabel: string
  /** A muted line under the label: what the step found, why it failed. */
  note?: string
}

export type SitePlanCardProps = {
  /** What the plan is for, as the card's heading. */
  title: Slot
  /** A chip beside the title: how the whole plan stands. */
  status?: { label: string; tone: 'good' | 'warn' | 'bad' | 'neutral' }
  /** The steps, in the order they run. */
  steps: readonly SitePlanStep[]
  /** On the part's own box: a width, a grid area. */
  className?: string
}

const CHIP = {
  good: { box: 'bg-good-tint text-good', dot: 'bg-good' },
  warn: { box: 'bg-warn-tint text-warn', dot: 'bg-warn' },
  bad: { box: 'bg-bad-tint text-bad', dot: 'bg-bad' },
  neutral: { box: 'bg-selected text-muted-foreground', dot: 'bg-muted-foreground' },
} as const

/** Each state has its own shape, so the marks still differ without color. */
function mark(state: SitePlanStep['state']): ReactElement {
  if (state === 'done')
    return (
      <span className="flex size-4 items-center justify-center rounded-full bg-good text-card-face">
        <Glyph name="check" className="size-3" />
      </span>
    )
  if (state === 'running')
    return (
      <svg
        viewBox="0 0 16 16"
        className="size-4 text-brand"
        fill="currentColor"
        aria-hidden="true"
        focusable="false"
      >
        <circle cx="8" cy="8" r="7" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <path d="M8 4a4 4 0 0 1 0 8Z" />
      </svg>
    )
  if (state === 'failed') return <span className="size-4 rounded-full bg-bad" />
  return <span className="size-4 rounded-full border border-muted-foreground" />
}

/**
 * The plan of one agent run as a card: a title with an optional status chip, then the steps in
 * order, joined by a line, each with a mark for done, running, queued or failed and an optional
 * note. It is HTML and CSS and never moves.
 *
 * @useWhen a landing page or a guide shows what an agent set out to do and how far it got
 * @neverWhen the plan is an app's editable list (use `Card` and `DividedList`)
 * @instead DividedList
 *
 * @example
 * <SitePlanCard
 *   title="Fix the failing check"
 *   status={{ label: 'Running', tone: 'neutral' }}
 *   steps={[
 *     { label: 'Read the log', state: 'done', stateLabel: 'Done', note: 'exit 1 in lint' },
 *     { label: 'Edit the page', state: 'running', stateLabel: 'Running' },
 *     { label: 'Run the check', state: 'queued', stateLabel: 'Queued' },
 *   ]}
 * />
 */
export function SitePlanCard({ title, status, steps, className }: SitePlanCardProps): ReactElement {
  return (
    <article
      data-slot="site-plan-card"
      data-surface="card"
      className={cn(
        'flex min-w-0 flex-col gap-4 rounded-card bg-card-face p-4 shadow-card',
        className,
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h3 className="min-w-0 font-head text-base font-semibold break-words text-foreground">
          {title}
        </h3>
        {status !== undefined && (
          <span
            data-tone={status.tone}
            className={cn(
              'inline-flex h-5 items-center gap-1.5 rounded-chip px-1.5 text-xs font-medium whitespace-nowrap',
              CHIP[status.tone].box,
            )}
          >
            <span
              className={cn('size-1.5 rounded-full', CHIP[status.tone].dot)}
              aria-hidden="true"
            />
            {status.label}
          </span>
        )}
      </div>
      <ol className="flex flex-col text-sm leading-relaxed">
        {steps.map((step, at) => (
          <li key={at} data-state={step.state} className="relative flex gap-3">
            <span aria-hidden="true" className="flex flex-col items-center">
              <span data-slot="site-plan-mark" className="flex h-[1lh] items-center">
                {mark(step.state)}
              </span>
              {at < steps.length - 1 && (
                <span data-slot="site-plan-line" className="w-px flex-1 bg-border" />
              )}
            </span>
            <div
              className={cn('flex min-w-0 flex-col break-words', at < steps.length - 1 && 'pb-3')}
            >
              <span className="text-foreground">{step.label}</span>
              <span className="sr-only">{step.stateLabel}</span>
              {step.note !== undefined && (
                <span className="text-xs text-muted-foreground">{step.note}</span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </article>
  )
}
