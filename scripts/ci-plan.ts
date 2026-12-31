#!/usr/bin/env bun
/**
 * What one CI run runs (.github/workflows/ci.yml, job `plan`).
 *
 *   bun scripts/ci-plan.ts plan [--mode selected|master|stamp|browser|full] [--base <ref>] [--before <sha>]
 *   bun scripts/ci-plan.ts weights <run-id>...
 *
 * `selected` is a pull request head: the unit suite runs whole, as on every run, and the layout, quality-matrix and Astro-matrix jobs run
 * what the head's changes reach against its merge base (scripts/layout-select.ts, scripts/matrix-select.ts). `master` is a push to master: the whole unit and layout suites, the core cells of
 * the quality matrix and the Astro smoke parts, or every part when the pushed range (`--before`) changes a non-test file under packages/basalt-ui/src or bun.lock
 * or while master stands red on a part (scripts/ci-astro-red.ts). `full` is the nightly run and a dispatch: every file, every cell and every part.
 * Two modes run a part of that, on what scripts/ci-proven.ts found proven: `stamp` (the push of a release commit) no browser suite, and
 * `browser` (a dispatch on a commit whose static jobs and unit suite are proven) what `full` runs without those.
 * The number of jobs follows the run: a suite with nothing selected starts no job, a selection of the quality matrix is one job,
 * and only a whole matrix is sharded (of the Astro one, every part). The static jobs (checks, gate, site) run on every run but a `browser` one, whatever the plan selected.
 *
 * The layout suite is planned by measured seconds (scripts/ci-weights.json: the median over full runs of each file's elapsed time in the
 * layout job logs, written by `weights`), packed longest first onto the least loaded shard, so the shards of a full run end
 * together. A file the weights do not know weighs the median. A layout job runs LAYOUT_LANES shards side by side
 * (scripts/ci-lanes.ts), because a layout test mostly waits for the browser.
 *
 * The browser tier (Vitest Browser Mode, one file at a time) is planned apart from the layout files: its own `browser` jobs, one
 * Vitest `--shard n/of` each, as many as its measured seconds earn (`browser` in the weights file, the median over full runs of the
 * sum of the "Browser tier" steps). It runs whole whenever any layout file is selected, and not at all otherwise.
 *
 * `plan` writes the plan as job outputs (`$GITHUB_OUTPUT`) and a summary that names every selected file, route and part and why
 * (`$GITHUB_STEP_SUMMARY`).
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CORE } from '../packages/basalt-ui/tests/quality/matrix/core'
import { readAstroState } from './ci-astro-red'
import type { AstroState } from './ci-astro-red'
import { SMOKE_PARTS } from './matrix-select'

const MODES = ['selected', 'master', 'stamp', 'browser', 'full'] as const
export type Mode = (typeof MODES)[number]

export interface LayoutShard {
  n: number
  /** the files this shard runs, repo-relative, `./`-prefixed by the workflow */
  files: string[]
  /** the planned seconds of its files */
  seconds: number
}

/** QUALITY_MATRIX of a job: `sampled` runs the core and the routes named, `whole` every cell. */
export type MatrixRun = 'sampled' | 'whole'

export interface MatrixShard {
  n: number
  of: number
  run: MatrixRun
  /** BASALT_MATRIX_ROUTES: the routes whose cells this job runs, empty for none beyond the core (or, whole, for all) */
  routes: string
  /** BASALT_MATRIX_CORE: the core cells run beside the routes */
  core: boolean
}

export type MatrixMode = 'skip' | 'all' | 'pages'

export interface Plan {
  mode: Mode
  /** whether the static jobs and the unit suite run */
  static: boolean
  layout: {
    /** the suite's file count */
    suite: number
    /** every file the shards run, `suite` of them when the run is whole */
    selected: number
    whole: boolean
    /** every shard of the run, LAYOUT_LANES of them (the last job's maybe fewer) to a job, in order */
    shards: LayoutShard[]
    reasons: string[]
  }
  browser: {
    /** browser jobs, each one Vitest `--shard n/of` of the tier; 0 when no layout file is selected */
    jobs: number
    /** the planned seconds of the whole tier */
    seconds: number
  }
  quality: {
    mode: MatrixMode
    routes: string[]
    core: boolean
    /** the cells a `pages` selection names; null when the matrix runs whole (the shards then report its size) */
    cells: number | null
    shards: MatrixShard[]
    reasons: string[]
  }
  astro: { mode: MatrixMode; parts: string[]; site: boolean; reasons: string[] }
}

