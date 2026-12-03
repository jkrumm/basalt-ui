/**
 * The store behind `RunButton` and `RunList`: what the reader started and what became of it. A task
 * is called at once; `lanes` mirrors a server that runs one command per lane at a time, so a later
 * run on a held lane reads `waiting` until every run in front of it has finished.
 */
import { useSyncExternalStore } from 'react'
import { toErrorMessage } from '../common/errors'

export type RunPhase = 'waiting' | 'running' | 'done' | 'failed'

/** One line of what a task did: shown under the run, and the failing one beside its error. */
export type RunStep = { label: string; ok: boolean; detail?: string | undefined }

/** What a task resolves with. `error` marks the run failed; a throw does the same. */
export type RunResult<D = unknown> = {
  /** The failing step's text, as the reader should read it. */
  error?: string | undefined
  steps?: readonly RunStep[] | undefined
  /** A short word beside a finished run (`Dry run`). */
  note?: string | undefined
  /** The app's own read-back, kept on the run. */
  data?: D | undefined
}

/** A command the app can start. */
export type RunTask<D = unknown> = {
  /** Identity: every button of the same `id` shows the same latest run. */
  id: string
  /** The words the run list shows. */
  label: string
  /** The server queues the command holds; none means it waits for nothing. */
  lanes?: readonly string[] | undefined
  run: () => Promise<RunResult<D> | void>
}

export type Run<D = unknown> = {
  readonly id: number
  readonly task: string
  readonly label: string
  readonly lanes: readonly string[]
  readonly phase: RunPhase
  /** Epoch ms it began to run; `null` while waiting. */
  readonly startedAt: number | null
  readonly finishedAt: number | null
  readonly error: string | null
  readonly steps: readonly RunStep[]
  readonly note: string | null
  readonly data: D | null
}

export type RunQueue<D = unknown> = {
  /** Calls the task now and returns the run's id. */
  start(task: RunTask<D>): number
  /** Removes a finished run. */
  dismiss(id: number): void
  /** Newest first; stable until something changes. */
  runs(): readonly Run<D>[]
  subscribe(listener: () => void): () => void
}

/** Done runs kept. Open and failed runs are never dropped: a failure leaves only by `dismiss`. */
export const RUNS_KEPT = 30

const finished = (run: Run<unknown>): boolean => run.phase === 'done' || run.phase === 'failed'

/** Waiting runs that are now the oldest unfinished run on each of their lanes start to run. */
function promote<D>(list: readonly Run<D>[]): readonly Run<D>[] {
  const holder = new Map<string, number>()
  for (const run of list.toReversed()) {
    if (finished(run)) continue
    for (const lane of run.lanes) if (!holder.has(lane)) holder.set(lane, run.id)
  }
  const now = Date.now()
  return list.map((run) =>
    run.phase === 'waiting' && run.lanes.every((lane) => holder.get(lane) === run.id)
      ? { ...run, phase: 'running', startedAt: now }
      : run,
  )
}

function trim<D>(list: readonly Run<D>[]): readonly Run<D>[] {
  let kept = 0
  return list.filter((run) => run.phase !== 'done' || ++kept <= RUNS_KEPT)
}

/**
 * Makes one queue of runs, usually one per app, at module level. Give it to `RunButton` and
 * `RunList`; read it in a control of your own with `useRuns`.
 *
 * @useWhen a command takes seconds and the reader must see it running, waiting behind another, done or failed
 * @neverWhen the call is instant or its result shows in the data itself (use a mutation and `notify`)
 * @instead notify, optimistic
 *
 * @example
 * export const commands = createRunQueue()
 * commands.start({ id: 'tv-on', label: 'TV on', lanes: ['living-room'], run: () => post('/tv/on') })
 */
export function createRunQueue<D = unknown>(): RunQueue<D> {
  let list: readonly Run<D>[] = []
  let sequence = 0
  const listeners = new Set<() => void>()

  const commit = (next: readonly Run<D>[]): void => {
    list = trim(promote(next))
    for (const listener of listeners) listener()
  }

  const finish = (id: number, result: RunResult<D>): void => {
    const finishedAt = Date.now()
    commit(
      list.map((run) =>
        run.id === id
          ? {
              ...run,
              phase: result.error === undefined ? 'done' : 'failed',
              finishedAt,
              error: result.error ?? null,
              steps: result.steps ?? [],
              note: result.note ?? null,
              data: result.data ?? null,
            }
          : run,
      ),
    )
  }

  const execute = async (id: number, task: RunTask<D>): Promise<void> => {
    let result: RunResult<D>
    try {
      result = (await task.run()) ?? {}
    } catch (error) {
      result = { error: toErrorMessage(error) }
    }
    // Outside the try: a subscriber that throws must not turn a done run into a failed one.
    finish(id, result)
  }

  return {
    start(task) {
      sequence += 1
      const run: Run<D> = {
        id: sequence,
        task: task.id,
        label: task.label,
        lanes: task.lanes ?? [],
        phase: 'waiting',
        startedAt: null,
        finishedAt: null,
        error: null,
        steps: [],
        note: null,
        data: null,
      }
      commit([run, ...list])
      void execute(run.id, task)
      return run.id
    },
    dismiss(id) {
      const next = list.filter((run) => run.id !== id || !finished(run))
      if (next.length !== list.length) commit(next)
    },
    runs: () => list,
    subscribe(listener) {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
  }
}

/**
 * The queue's runs, newest first, re-read on every change. For a control that is not a button: a
 * slider that holds the picked value until its command has answered.
 *
 * @useWhen a part of your own follows a queue's runs
 * @neverWhen a button or a list is enough (use `RunButton`, `RunList`)
 * @instead RunButton, RunList
 *
 * @example
 * const pending = useRuns(commands).find((run) => run.task === 'volume')
 */
export function useRuns<D>(queue: RunQueue<D>): readonly Run<D>[] {
  return useSyncExternalStore(queue.subscribe, queue.runs, queue.runs)
}
