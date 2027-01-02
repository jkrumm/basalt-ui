#!/usr/bin/env bun
/**
 * What one CI run runs (.github/workflows/ci.yml, job `plan`).
 *
 *   bun scripts/ci-plan.ts plan [--mode selected|full] [--base <ref>]
 *   bun scripts/ci-plan.ts weights <run-id>...
 *
 * `full` is the batch run (project.yaml `batch`), the nightly and a dispatch: every file, every cell and every part.
 * `selected` is a pull request head, and it costs at most 10 runner minutes over all its jobs (scripts/ci-budget.ts):
 * the selectors (scripts/unit-select.ts, layout-select.ts, matrix-select.ts) and the import graph name what the change
 * reaches, the tests nearest to it are taken until the budget is spent, and the batch runs the rest. The jobs `gate`
 * and `site` run only when their inputs are reached. The Astro matrix itself runs in a full run alone: a pull request
 * reads the size budgets of the parts and the site it reaches (job `bytes`, scripts/byte-budgets.ts). A change of release notes, docs or proof pictures alone runs job
 * `checks` and nothing else.
 *
 * The layout suite is planned by measured seconds (scripts/ci-weights.json: the median over full runs of each file's
 * elapsed time in the job logs, written by `weights`), packed longest first onto the least loaded shard. A layout job
 * runs LAYOUT_LANES shards side by side (scripts/ci-lanes.ts), because a layout test mostly waits for the browser.
 *
 * `plan` writes the plan as job outputs (`$GITHUB_OUTPUT`) and a summary that names every selected file and route
 * (`$GITHUB_STEP_SUMMARY`).
 */
import { spawnSync } from 'node:child_process'
import { appendFileSync, existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CORE } from '../packages/basalt-ui/tests/quality/matrix/core'
import { BUILD_GATE_MIB } from './build-gate'
import { siteTouched } from './byte-budgets'
import { BUDGET_SECONDS, fit, gateRank, proseOnly, rankTest, siteRank, stem } from './ci-budget'
import type { Candidate, Fit, Rank } from './ci-budget'
import { createImportGraph } from './import-graph'
import { SMOKE, carries, words } from './layout-select'
import { qualityCells, qualityModel } from './matrix-select'
import { graphReached, listUnitTests, manifestFields, selectUnit } from './unit-select'

const MODES = ['selected', 'full'] as const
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
  /** which static jobs run; job `checks` runs on every run. `bytes`: the size budgets of a selected run */
  static: { gate: boolean; site: boolean; bytes: boolean }
  /** `files` null: the whole suite; empty: no unit job */
  unit: { files: string[] | null; buildGate: boolean }
  layout: {
    /** the suite's file count */
    suite: number
    /** every file the shards run, `suite` of them when the run is whole */
    selected: number
    whole: boolean
    /** every shard of the run, LAYOUT_LANES of them (the last job's maybe fewer) to a job, in order */
    shards: LayoutShard[]
  }
  /** browser jobs, each one Vitest `--shard n/of` of the tier, or one job of `files` */
  browser: { jobs: number; files: string[]; seconds: number }
  quality: {
    mode: MatrixMode
    routes: string[]
    core: boolean
    /** the cells a `pages` selection names; null when the matrix runs whole (the shards then report its size) */
    cells: number | null
    shards: MatrixShard[]
  }
  /** the whole Astro matrix, in ASTRO_SHARDS jobs */
  astro: boolean
  /** a selected run's planned runner seconds, and what it left to the batch run */
  budget: { seconds: number; left: string[] } | null
}

/** Layout jobs of a whole suite. */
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
const BROWSER_DIR = 'packages/basalt-ui/tests/browser'

/** Browser jobs of a whole run. */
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

/** The seconds of each browser file, from the Vitest reporter's line in a `browser` job's log. */
export function parseBrowserJobLog(log: string): Record<string, number> {
  const seconds: Record<string, number> = {}
  for (const [, file, ms] of log.matchAll(
    /([\w.-]+\.browser\.test\.tsx?) \(\d+ tests?(?: \| [^)]*)?\) (\d+)\s*ms/g,
  ))
    seconds[`${BROWSER_DIR}/${file}`] = Number(ms) / 1000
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

export type PlanInput = {
  /** every layout test file of the suite */
  layoutSuite: readonly string[]
  weights: CiWeights
} & ({ mode: 'full' } | { mode: 'selected'; fit: Fit; cells: number })

