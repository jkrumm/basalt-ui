/**
 * Which tests a pull request's CI run takes when not all of them fit (scripts/ci-plan.ts). The run costs at most
 * BUDGET_SECONDS of runner time over all its jobs, so the selectors' answers are ordered by how near each test is to the
 * change and taken until the budget is spent; the batch run (project.yaml `batch`) runs the whole suites.
 *
 * Ranks, nearest first: 0 the test (or page) itself was edited; 1 it is named for a changed file; 2 it imports a changed
 * file directly, barrels included; 3 a selector reaches it otherwise; 4 it runs on every change (sweeps, smoke sets).
 * Within a rank the kinds take turns, whichever has spent the fewest seconds going next, cheapest test first, so one
 * large suite cannot spend the budget of the others.
 *
 * A layout file the selector reaches ranks 2: it imports no source, it drives a built page, so the selector is the only
 * importer it has. The size budgets of the Astro parts and the site (job `bytes`) rank 0: they were the most frequent
 * failure of a pull request, and one job reads them for every part the change reaches. They go before every rank.
 */
import type { ImportGraph } from './import-graph'

/** 10 runner minutes, over all jobs of a run. */
export const BUDGET_SECONDS = 600
/** What every run spends whatever it picks: jobs `plan`, `checks` and `ci`. */
export const FIXED_SECONDS = 135

export type Kind = 'unit' | 'layout' | 'browser' | 'quality' | 'bytes' | 'gate' | 'site'
export type Rank = 0 | 1 | 2 | 3 | 4

export interface Candidate {
  kind: Kind
  /** a test file, a route, a part id, or the kind's own name for a whole job */
  id: string
  /** what it adds to its job's time */
  seconds: number
  rank: Rank
}

/** What a job costs before its first test (checkout, setup, build, browser), paid once by the first candidate of its kind. */
export const JOB_SECONDS: Readonly<Record<Kind, number>> = {
  unit: 40,
  layout: 60,
  browser: 60,
  quality: 80,
  bytes: 35,
  gate: 35,
  site: 35,
}

export interface Fit {
  picked: Candidate[]
  left: Candidate[]
  /** the planned runner seconds of the whole run */
  seconds: number
}

export function fit(candidates: readonly Candidate[], budget: number = BUDGET_SECONDS): Fit {
  const picked: Candidate[] = []
  const left: Candidate[] = []
  const spent = new Map<Kind, number>()
  let total = FIXED_SECONDS
  const take = (next: Candidate): void => {
    const cost = next.seconds + (spent.has(next.kind) ? 0 : JOB_SECONDS[next.kind])
    if (total + cost > budget) {
      left.push(next)
      return
    }
    total += cost
    spent.set(next.kind, (spent.get(next.kind) ?? 0) + cost)
    picked.push(next)
  }
  // the size budgets go before every rank: the turns below would let a dearer job push them out
  for (const c of candidates) if (c.kind === 'bytes') take(c)
  for (const rank of [0, 1, 2, 3, 4] as const) {
    const queues = new Map<Kind, Candidate[]>()
    const ranked = candidates
      .filter((c) => c.rank === rank && c.kind !== 'bytes')
      .toSorted((a, b) => a.seconds - b.seconds || a.id.localeCompare(b.id))
    for (const c of ranked) queues.set(c.kind, [...(queues.get(c.kind) ?? []), c])
    while (queues.size > 0) {
      const [kind, queue] = [...queues].reduce((least, next) =>
        (spent.get(next[0]) ?? 0) < (spent.get(least[0]) ?? 0) ? next : least,
      )
      take(queue.shift() as Candidate)
      if (queue.length === 0) queues.delete(kind)
    }
  }
  return { picked, left, seconds: Math.round(total) }
}

const TEST_SUFFIX = /(\.(layout|browser))?\.(test|spec)\.[cm]?[jt]sx?$/
const isTest = (file: string): boolean => TEST_SUFFIX.test(file)

/** The name a file goes by: `ui/button.tsx` and `button.browser.test.ts` are both `button`. */
export function stem(file: string): string {
  const base = file.slice(file.lastIndexOf('/') + 1)
  return isTest(base) ? base.replace(TEST_SUFFIX, '') : base.replace(/\.[a-z]+$/, '')
}

/** The files `file` imports itself, and what an imported barrel re-exports. */
function directImports(graph: ImportGraph, file: string): string[] {
  return graph
    .imports(file)
    .flatMap((next) => (/(^|\/)index\.tsx?$/.test(next) ? [next, ...graph.imports(next)] : [next]))
}

export interface TestRankInput {
  changed: ReadonlySet<string>
  graph: ImportGraph
  /** whether a selector reaches the test for this change, beyond running on every change */
  reached: boolean
}

export function rankTest(test: string, { changed, graph, reached }: TestRankInput): Rank {
  if (changed.has(test)) return 0
  const name = stem(test)
  // `index` names a folder, not a part
  if (name !== 'index' && [...changed].some((file) => !isTest(file) && stem(file) === name))
    return 1
  if (directImports(graph, test).some((file) => changed.has(file))) return 2
  return reached ? 3 : 4
}

/** A change of release notes, docs or proof pictures runs no test. Measured budgets under docs/ are a gate's input. */
const PROSE = [
  /^docs\/(?!v3\/verdicts\/.*\.json$)/,
  // an app's pages and the package's shipped markdown are tested: none of them is prose
  /^(?!apps\/[^/]+\/src\/|packages\/basalt-ui\/(?!CHANGELOG\.md$)).*\.md$/,
  /(^|\/)\.changes\//,
  /^apps\/marketing\/src\/(assets\/proof\/|data\/proof\.json$)/,
]

export const proseOnly = (changed: readonly string[]): boolean =>
  changed.every((file) => PROSE.some((re) => re.test(file)))

const PACKAGING =
  /^(bun\.lock|package\.json|packages\/basalt-ui\/(package\.json|tsup\.config\.ts|export-surface\/|scripts\/(pack-test|node-cli|export-surface)|src\/cli\/|agent\/))/
const PACKAGE_CODE = /^packages\/basalt-ui\/(?!tests\/)(?!.*\.(test\.tsx?|md)$)/

/** How near the change is to job `gate` (generated files, the pack test); null when its inputs are not reached. */
export function gateRank(changed: readonly string[]): Rank | null {
  if (changed.some((file) => PACKAGING.test(file))) return 1
  // a barrel is what adds or drops a published name, which the pack test compares with its snapshot
  if (changed.some((file) => /^packages\/basalt-ui\/src\/.*index\.tsx?$/.test(file))) return 2
  return changed.some((file) => PACKAGE_CODE.test(file)) ? 3 : null
}

/** How near the change is to job `site` (basalt-ui.com's build, checks and budgets); null when its inputs are not reached. */
export function siteRank(changed: readonly string[]): Rank | null {
  // never nearer than 2: job `bytes` reads the site's budgets already
  if (changed.some((file) => file.startsWith('apps/marketing/') || file === 'bun.lock')) return 2
  return changed.some(
    (file) => file.startsWith('packages/basalt-ui/src/') && PACKAGE_CODE.test(file),
  )
    ? 3
    : null
}
