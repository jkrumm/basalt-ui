#!/usr/bin/env bun
/**
 * Whether master stands red on the Astro matrix: `red` when the newest push run that measured every part failed one, else `green`.
 * A push measures one part per family unless it changes the package source, so without this a later push would write its green
 * `full-suite` status over a part it never measured. While it is red, a push to master measures every part (scripts/ci-plan.ts),
 * and a run that measured less writes no green (.github/workflows/ci.yml, "Mark the newest master head"): a run planned before
 * the red one had ended is such a run.
 *
 * Exits 1 when the runs or their jobs cannot be read, or a full window of runs holds no every-part verdict (a red one may lie
 * behind it); both callers take that as red, and the next run of every part settles it.
 *
 * `bun scripts/ci-astro-red.ts` reads GITHUB_REPOSITORY, GITHUB_REF_NAME and gh's token.
 */
import { jobsOf } from './ci-proven.ts'
import type { RunJob } from './ci-proven.ts'
import { listRuns } from './release-proof.ts'

/** The jobs that split every part between them (scripts/ci-plan.ts, `planJobs`). */
export const WHOLE_ASTRO = 'whole astro-matrix'

/** How far back master's push runs are read. */
const RECENT = 30

export type AstroState = 'red' | 'green' | 'unknown'

/**
 * The verdict of the newest run, of `runs` newest first, whose every-part jobs settled one: a failed job is red at once, green
 * takes all of them. A run with none, or with jobs cancelled or still going and none failed, says nothing. Where no run says
 * anything, fewer runs than `window` are all master has, so none is red; a full window leaves it unknown.
 */
export function astroState(
  runs: readonly { id: number }[] | null,
  jobs: (runId: number) => RunJob[] | null,
  window: number = RECENT,
): AstroState {
  if (runs === null) return 'unknown'
  for (const { id } of runs) {
    const found = jobs(id)
    if (found === null) return 'unknown'
    const whole = found.filter((job) => job.name.startsWith(WHOLE_ASTRO))
    if (whole.some((job) => job.conclusion === 'failure' || job.conclusion === 'timed_out'))
      return 'red'
    if (whole.length > 0 && whole.every((job) => job.conclusion === 'success')) return 'green'
  }
  return runs.length < window ? 'green' : 'unknown'
}

/** `astroState` of the push runs of `ref`. */
export function readAstroState(repo: string, ref: string): AstroState {
  const runs = listRuns(['--branch', ref, '--event', 'push'], { repo, limit: RECENT })
  return astroState(runs?.toSorted((a, b) => b.id - a.id) ?? null, (id) => jobsOf(repo, id))
}

if (import.meta.main) {
  const state = readAstroState(
    process.env['GITHUB_REPOSITORY'] ?? '',
    process.env['GITHUB_REF_NAME'] ?? '',
  )
  if (state === 'unknown') {
    console.error(
      "ci-astro-red: master's push runs cannot be read, or the recent ones hold no run of every part",
    )
    process.exit(1)
  }
  console.log(state)
}