export interface CiWeights {
  layout: Weights
  unit: Weights
  browser: Weights
}

/** The quality-matrix jobs: the whole matrix is sharded, a selection is one job. */
function qualityJobs(quality: Omit<Plan['quality'], 'shards' | 'cells'>): MatrixShard[] {
  if (quality.mode === 'skip') return []
  if (quality.mode === 'pages')
    return [{ n: 1, of: 1, run: 'sampled', routes: quality.routes.join(','), core: quality.core }]
  return Array.from({ length: MATRIX_SHARDS }, (_, i) => ({
    n: i + 1,
    of: MATRIX_SHARDS,
    run: 'whole',
    routes: '',
    core: false,
  }))
}

const total = (weights: Weights): number =>
  Math.round(Object.values(weights).reduce((sum, seconds) => sum + seconds, 0))

function wholePlan({ layoutSuite, weights }: PlanInput): Plan {
  const count = Math.min(layoutSuite.length, LAYOUT_JOBS * LAYOUT_LANES)
  const seconds = total(weights.browser)
  const quality = { mode: 'all' as const, routes: [], core: false }
  return {
    mode: 'full',
    static: { gate: true, site: true, bytes: false },
    unit: { files: null, buildGate: true },
    layout: {
      suite: layoutSuite.length,
      selected: layoutSuite.length,
      whole: true,
      shards: count === 0 ? [] : packLayout(layoutSuite, weights.layout, count),
    },
    browser: { jobs: browserJobs(seconds), files: [], seconds },
    quality: { ...quality, cells: null, shards: qualityJobs(quality) },
    astro: true,
    budget: null,
  }
}

/** The id of the quality matrix's core cells among the candidates. */
export const CORE_ID = '@core'

export function buildPlan(input: PlanInput): Plan {
  if (input.mode === 'full') return wholePlan(input)
  const { fit: taken, layoutSuite, weights } = input
  const ids = (kind: Candidate['kind']): string[] =>
    taken.picked
      .filter((c) => c.kind === kind)
      .map((c) => c.id)
      .toSorted()
  const layout = ids('layout')
  const browser = ids('browser')
  const unit = ids('unit')
  const routes = ids('quality').filter((id) => id !== CORE_ID)
  const core = ids('quality').includes(CORE_ID)
  const quality = {
    mode: (ids('quality').length === 0 ? 'skip' : 'pages') as MatrixMode,
    routes,
    core,
  }
  // never a shard without a file: `bun test` with no path would run the whole repo
  const count = Math.min(layout.length, LAYOUT_LANES)
  return {
    mode: 'selected',
    static: {
      gate: ids('gate').length > 0,
      site: ids('site').length > 0,
      bytes: ids('bytes').length > 0,
    },
    unit: { files: unit, buildGate: unit.some((file) => file in BUILD_GATE_MIB) },
    layout: {
      suite: layoutSuite.length,
      selected: layout.length,
      whole: layout.length === layoutSuite.length,
      shards: count === 0 ? [] : packLayout(layout, weights.layout, count),
    },
    browser: {
      jobs: browser.length > 0 ? 1 : 0,
      files: browser,
      seconds: Math.round(browser.reduce((sum, f) => sum + weightOf(f, weights.browser), 0)),
    },
    quality: {
      ...quality,
      cells: quality.mode === 'pages' ? input.cells : null,
      shards: qualityJobs(quality),
    },
    astro: false,
    budget: { seconds: taken.seconds, left: taken.left.map((c) => `${c.kind} ${c.id}`) },
  }
}

const list = (items: readonly string[]): string => items.map((item) => `  - \`${item}\``).join('\n')

