import { useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import { cn } from '../core/cn'
import { common } from '../core/messages/common'
import { runs as runMessages } from '../core/messages/runs'
import { useMessages } from '../core/messages/use-messages'
import { Alert } from '../ui/alert'
import { Badge } from '../ui/badge'
import { Button } from '../ui/button'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../ui/collapsible'
import { Status } from '../ui/status'
import { useRuns } from './run-queue'
import type { Run, RunQueue } from './run-queue'

/** How long a finished run stays on the list, ms. A failed one stays until dismissed. */
export const DONE_VISIBLE_MS = 8000

export type RunListProps<D = unknown> = {
  queue: RunQueue<D>
  /** Only runs that hold one of these lanes; every run when left out. */
  lanes?: readonly string[] | undefined
  /** The list's accessible name. Default `Runs`. */
  label?: string | undefined
  /** Layout only (`mt-4`). */
  className?: string
}

/** Running first, then waiting in the order pressed, then finished with the latest first. */
const RANK: Record<Run['phase'], number> = { running: 0, waiting: 1, failed: 2, done: 2 }

function order<D>(a: Run<D>, b: Run<D>): number {
  const rank = RANK[a.phase] - RANK[b.phase]
  if (rank !== 0) return rank
  return a.phase === 'waiting' ? a.id - b.id : b.id - a.id
}

/**
 * The runs of a queue as the reader needs them: what runs and for how long, what waits behind it,
 * what just finished with its steps, and a failed run with the failing step's text until dismissed.
 * A polite live list: a change of state is announced, the ticking elapsed time is not, and a
 * failure is an `alert`, announced at once. Each row carries `data-run` with its phase.
 *
 * @useWhen commands started with `RunButton` or a queue need their outcome on the page
 * @neverWhen the history is data from a server (use `EventList`), or one passing note is enough (use `notify`)
 * @instead EventList, notify
 *
 * @example
 * <RunList queue={commands} lanes={['living-room']} />
 */
export function RunList<D = unknown>({
  queue,
  lanes,
  label,
  className,
}: RunListProps<D>): ReactElement {
  const t = useMessages(runMessages)
  const list = useRuns(queue)
  const [now, setNow] = useState(() => Date.now())
  const shown = list
    .filter((run) => lanes === undefined || run.lanes.some((lane) => lanes.includes(lane)))
    .filter(
      (run) =>
        run.phase !== 'done' || run.finishedAt === null || now - run.finishedAt < DONE_VISIBLE_MS,
    )
    .toSorted(order)
  // Only a running time and a done run's leaving change on their own. An idle list keeps its last
  // `now`: a run that aged out by it stays gone, and a newer one starts the clock again.
  const ticking = shown.some((run) => run.phase === 'running' || run.phase === 'done')
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [ticking])
  return (
    <ul
      data-slot="run-list"
      aria-live="polite"
      aria-label={label ?? t('runs.list')}
      className={cn('m-0 flex list-none flex-col gap-2 p-0', className)}
    >
      {shown.map((run) => (
        <li key={run.id}>
          <RunRow run={run} now={now} onDismiss={() => queue.dismiss(run.id)} />
        </li>
      ))}
    </ul>
  )
}

type RunRowProps = { run: Run<unknown>; now: number; onDismiss: () => void }

function RunRow({ run, now, onDismiss }: RunRowProps): ReactElement {
  const t = useMessages(runMessages, common)
  if (run.phase === 'failed') {
    return (
      <Alert tone="bad" title={t('runs.failed', run.label)} data-run="failed">
        <p className="m-0">{run.error}</p>
        <div className="-ms-2 flex flex-wrap items-start gap-2">
          <RunSteps run={run} />
          <Button size="sm" variant="ghost" onClick={onDismiss}>
            {t('common.dismiss')}
          </Button>
        </div>
      </Alert>
    )
  }
  // `now` can be older than a run that started after the last tick.
  const spent = run.startedAt === null ? 0 : Math.max(0, (run.finishedAt ?? now) - run.startedAt)
  return (
    <div className="flex flex-col gap-0.5 text-sm" data-run={run.phase}>
      <div className="flex flex-wrap items-center gap-2">
        {run.phase === 'waiting' && <Status tone="neutral">{t('runs.waiting')}</Status>}
        {run.phase === 'running' && <Status tone="accent">{t('runs.running')}</Status>}
        {run.phase === 'done' && <Status tone="good">{t('common.done')}</Status>}
        <span className="min-w-0 font-medium wrap-anywhere">{run.label}</span>
        {run.note !== null && <Badge tone="info">{run.note}</Badge>}
      </div>
      {run.phase === 'waiting' && (
        <p className="m-0 text-muted-foreground">{t('runs.waitingHint')}</p>
      )}
      {run.phase === 'running' && (
        <p className="m-0 text-muted-foreground tabular-nums" aria-live="off">
          {t('runs.elapsed', spent)}
        </p>
      )}
      {run.phase === 'done' && run.startedAt !== null && (
        <p className="m-0 text-muted-foreground tabular-nums">{t('runs.finished', spent)}</p>
      )}
      {run.phase === 'done' && (
        <div className="-ms-2">
          <RunSteps run={run} />
        </div>
      )}
    </div>
  )
}

function RunSteps({ run }: { run: Run<unknown> }): ReactElement | null {
  const t = useMessages(runMessages)
  if (run.steps.length === 0) return null
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button size="sm" variant="ghost" />}>
        {t('runs.steps', run.steps.length)}
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ol className="m-0 list-none p-0 text-sm">
          {run.steps.map((step, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- the steps of a finished run never reorder
            <li key={index} className="wrap-anywhere">
              {step.ok ? t('runs.stepOk') : t('runs.stepFailed')}: {step.label}
              {step.detail === undefined ? '' : ` (${step.detail})`}
            </li>
          ))}
        </ol>
      </CollapsibleContent>
    </Collapsible>
  )
}