/** Layout jobs of a whole suite, and the cap on a selected one. */
export const LAYOUT_JOBS = 4
/** Shards a layout job runs side by side: three on the four cores of a hosted runner slowed no file, four gained 8 percent more. */
export const LAYOUT_LANES = 3
/** Quality-matrix shards of a whole run, one a job; each runs BASALT_MATRIX_CONCURRENCY cells at once (ci.yml). */
export const MATRIX_SHARDS = 4
/** Astro-matrix jobs of a run of every part (apps/playground-astro/scripts/measure.ts --shard), one a job. */
export const ASTRO_SHARDS = 3
/**
 * Seconds of tests (as the weights sum them, one file after another) a layout job carries before another pays for itself: a job
 * spends about a minute on setup, the builds and the browser install, which a second job would pay again.
 */
export const LAYOUT_TARGET_SECONDS = 600
/** Browser jobs of a whole run, and the cap on a selected one. */
export const BROWSER_JOBS = 4
/** Seconds of the browser tier one job carries before another pays for itself (a job spends about a minute on setup, builds and the browser). */
export const BROWSER_TARGET_SECONDS = 300

export type Weights = Readonly<Record<string, number>>

const median = (values: readonly number[]): number => {
  const sorted = values.toSorted((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  return sorted.length % 2
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2
}

/** The seconds each layout file took, from the `layout-seconds` lines scripts/ci-lanes.ts ends a layout job's log with. */
export function parseLayoutJobLog(log: string): Record<string, number> {
  const seconds: Record<string, number> = {}
  for (const [, file, value] of log.matchAll(
    /\blayout-seconds (\S+\.layout\.test\.ts) (\d+(?:\.\d+)?)\r?$/gm,
  ))
    seconds[file as string] = Number(value)
  return seconds
}

/**
 * The seconds each unit file took, from a unit job's log: a file that ran in a process of its own took what the process
 * did (its imports are most of it), any other the sum of its tests' timings under its header.
 */
export function parseUnitJobLog(log: string): Record<string, number> {
  const seconds: Record<string, number> = {}
  let alone = 0
  let file: string | null = null
  for (const raw of log.split('\n')) {
    const line = raw.replace(/^\d{4}-\d\d-\d\dT[\d:.]+Z /, '').trimEnd()
    const process = /^unit-test: process \d+\/\d+ \((\d+) files\), exit \d+, ([\d.]+)s/.exec(line)
    if (process) {
      alone = process[1] === '1' ? Number(process[2]) : 0
      file = null
      continue
    }
    const header = /^(?:##\[group\]|::group::)?(\S+\.(?:test|spec)\.[cm]?[jt]sx?):$/.exec(line)
    if (header) {
      file = header[1] as string
      seconds[file] = alone
      continue
    }
    const timed = /^\((?:pass|fail)\) .* \[([\d.]+)(ms|s)\]$/.exec(line)
    if (timed && file !== null && alone === 0)
      seconds[file] = (seconds[file] ?? 0) + Number(timed[1]) / (timed[2] === 'ms' ? 1000 : 1)
  }
  return seconds
}

/** The median of each file's seconds over the runs, to a tenth of a second, at least a tenth (a weight of zero would pack a file for free). */
export function medianWeights(runs: readonly Record<string, number>[]): Record<string, number> {
  const bySeconds = new Map<string, number[]>()
  for (const run of runs)
    for (const [file, seconds] of Object.entries(run))
      bySeconds.set(file, [...(bySeconds.get(file) ?? []), seconds])
  const out: Record<string, number> = {}
  for (const file of [...bySeconds.keys()].toSorted())
    out[file] = Math.max(0.1, Math.round(median(bySeconds.get(file) as number[]) * 10) / 10)
  return out
}

/** The weight of a file: measured, else the median of the measured ones. */
export function weightOf(file: string, weights: Weights): number {
  const known = weights[file]
  if (known !== undefined) return known
  const all = Object.values(weights)
  return all.length > 0 ? median(all) : 1
}

/** `files` packed onto `count` shards, the heaviest first onto the least loaded one (longest processing time first). */
export function packLayout(
  files: readonly string[],
  weights: Weights,
  count: number,
): LayoutShard[] {
  const shards: LayoutShard[] = Array.from({ length: count }, (_, i) => ({
    n: i + 1,
    files: [],
    seconds: 0,
  }))
  const heavyFirst = files
    .map((file) => ({ file, seconds: weightOf(file, weights) }))
    .toSorted((a, b) => b.seconds - a.seconds || a.file.localeCompare(b.file))
  for (const { file, seconds } of heavyFirst) {
    const lightest = shards.reduce((least, shard) =>
      shard.seconds < least.seconds ? shard : least,
    )
    lightest.files.push(file)
    lightest.seconds += seconds
  }
  for (const shard of shards) {
    shard.files.sort()
    shard.seconds = Math.round(shard.seconds * 10) / 10
  }
  return shards
}

/** How many layout jobs a selection earns: one per LAYOUT_TARGET_SECONDS of tests, at most LAYOUT_JOBS; nothing for no files. */
export function layoutJobs(files: readonly string[], weights: Weights): number {
  if (files.length === 0) return 0
  const total = files.reduce((sum, file) => sum + weightOf(file, weights), 0)
  return Math.min(LAYOUT_JOBS, Math.max(1, Math.ceil(total / LAYOUT_TARGET_SECONDS)))
}

/** The shards of each layout job: LAYOUT_LANES to a job, in shard order. */
export function layoutGroups(shards: readonly LayoutShard[]): LayoutShard[][] {
  return Array.from({ length: Math.ceil(shards.length / LAYOUT_LANES) }, (_, i) =>
    shards.slice(i * LAYOUT_LANES, (i + 1) * LAYOUT_LANES),
  )
}

/** How many browser jobs the tier earns: one per BROWSER_TARGET_SECONDS of its measured seconds, at most BROWSER_JOBS. */
export function browserJobs(seconds: number): number {
  return Math.min(BROWSER_JOBS, Math.max(1, Math.ceil(seconds / BROWSER_TARGET_SECONDS)))
}

export interface MatrixAnswer {
  mode: MatrixMode
  pages: string[]
  core: boolean
  cost: number
  site?: boolean
  reasons: string[]
}

export interface PlanInput {
  mode: Mode
  /** every layout test file of the suite */
  layoutSuite: readonly string[]
  /** the files layout-select named (selected mode); the whole suite when it had no merge base */
  layoutSelected: readonly string[]
  layoutReasons: readonly string[]
  weights: Weights
  /** the browser tier's measured seconds, one file after another (`browser` in scripts/ci-weights.json) */
  browserSeconds: number
  quality: MatrixAnswer
  astro: MatrixAnswer
  /** master mode: the Astro selection of the pushed range (`--before`); every part when it changes a non-test file under packages/basalt-ui/src or bun.lock */
  pushed?: MatrixAnswer
  /** master mode: whether master stands red on the Astro matrix (scripts/ci-astro-red.ts); anything but `green` measures every part */
  standing?: AstroState
}

const WHOLE: MatrixAnswer = { mode: 'all', pages: [], core: false, cost: 0, reasons: [] }
const NONE: MatrixAnswer = { ...WHOLE, mode: 'skip' }

/** What a push to master runs of each matrix: the core cells, and one Astro part per family (every part when the push changes a non-test file under packages/basalt-ui/src or bun.lock: `masterAstro`). */
const MASTER_QUALITY: MatrixAnswer = {
  mode: 'pages',
  pages: [],
  core: true,
  cost: CORE.length,
  reasons: [],
}
const MASTER_ASTRO: MatrixAnswer = {
  mode: 'pages',
  pages: [...SMOKE_PARTS],
  core: true,
  cost: SMOKE_PARTS.length,
  reasons: [],
}

/**
 * A push to master: every part while master stands red on one or that is unknown, else the Astro selection of the pushed
 * range when it is every part, else one part per family.
 */
export function masterAstro(
  pushed: MatrixAnswer | undefined,
  standing: AstroState = 'green',
): MatrixAnswer {
  if (standing !== 'green') {
    const why =
      standing === 'red'
        ? 'the last run of every part on master is red: every part until one is green'
        : "master's recent push runs do not tell whether it is red on a part: every part"
    return { ...WHOLE, reasons: [why] }
  }
  return pushed?.mode === 'all' ? pushed : MASTER_ASTRO
}

/** The quality-matrix jobs: the whole matrix is sharded, a selection is one job. */
function qualityJobs(quality: MatrixAnswer): MatrixShard[] {
  if (quality.mode === 'skip') return []
  if (quality.mode === 'pages')
    return [{ n: 1, of: 1, run: 'sampled', routes: quality.pages.join(','), core: quality.core }]
  return Array.from({ length: MATRIX_SHARDS }, (_, i) => ({
    n: i + 1,
    of: MATRIX_SHARDS,
    run: 'whole',
    routes: '',
    core: false,
  }))
}

export function buildPlan(input: PlanInput): Plan {
  const full = input.mode !== 'selected'
  const everything = input.mode === 'full' || input.mode === 'browser'
  const stamp = input.mode === 'stamp'
  const layoutFiles = stamp ? [] : full ? input.layoutSuite : input.layoutSelected
  const whole = layoutFiles.length === input.layoutSuite.length
  // never a shard without a file: `bun test` with no path would run the whole repo
  const layoutCount = Math.min(
    layoutFiles.length,
    (full || whole ? LAYOUT_JOBS : layoutJobs(layoutFiles, input.weights)) * LAYOUT_LANES,
  )
  // the tier runs whole beside any selected layout file (scripts/layout-select.ts), never alone
  const browser =
    layoutCount === 0 ? 0 : full || whole ? BROWSER_JOBS : browserJobs(input.browserSeconds)
  const quality = everything
    ? WHOLE
    : stamp
      ? NONE
      : input.mode === 'master'
        ? MASTER_QUALITY
        : input.quality
  const astro = everything
    ? WHOLE
    : stamp
      ? NONE
      : input.mode === 'master'
        ? masterAstro(input.pushed, input.standing)
        : input.astro
  return {
    mode: input.mode,
    static: input.mode !== 'browser',
    layout: {
      suite: input.layoutSuite.length,
      selected: layoutFiles.length,
      whole,
      shards: layoutCount === 0 ? [] : packLayout(layoutFiles, input.weights, layoutCount),
      reasons: full ? [] : [...input.layoutReasons],
    },
    browser: { jobs: browser, seconds: input.browserSeconds },
    quality: {
      mode: quality.mode,
      routes: quality.mode === 'pages' ? quality.pages : [],
      core: quality.mode === 'pages' && quality.core,
      cells: quality.mode === 'pages' ? quality.cost : null,
      shards: qualityJobs(quality),
      reasons: [...quality.reasons],
    },
    astro: {
      mode: astro.mode,
      parts: astro.mode === 'pages' ? astro.pages : [],
      site: astro.mode === 'all' || astro.site === true,
      reasons: [...astro.reasons],
    },
  }
}

const list = (items: readonly string[]): string => items.map((item) => `  - \`${item}\``).join('\n')

/** The summary a run shows: what runs and why, every file, route and part named. */
export function summarize(plan: Plan): string {
  const lines: string[] = [
    {
      full: '## CI: the whole suite and both whole matrices (the nightly run, or a dispatch)',
      master: "## CI: master, the whole unit and layout suites and the matrices' core",
      stamp: '## CI: a release commit, the static jobs and the unit suite',
      browser:
        '## CI: the browser suites and both whole matrices (the rest is proven on this tree)',
      selected: "## CI: what this pull request's changes reach",
    }[plan.mode],
    '',
    ...(plan.static
      ? ['- **static jobs** (checks, gate, site): whole', '- **unit**: the whole suite']
      : ['- **static jobs** and **unit**: none, proven by an earlier run']),
  ]
  const { layout, browser, quality, astro } = plan
  lines.push(
    layout.shards.length === 0
      ? `- **layout**: none of the ${layout.suite} files is reached`
      : `- **layout**: ${layout.selected} of ${layout.suite} files in ${layoutGroups(layout.shards).length} job${layoutGroups(layout.shards).length === 1 ? '' : 's'}, ${layout.shards.length} shard${layout.shards.length === 1 ? '' : 's'} (${layout.shards.map((s) => `${Math.round(s.seconds)} s`).join(', ')} planned)`,
  )
  if (layout.shards.length > 0 && !layout.whole && layout.selected <= 40)
    lines.push(list(layout.shards.flatMap((s) => s.files)))
  lines.push(
    browser.jobs === 0
      ? '- **browser tier**: no layout file is selected, so it does not run'
      : `- **browser tier**: the whole tier in ${browser.jobs} job${browser.jobs === 1 ? '' : 's'} (${Math.round(browser.seconds)} s measured, ${Math.round(browser.seconds / browser.jobs)} s a job)`,
  )
  lines.push(
    quality.mode === 'skip'
      ? '- **quality matrix**: no page is reached'
      : quality.mode === 'all'
        ? `- **quality matrix**: every cell, ${quality.shards.length} jobs`
        : `- **quality matrix**: ${quality.cells} cells in one job: ${quality.core ? `the core and ` : ''}${quality.routes.length} routes`,
  )
  if (quality.routes.length > 0) lines.push(list(quality.routes))
  lines.push(
    astro.mode === 'skip'
      ? '- **Astro matrix**: no part is reached'
      : astro.mode === 'all'
        ? '- **Astro matrix**: every part and the site pages'
        : `- **Astro matrix**: ${astro.parts.length} parts${astro.site ? ' and the site pages' : ''}`,
  )
  if (astro.parts.length > 0) lines.push(list(astro.parts))
  const reasons = [
    ...layout.reasons,
    ...quality.reasons.map((r) => `quality: ${r}`),
    ...astro.reasons.map((r) => `astro: ${r}`),
  ]
  if (plan.mode === 'selected' && reasons.length > 0)
    lines.push(
      '',
      '<details><summary>why</summary>',
      '',
      ...reasons.map((r) => `- ${r}`),
      '',
      '</details>',
    )
  return lines.join('\n') + '\n'
}

/** One entry of the workflow's job matrix: `kind` picks the steps, `name` is what the run shows. */
export interface CiJob {
  name: string
  kind: 'checks' | 'unit' | 'site' | 'gate' | 'layout' | 'quality-matrix' | 'astro-matrix'
  /** the checkout's fetch-depth: '0', the whole history, or '1' */
  history: '0' | '1'
  n?: number
  of?: number
  /** a layout job's shards, the JSON scripts/ci-lanes.ts reads from `LANES` */
  lanes?: string
  /** a quality-matrix shard's QUALITY_MATRIX, BASALT_MATRIX_ROUTES and BASALT_MATRIX_CORE */
  run?: MatrixRun
  routes?: string
  core?: boolean
}

/** The Astro jobs that split every part, whose union the `ci` job checks; 0 for a selection, which is one job. */
const astroShards = (plan: Plan): number => (plan.astro.mode === 'all' ? ASTRO_SHARDS : 0)

/** Whole on every run that has them; scripts/ci-proven.ts names them as `STATIC_JOBS`. */
const STATIC: CiJob[] = [
  // commitlint reads the pushed range
  { name: 'checks', kind: 'checks', history: '0' },
  // the whole suite reads no git history
  { name: 'unit', kind: 'unit', history: '1' },
  // doctor's budget ratchet compares .basalt/budget.json with origin/master
  { name: 'site', kind: 'site', history: '0' },
  { name: 'gate', kind: 'gate', history: '0' },
]

/**
 * Every job of a run after `plan`, the static ones first. They are one matrix in the workflow so that `fail-fast` can stop a red pull
 * request's other jobs; a suite with nothing selected has no entry.
 */
export function planJobs(plan: Plan): CiJob[] {
  const jobs: CiJob[] = plan.static ? [...STATIC] : []
  const groups = layoutGroups(plan.layout.shards)
  for (const [i, shards] of groups.entries())
    jobs.push({
      name: `layout (${i + 1}/${groups.length})`,
      kind: 'layout',
      history: '1',
      n: i + 1,
      of: groups.length,
      lanes: JSON.stringify(
        shards.map(({ n, files }) => ({ n, files: files.map((f) => `./${f}`) })),
      ),
    })
  // the browser tier: Vitest's own `--shard n/of` runs each file in exactly one job
  for (let n = 1; n <= plan.browser.jobs; n++)
    jobs.push({
      name: `browser (${n}/${plan.browser.jobs})`,
      kind: 'browser',
      history: '1',
      n,
      of: plan.browser.jobs,
    })
  // A whole matrix has job names of its own: the factory heals a red check by its name, so a push's green core
  // must not heal what the night found red.
  for (const { n, of, run, routes, core } of plan.quality.shards)
    jobs.push({
      name: `${run === 'whole' ? 'whole ' : ''}quality-matrix (${n}/${of})`,
      kind: 'quality-matrix',
      history: '1',
      n,
      of,
      run,
      routes,
      core,
    })
  if (plan.astro.mode === 'pages')
    jobs.push({ name: 'astro-matrix', kind: 'astro-matrix', history: '1' })
  for (let n = 1; n <= astroShards(plan); n++)
    jobs.push({
      name: `whole astro-matrix (${n}/${ASTRO_SHARDS})`,
      kind: 'astro-matrix',
      history: '1',
      n,
      of: ASTRO_SHARDS,
    })
  return jobs
}

/** The job outputs of a plan: the job list the workflow's matrix reads with fromJSON, and what its steps and `ci` job read. */
export function outputs(plan: Plan): Record<string, string> {
  return {
    jobs: JSON.stringify(planJobs(plan)),
    layout_jobs: String(layoutGroups(plan.layout.shards).length),
    layout_planned: plan.layout.shards.map((s) => s.files.length).join(','),
    layout_whole: String(plan.layout.whole),
    browser_jobs: String(plan.browser.jobs),
    quality_jobs: String(plan.quality.shards.length),
    quality_cells: plan.quality.cells === null ? '' : String(plan.quality.cells),
    astro_parts: plan.astro.mode === 'all' ? 'all' : plan.astro.parts.join(',') || 'none',
    astro_site: plan.astro.site ? '1' : '0',
    astro_shards: String(astroShards(plan)),
  }
}

// ── the command line ───────────────────────────────────────────────────────

export const LAYOUT = 'packages/basalt-ui/tests/layout'
const WEIGHTS_FILE = 'scripts/ci-weights.json'

export function listLayoutTests(dir: string): string[] {
  const out: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name)
    if (entry.isDirectory()) {
      if (entry.name !== 'node_modules') out.push(...listLayoutTests(path))
    } else if (entry.name.endsWith('.layout.test.ts')) out.push(path)
  }
  return out.toSorted()
}

function bun(args: string[]): { stdout: string; stderr: string } {
  const out = spawnSync('bun', args, { encoding: 'utf8' })
  if (out.status !== 0)
    throw new Error(`bun ${args.join(' ')} failed (${out.status}): ${out.stderr}`)
  return { stdout: out.stdout, stderr: out.stderr }
}

function matrixAnswer(base: string, astro: boolean): MatrixAnswer {
  const { stdout } = bun([
    'scripts/matrix-select.ts',
    ...(astro ? ['--astro'] : []),
    '--json',
    '--base',
    base,
  ])
  return JSON.parse(stdout) as MatrixAnswer
}

/** The Astro selection of the pushed range (the commit the push started from); none for a new branch's zero sha. */
function pushedAstro(before: string | undefined): MatrixAnswer | undefined {
  if (!before || /^0+$/.test(before)) return undefined
  return matrixAnswer(before, true)
}

function gh(args: string[]): string {
  const out = spawnSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (out.status !== 0)
    throw new Error(`gh ${args.join(' ')} failed (${out.status}): ${out.stderr}`)
  return out.stdout
}

/** The seconds of every file of one full run, from the logs of the jobs whose name starts with `jobs`. */
function runSeconds(
  runId: string,
  jobs: string,
  parse: (log: string) => Record<string, number>,
): Record<string, number> {
  const ids = gh([
    'api',
    `repos/{owner}/{repo}/actions/runs/${runId}/jobs?per_page=100`,
    '--jq',
    `.jobs[] | select(.name | startswith("${jobs}")) | .id`,
  ])
  const merged: Record<string, number> = {}
  // the raw log: `gh run view --log` prefixes each line with the job and step, which the unit lines are not read through
  for (const id of ids.split('\n').filter(Boolean))
    Object.assign(
      merged,
      parse(
        Bun.stripANSI(
          gh(['api', '--allow-escape-sequences', `repos/{owner}/{repo}/actions/jobs/${id}/logs`]),
        ),
      ),
    )
  return merged
}

/** The seconds of the whole browser tier in one full run: its "Browser tier" steps summed over the jobs that ran a share (the layout jobs before the tier had its own, `browser` jobs after). */
function runBrowserSeconds(runId: string): number {
  const seconds = gh([
    'api',
    `repos/{owner}/{repo}/actions/runs/${runId}/jobs?per_page=100`,
    '--jq',
    '[.jobs[] | .steps[] | select(.name | startswith("Browser tier")) | (.completed_at | fromdate) - (.started_at | fromdate)] | add // 0',
  ])
  return Number(seconds)
}

function readOutputsTo(target: string | undefined, values: Record<string, string>): void {
  if (!target) return
  for (const [key, value] of Object.entries(values)) appendFileSync(target, `${key}=${value}\n`)
}

if (import.meta.main) {
  const [command, ...rest] = process.argv.slice(2)
  if (command === 'weights') {
    if (rest.length === 0) {
      console.error(
        'usage: bun scripts/ci-plan.ts weights <run-id>...   (full CI runs; read with gh)',
      )
      process.exit(2)
    }
    const weigh = (
      jobs: string,
      parse: (log: string) => Record<string, number>,
      keep: (file: string) => boolean,
    ): Record<string, number> =>
      Object.fromEntries(
        Object.entries(medianWeights(rest.map((run) => runSeconds(run, jobs, parse)))).filter(
          ([file]) => keep(file),
        ),
      )
    const known = new Set(listLayoutTests(LAYOUT))
    const layout = weigh('layout (', parseLayoutJobLog, (file) => known.has(file))
    const unit = weigh('unit', parseUnitJobLog, existsSync)
    const browser = Math.round(median(rest.map(runBrowserSeconds)))
    writeFileSync(WEIGHTS_FILE, JSON.stringify({ layout, unit, browser }, null, 2) + '\n')
    console.log(
      `ci-plan: ${Object.keys(layout).length} layout and ${Object.keys(unit).length} unit files weighed, the browser tier at ${browser} s, over ${rest.length} runs, written to ${WEIGHTS_FILE}`,
    )
  } else if (command === 'plan') {
    const flag = (name: string): string | undefined => {
      const at = rest.indexOf(name)
      return at > -1 ? rest[at + 1] : undefined
    }
    const asked = flag('--mode') ?? 'selected'
    const mode = MODES.find((known) => known === asked)
    if (!mode) {
      console.error(`ci-plan: --mode is one of ${MODES.join(', ')}`)
      process.exit(2)
    }
    const base = flag('--base') ?? 'origin/master'
    const layoutSuite = listLayoutTests(LAYOUT)
    const { layout: weights, browser: browserSeconds } = JSON.parse(
      readFileSync(WEIGHTS_FILE, 'utf8'),
    ) as { layout: Record<string, number>; browser: number }
    let layoutSelected: string[] = []
    let layoutReasons: string[] = []
    let quality = WHOLE
    let astro = WHOLE
    if (mode === 'selected') {
      const layout = bun(['scripts/layout-select.ts', '--base', base])
      layoutSelected = layout.stdout.split('\n').filter(Boolean)
      layoutReasons = layout.stderr.split('\n').filter(Boolean)
      quality = matrixAnswer(base, false)
      astro = matrixAnswer(base, true)
    }
    const pushed = mode === 'master' ? pushedAstro(flag('--before')) : undefined
    const standing =
      mode === 'master'
        ? readAstroState(
            process.env['GITHUB_REPOSITORY'] ?? '',
            process.env['GITHUB_REF_NAME'] ?? '',
          )
        : undefined
    const plan = buildPlan({
      standing,
      mode,
      layoutSuite,
      layoutSelected,
      layoutReasons,
      weights,
      browserSeconds,
      quality,
      astro,
      pushed,
    })
    const summary = summarize(plan)
    console.log(summary)
    if (process.env['GITHUB_STEP_SUMMARY'])
      appendFileSync(process.env['GITHUB_STEP_SUMMARY'], summary)
    readOutputsTo(process.env['GITHUB_OUTPUT'], outputs(plan))
  } else {
    console.error(
      'usage: bun scripts/ci-plan.ts plan [--mode selected|master|stamp|browser|full] [--base <ref>] | weights <run-id>...',
    )
    process.exit(2)
  }
}