/** The summary a run shows: what runs, every file, route and part named. */
export function summarize(plan: Plan): string {
  const { layout, browser, quality, unit, budget } = plan
  const section = (title: string, items: readonly string[]): string[] =>
    items.length === 0 || items.length > 60 ? [title] : [title, list(items)]
  const lines = [
    plan.mode === 'full'
      ? '## CI: the whole suite and both whole matrices (the batch, the nightly or a dispatch)'
      : `## CI: the tests nearest to this change (${Math.round((budget?.seconds ?? 0) / 60)} planned runner minutes of ${BUDGET_SECONDS / 60})`,
    '',
    `- **static jobs**: checks${plan.static.gate ? ', gate' : ''}${plan.static.site ? ', site' : ''}${plan.static.bytes ? ', bytes (size budgets)' : ''}`,
    ...section(
      unit.files === null
        ? '- **unit**: the whole suite'
        : `- **unit**: ${unit.files.length} files`,
      unit.files ?? [],
    ),
    ...section(
      `- **layout**: ${layout.selected} of ${layout.suite} files`,
      layout.whole ? [] : layout.shards.flatMap((s) => s.files),
    ),
    ...section(
      browser.files.length > 0
        ? `- **browser tier**: ${browser.files.length} files`
        : browser.jobs === 0
          ? '- **browser tier**: none'
          : `- **browser tier**: whole, in ${browser.jobs} jobs`,
      browser.files,
    ),
    ...section(
      quality.mode === 'skip'
        ? '- **quality matrix**: none'
        : quality.mode === 'all'
          ? `- **quality matrix**: every cell, ${quality.shards.length} jobs`
          : `- **quality matrix**: ${quality.cells} cells: ${quality.core ? 'the core and ' : ''}${quality.routes.length} routes`,
      quality.routes,
    ),
    plan.astro ? '- **Astro matrix**: every part and the site pages' : '- **Astro matrix**: none',
  ]
  if (budget && budget.left.length > 0)
    lines.push(
      '',
      `<details><summary>${budget.left.length} left to the batch run</summary>`,
      '',
      list(budget.left),
      '</details>',
    )
  return lines.join('\n') + '\n'
}

/** One entry of the workflow's job matrix: `kind` picks the steps, `name` is what the run shows. */
export interface CiJob {
  name: string
  kind:
    | 'checks'
    | 'unit'
    | 'site'
    | 'bytes'
    | 'gate'
    | 'layout'
    | 'browser'
    | 'quality-matrix'
    | 'astro-matrix'
  /** the checkout's fetch-depth: '0', the whole history, or '1' */
  history: '0' | '1'
  n?: number
  of?: number
  /** the words a unit or browser job's run takes, empty for all of it */
  files?: string
  /** a unit job runs the build gate's files too */
  buildGate?: boolean
  /** a layout job's shards, the JSON scripts/ci-lanes.ts reads from `LANES` */
  lanes?: string
  /** a quality-matrix shard's QUALITY_MATRIX, BASALT_MATRIX_ROUTES and BASALT_MATRIX_CORE */
  run?: MatrixRun
  routes?: string
  core?: boolean
}

/** The Astro jobs that split every part, whose union the `ci` job checks; 0 in a selection, which runs none. */
const astroShards = (plan: Plan): number => (plan.astro ? ASTRO_SHARDS : 0)

/** The static jobs. */
const STATIC: Record<'checks' | 'unit' | 'site' | 'bytes' | 'gate', CiJob> = {
  // commitlint reads the pushed range
  checks: { name: 'checks', kind: 'checks', history: '0' },
  // the whole suite reads no git history
  unit: { name: 'unit', kind: 'unit', history: '1' },
  // doctor's budget ratchet compares .basalt/budget.json with origin/master
  site: { name: 'site', kind: 'site', history: '0' },
  gate: { name: 'gate', kind: 'gate', history: '0' },
  // byte-budgets.ts reads the merge base
  bytes: { name: 'bytes', kind: 'bytes', history: '0' },
}

/**
 * Every job of a run after `plan`, the static ones first. They are one matrix in the workflow so that `fail-fast` can stop a red pull
 * request's other jobs; a suite with nothing selected has no entry.
 */
export function planJobs(plan: Plan): CiJob[] {
  const jobs: CiJob[] = [STATIC.checks]
  const { files, buildGate } = plan.unit
  if (files === null) jobs.push({ ...STATIC.unit, buildGate })
  else if (files.length > 0)
    jobs.push({ ...STATIC.unit, files: ['--picked', ...files].join(' '), buildGate })
  if (plan.static.site) jobs.push(STATIC.site)
  if (plan.static.gate) jobs.push(STATIC.gate)
  if (plan.static.bytes) jobs.push(STATIC.bytes)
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
      // paths as the package's Vitest run reads them
      files: plan.browser.files.map((file) => file.replace('packages/basalt-ui/', '')).join(' '),
    })
  // A whole matrix has job names of its own: the factory heals a red check by its name, so a pull request's green selection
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

