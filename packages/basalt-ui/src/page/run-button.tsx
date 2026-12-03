import type { ReactElement } from 'react'
import { Button } from '../ui/button'
import type { ButtonProps } from '../ui/button'
import { useRuns } from './run-queue'
import type { RunQueue, RunTask } from './run-queue'

export type RunButtonProps<D = unknown> = ButtonProps & {
  queue: RunQueue<D>
  task: RunTask<D>
  /** Stays pressable while its runs are open: a remote key pressed three times in a row. */
  repeatable?: boolean
}

/**
 * A button that starts a task on a queue and is busy until that task's latest run has ended. Its
 * `data-action` is the latest run's phase, `idle` before the first. Where the outcome shows is
 * `RunList`'s job.
 *
 * @useWhen a press sends a command that takes seconds
 * @neverWhen the press is local and instant (use `Button`), or it submits a form (use the form's submit)
 * @instead Button
 *
 * @example
 * <RunButton queue={commands} task={tvOn} variant="primary">TV on</RunButton>
 *
 * @example
 * <RunButton queue={commands} task={volumeUp} repeatable>Volume up</RunButton>
 */
export function RunButton<D = unknown>({
  queue,
  task,
  repeatable = false,
  onClick,
  loading,
  ...props
}: RunButtonProps<D>): ReactElement {
  const latest = useRuns(queue).find((run) => run.task === task.id)
  const busy = latest?.phase === 'running' || latest?.phase === 'waiting'
  const press: NonNullable<ButtonProps['onClick']> = (event) => {
    onClick?.(event)
    if (!event.defaultPrevented) queue.start(task)
  }
  return (
    <Button
      type="button"
      {...(props as ButtonProps)}
      loading={loading === true || (busy && !repeatable)}
      data-action={latest?.phase ?? 'idle'}
      onClick={press}
    />
  )
}
