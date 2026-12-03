import type { Format } from '../format'
import type { BasaltMessages } from './index'

/**
 * The strings `RunList` prints, keys under the `runs.` prefix: the list's name, the waiting and
 * running words, the line under a run (waiting, elapsed, finished), the failure title and the result
 * steps. Done and the dismiss button are `common.*`.
 */
export type RunsMessages = Record<
  | 'runs.list'
  | 'runs.waiting'
  | 'runs.running'
  | 'runs.waitingHint'
  | 'runs.stepOk'
  | 'runs.stepFailed',
  string
> &
  Record<'runs.elapsed' | 'runs.finished', (f: Format, ms: number) => string> &
  Record<'runs.failed', (f: Format, label: string) => string> &
  Record<'runs.steps', (f: Format, count: number) => string>

/** Under a minute a run's time keeps a decimal, so a quick command does not read "0s". */
function took(f: Format, ms: number): string {
  return ms < 60_000
    ? f.number(ms / 1000, { style: 'unit', unit: 'second', maximumFractionDigits: 1 })
    : f.duration(ms, 'compact')
}

export const runs = {
  'runs.list': 'Runs',
  'runs.waiting': 'Waiting',
  'runs.running': 'Running',
  'runs.waitingHint': 'Waiting for the command before it.',
  'runs.stepOk': 'ok',
  'runs.stepFailed': 'failed',
  'runs.elapsed': (f, ms) => `Running for ${f.duration(ms, 'compact')}.`,
  'runs.finished': (f, ms) => `Finished in ${took(f, ms)}.`,
  'runs.failed': (_f, label) => `${label}: failed`,
  'runs.steps': (f, count) => `Steps (${f.number(count)})`,
} satisfies Partial<BasaltMessages>