// ── the candidates of a selected run ──────────────────────────────────────────────

/** Seconds of one quality-matrix cell. */
const CELL_SECONDS = 2
/** Jobs `gate` (the pack test is most of it), `site` and `bytes` (both builds and both reads) past their setup. */
const GATE_SECONDS = 135
const SITE_SECONDS = 140
const BYTES_SECONDS = 205

export interface Change {
  root: string
  changed: readonly string[]
  /** a package.json's changed top-level fields (scripts/unit-select.ts) */
  fields: (file: string) => string[] | null
  layout: { files: readonly string[]; reasons: readonly string[] }
  quality: MatrixAnswer
  astro: MatrixAnswer
  weights: CiWeights
}

/** A layout file picked only for running on every change: a smoke set or a sweep (scripts/layout-select.ts). */
const BLANKET = /<- (smoke:|.* is a page it sweeps$)/

const repeatedBases = (files: readonly string[]): Set<string> => {
  const seen = new Set<string>()
  const repeated = new Set<string>()
  for (const file of files) {
    const base = file.slice(file.lastIndexOf('/') + 1)
    if (seen.has(base)) repeated.add(base)
    seen.add(base)
  }
  return repeated
}

/** Every test, route and job the change could run, with how near it is (scripts/ci-budget.ts). */
export function candidatesOf(change: Change): Candidate[] {
  const { root, weights } = change
  if (proseOnly(change.changed)) return []
  const changed = new Set(change.changed)
  const graph = createImportGraph(root)
  const out: Candidate[] = []
  const add = (candidate: Candidate): void => {
    out.push(candidate)
  }

  const unitTests = listUnitTests(root)
  const unit = selectUnit({
    changed: [...changed],
    tests: unitTests,
    read: (test) => readFileSync(join(root, test), 'utf8'),
    fields: change.fields,
    repeated: repeatedBases([...unitTests, ...changed]),
  })
  const imported = new Set(graphReached(root, unitTests, change.changed))
  const always = unit.mode === 'all' ? unitTests : unit.always
  for (const test of new Set([...always, ...imported])) {
    const rank = rankTest(test, { changed, graph, reached: imported.has(test) })
    // the build gate's files run one process each; the others share four, and each still costs its imports
    const seconds =
      test in BUILD_GATE_MIB
        ? weightOf(test, weights.unit) / 3
        : Math.max(weights.unit[test] ?? 0, 0.5) / 2
    add({ kind: 'unit', id: test, seconds, rank })
  }

  for (const file of change.layout.files) {
    const reason = change.layout.reasons.find((line) => line.trim().startsWith(file)) ?? ''
    const near = rankTest(file, { changed, graph, reached: !BLANKET.test(reason) })
    const rank = near === 3 ? 2 : near
    add({ kind: 'layout', id: file, seconds: weightOf(file, weights.layout) / LAYOUT_LANES, rank })
  }

  // the directory, not the measured weights: a file no run has timed yet is picked too
  const tier = readdirSync(join(root, BROWSER_DIR))
    .filter((name) => /\.browser\.test\.tsx?$/.test(name))
    .map((name) => `${BROWSER_DIR}/${name}`)
  const importing = new Set(graphReached(root, tier, change.changed))
  const names = change.changed.map((file) => stem(file)).filter((name) => name !== 'index')
  for (const test of tier) {
    const named = names.some((name) => carries(stem(test), words(name)))
    const rank = rankTest(test, { changed, graph, reached: importing.has(test) || named })
    if (rank < 4 || SMOKE.includes(stem(test)))
      add({ kind: 'browser', id: test, seconds: weightOf(test, weights.browser), rank })
  }

  /** 0: an app changed a file of the page's name; 1: another changed file has its name; 3: it renders a changed file. */
  const pageRank = (name: string, files: ReadonlySet<string> | undefined): Rank => {
    if (change.changed.some((file) => file.startsWith('apps/') && stem(file) === name)) return 0
    if (change.changed.some((file) => stem(file) === name)) return 1
    return change.changed.some((file) => files?.has(file)) ? 3 : 4
  }

  const { quality, astro } = change
  if (quality.mode !== 'skip') {
    const model = qualityModel(root)
    for (const page of quality.mode === 'all' ? [] : quality.pages) {
      const seconds = qualityCells(false, new Set([page]), model.cost) * CELL_SECONDS
      const name = page.split('/').findLast((s) => s !== '' && !s.startsWith('$')) ?? 'index'
      const rank = pageRank(name, model.pages.get(page))
      add({ kind: 'quality', id: page, seconds, rank })
    }
    if (quality.mode === 'all' || quality.core)
      add({ kind: 'quality', id: CORE_ID, seconds: CORE.length * CELL_SECONDS, rank: 4 })
  }
  // what scripts/byte-budgets.ts would read for this change
  if (astro.mode !== 'skip' || siteTouched(change.changed))
    add({ kind: 'bytes', id: 'bytes', seconds: BYTES_SECONDS, rank: 0 })

  const gate = gateRank(change.changed)
  if (gate !== null) add({ kind: 'gate', id: 'gate', seconds: GATE_SECONDS, rank: gate })
  const site = siteRank(change.changed)
  if (site !== null) add({ kind: 'site', id: 'site', seconds: SITE_SECONDS, rank: site })
  return out
}

