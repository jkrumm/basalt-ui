/**
 * `bun test` preload: a memory ceiling on the test process, listed first in every bunfig that tests run under.
 *
 * A test whose code never yields (a React tree that renders again on every render, a loop that waits for something
 * only a timer would change) is past every guard bun has: `--timeout` is a timer on the thread that is stuck, so it
 * never fires, and the process allocates until something outside ends it. Measured 2026-11-30: a form handed a
 * fresh `defaultValues` object on every render grew a one-test `bun test` run by about 150 MiB a second with no output;
 * on 2026-11-23 a lead's run of that file reached 60 GiB on the 32 GiB mini in its ten minutes
 * (docs/validation.md § Memory ceiling). So the check runs on a thread of its own (memory-watch.ts).
 */
import { Worker } from 'node:worker_threads'

import { ceilingMib } from './memory-limit'

const ceiling = ceilingMib(process.env)

if (ceiling !== null) {
  const watch = new Worker(new URL('./memory-watch.ts', import.meta.url), {
    workerData: { ceilingMib: ceiling },
  })
  // the watch never keeps a finished run alive
  watch.unref()
}