/** The quality-matrix cells a selected run's picks name. */
export function cellsOf(root: string, picked: readonly Candidate[]): number {
  const ids = picked.filter((c) => c.kind === 'quality').map((c) => c.id)
  if (ids.length === 0) return 0
  const pages = new Set(ids.filter((id) => id !== CORE_ID))
  return qualityCells(ids.includes(CORE_ID), pages, qualityModel(root).cost)
}

function git(args: string[]): string {
  const out = spawnSync('git', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  if (out.status !== 0) throw new Error(`git ${args.join(' ')} failed: ${out.stderr}`)
  return out.stdout
}

/** A file as the merge base has it; null when it had none. */
function fileAt(commit: string, path: string): string | null {
  if (git(['ls-tree', '--name-only', commit, '--', path]).trim() === '') return null
  return git(['show', `${commit}:${path}`])
}

/** The plan of a pull request head against its merge base with `base`. */
function selectedPlan(base: string, layoutSuite: string[], weights: CiWeights): Plan {
  const mergeBase = git(['merge-base', base, 'HEAD']).trim()
  const changed = git(['diff', '--name-only', '--no-renames', mergeBase])
    .split('\n')
    .filter(Boolean)
  const layout = bun(['scripts/layout-select.ts', '--base', base])
  const taken = fit(
    candidatesOf({
      root: '.',
      changed,
      fields: (path) =>
        manifestFields(
          fileAt(mergeBase, path),
          existsSync(path) ? readFileSync(path, 'utf8') : null,
        ),
      layout: {
        files: layout.stdout.split('\n').filter(Boolean),
        reasons: layout.stderr.split('\n').filter(Boolean),
      },
      quality: matrixAnswer(base, false),
      astro: matrixAnswer(base, true),
      weights,
    }),
  )
  return buildPlan({
    mode: 'selected',
    fit: taken,
    cells: cellsOf('.', taken.picked),
    layoutSuite,
    weights,
  })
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
    const browser = weigh('browser (', parseBrowserJobLog, existsSync)
    writeFileSync(WEIGHTS_FILE, JSON.stringify({ layout, unit, browser }, null, 2) + '\n')
    console.log(
      `ci-plan: ${Object.keys(layout).length} layout and ${Object.keys(unit).length} unit files weighed, ${Object.keys(browser).length} browser files, over ${rest.length} runs, written to ${WEIGHTS_FILE}`,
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
    const layoutSuite = listLayoutTests(LAYOUT)
    const weights = JSON.parse(readFileSync(WEIGHTS_FILE, 'utf8')) as CiWeights
    const plan =
      mode === 'full'
        ? buildPlan({ mode, layoutSuite, weights })
        : selectedPlan(flag('--base') ?? 'origin/master', layoutSuite, weights)
    const summary = summarize(plan)
    console.log(summary)
    if (process.env['GITHUB_STEP_SUMMARY'])
      appendFileSync(process.env['GITHUB_STEP_SUMMARY'], summary)
    readOutputsTo(process.env['GITHUB_OUTPUT'], outputs(plan))
  } else {
    console.error(
      'usage: bun scripts/ci-plan.ts plan [--mode selected|full] [--base <ref>] | weights <run-id>...',
    )
    process.exit(2)
  }
}
