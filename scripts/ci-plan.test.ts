import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  ASTRO_SHARDS,
  BROWSER_JOBS,
  CORE_ID,
  LAYOUT_JOBS,
  LAYOUT_LANES,
  MATRIX_SHARDS,
  browserJobs,
  buildPlan,
  candidatesOf,
  medianWeights,
  outputs,
  packLayout,
  parseBrowserJobLog,
  parseLayoutJobLog,
  parseUnitJobLog,
  planJobs,
  summarize,
  weightOf,
} from './ci-plan'
import type { CiJob, CiWeights, MatrixAnswer, PlanInput } from './ci-plan'
import type { Candidate, Fit } from './ci-budget'

const ROOT = join(import.meta.dir, '..')

const SUITE = Array.from(
  { length: 40 },
  (_, i) => `t/f${String(i).padStart(2, '0')}.layout.test.ts`,
)
/** every file weighs 10 s except a few heavy ones */
const WEIGHTS = Object.fromEntries(SUITE.map((file, i) => [file, i < 4 ? 80 : 10]))
const ALL_WEIGHTS: CiWeights = {
  layout: WEIGHTS,
  unit: {},
  browser: { a: 300, b: 300, c: 60 },
}

const picked = (kind: Candidate['kind'], ...ids: string[]): Candidate[] =>
  ids.map((id) => ({ kind, id, seconds: 1, rank: 0 }))

const full = (): PlanInput => ({ mode: 'full', layoutSuite: SUITE, weights: ALL_WEIGHTS })

const selected = (taken: Candidate[] = [], over: Partial<Fit> = {}, cells = 0): PlanInput => ({
  mode: 'selected',
  layoutSuite: SUITE,
  weights: ALL_WEIGHTS,
  fit: { picked: taken, left: [], seconds: 135, ...over },
  cells,
})

describe('parseLayoutJobLog', () => {
  const log = [
    'layout (1/4)\tLayout tests\t2026-11-29T10:00:00.000Z (pass) a > one [500.00ms]',
    'layout (1/4)\tLayout tests\t2026-11-29T10:00:07.000Z layout-seconds packages/x/a.layout.test.ts 3.0',
    '2026-11-29T10:00:07.000Z layout-seconds packages/x/b.layout.test.ts 4.3\r',
  ].join('\n')

  it('takes the layout-seconds lines the lane runner ends a job log with', () => {
    expect(parseLayoutJobLog(log)).toEqual({
      'packages/x/a.layout.test.ts': 3,
      'packages/x/b.layout.test.ts': 4.3,
    })
  })

  it('reads nothing from a log without them', () => {
    expect(parseLayoutJobLog('::group::packages/x/a.layout.test.ts:\n(pass) a [5.00ms]')).toEqual(
      {},
    )
  })
})

describe('parseUnitJobLog', () => {
  const log = [
    '2026-11-29T10:00:00.000Z unit-test: process 1/2 (1 files), exit 0, 30.5s',
    '2026-11-29T10:00:00.000Z ##[group]scripts/slow.test.ts:',
    '2026-11-29T10:00:00.000Z (pass) a > one [500.00ms]',
    '2026-11-29T10:00:01.000Z unit-test: process 2/2 (2 files), exit 0, 9.0s',
    '2026-11-29T10:00:01.000Z ##[group]src/a.test.ts:',
    '2026-11-29T10:00:01.000Z (pass) a > one [500.00ms]',
    '2026-11-29T10:00:01.000Z (fail) a > two [1.50s]',
    '2026-11-29T10:00:01.000Z src/b.test.ts:',
    '2026-11-29T10:00:01.000Z (pass) b [4.00ms]',
  ].join('\n')

  it("weighs a file with a process of its own by the process, any other by its tests' time", () => {
    expect(parseUnitJobLog(log)).toEqual({
      'scripts/slow.test.ts': 30.5,
      'src/a.test.ts': 2,
      'src/b.test.ts': 0.004,
    })
  })
})

describe('medianWeights', () => {
  it('takes the median per file over runs, to a tenth, at least a tenth', () => {
    expect(medianWeights([{ a: 10, z: 0 }, { a: 30 }, { a: 12.34, z: 0.01 }])).toEqual({
      a: 12.3,
      z: 0.1,
    })
  })
})

describe('weightOf', () => {
  it('weighs an unknown file as the median of the known ones', () => {
    expect(weightOf('new.layout.test.ts', { a: 2, b: 4, c: 100 })).toBe(4)
    expect(weightOf('a', { a: 2, b: 4 })).toBe(2)
    expect(weightOf('new', {})).toBe(1)
  })
})

describe('packLayout', () => {
  it('puts every file on exactly one shard', () => {
    const shards = packLayout(SUITE, WEIGHTS, 4)
    expect(shards.flatMap((s) => s.files).toSorted()).toEqual([...SUITE])
    expect(shards.map((s) => s.n)).toEqual([1, 2, 3, 4])
  })

  it('ends the shards within 5 percent of each other on a skewed suite', () => {
    const seconds = packLayout(SUITE, WEIGHTS, 4).map((s) => s.seconds)
    expect((Math.max(...seconds) - Math.min(...seconds)) / Math.min(...seconds)).toBeLessThan(0.05)
  })

  it('is deterministic', () => {
    expect(packLayout(SUITE, WEIGHTS, 4)).toEqual(packLayout([...SUITE].reverse(), WEIGHTS, 4))
  })
})

describe('parseBrowserJobLog', () => {
  it("takes each file's time from the Vitest reporter's line", () => {
    const log = [
      ' ✓ |chromium| tests/browser/menu.browser.test.ts (12 tests) 2500ms',
      ' ✓ tests/browser/table.browser.test.ts (3 tests | 1 skipped) 40 ms',
      ' ✓ tests/browser/parts.browser.test.tsx (2 tests) 900ms',
    ].join('\n')
    expect(parseBrowserJobLog(log)).toEqual({
      'packages/basalt-ui/tests/browser/menu.browser.test.ts': 2.5,
      'packages/basalt-ui/tests/browser/table.browser.test.ts': 0.04,
      'packages/basalt-ui/tests/browser/parts.browser.test.tsx': 0.9,
    })
  })
})

describe('browserJobs', () => {
  it('earns one job per 300 s of the tier, at most four', () => {
    expect(browserJobs(100)).toBe(1)
    expect(browserJobs(300)).toBe(1)
    expect(browserJobs(301)).toBe(2)
    expect(browserJobs(660)).toBe(3)
    expect(browserJobs(5000)).toBe(BROWSER_JOBS)
  })
})

describe('buildPlan', () => {
  it('a full run is the whole suite: four layout jobs of three shards, four matrix shards, every part', () => {
    const plan = buildPlan(full())
    expect(plan.static).toEqual({ gate: true, site: true, bytes: false })
    expect(plan.unit).toEqual({ files: null, buildGate: true })
    expect(plan.layout.shards).toHaveLength(LAYOUT_JOBS * LAYOUT_LANES)
    expect(plan.layout.shards.flatMap((s) => s.files)).toHaveLength(SUITE.length)
    expect(plan.layout.whole).toBe(true)
    // 660 s of browser files earn three jobs
    expect(plan.browser).toEqual({ jobs: 3, files: [], seconds: 660 })
    expect(plan.quality.shards.map((s) => s.run)).toEqual(Array(MATRIX_SHARDS).fill('whole'))
    expect(plan.quality.cells).toBeNull()
    expect(plan.astro).toBe(true)
    expect(outputs(plan)['astro_shards']).toBe(String(ASTRO_SHARDS))
    expect(plan.budget).toBeNull()
  })

  it('a selected run with nothing picked is job checks alone', () => {
    const plan = buildPlan(selected())
    expect(planJobs(plan).map((job) => job.name)).toEqual(['checks'])
    const out = outputs(plan)
    expect([out['layout_jobs'], out['browser_jobs'], out['quality_jobs']]).toEqual(['0', '0', '0'])
    expect(out['astro_shards']).toBe('0')
  })

  it('a selected run runs what was picked, each suite in one job', () => {
    const plan = buildPlan(
      selected(
        [
          ...picked('unit', 'scripts/b.test.ts', 'scripts/a.test.ts'),
          ...picked('layout', SUITE[10] as string, SUITE[11] as string),
          ...picked('browser', 'packages/basalt-ui/tests/browser/menu.browser.test.ts'),
          ...picked('quality', '/ui/button', CORE_ID),
          ...picked('bytes', 'bytes'),
          ...picked('gate', 'gate'),
        ],
        {},
        6,
      ),
    )
    expect(planJobs(plan).map((job) => job.name)).toEqual([
      'checks',
      'unit',
      'gate',
      'bytes',
      'layout (1/1)',
      'browser (1/1)',
      'quality-matrix (1/1)',
    ])
    const jobs = planJobs(plan)
    expect(jobs.find((job) => job.kind === 'unit')?.files).toBe(
      '--picked scripts/a.test.ts scripts/b.test.ts',
    )
    // the package's Vitest run reads paths from its own directory
    expect(jobs.find((job) => job.kind === 'browser')?.files).toBe(
      'tests/browser/menu.browser.test.ts',
    )
    expect(plan.quality.shards).toEqual([
      { n: 1, of: 1, run: 'sampled', routes: '/ui/button', core: true },
    ])
    expect(plan.astro).toBe(false)
    expect(outputs(plan)['astro_shards']).toBe('0')
    expect(outputs(plan)['quality_cells']).toBe('6')
  })
})

describe('planJobs', () => {
  it('names a full run as the run shows it: the static jobs, then every shard and the Astro matrix', () => {
    const names = planJobs(buildPlan(full())).map((job) => job.name)
    expect(names).toEqual([
      'checks',
      'unit',
      'site',
      'gate',
      ...Array.from({ length: LAYOUT_JOBS }, (_, i) => `layout (${i + 1}/${LAYOUT_JOBS})`),
      ...Array.from({ length: 3 }, (_, i) => `browser (${i + 1}/3)`),
      ...Array.from(
        { length: MATRIX_SHARDS },
        (_, i) => `whole quality-matrix (${i + 1}/${MATRIX_SHARDS})`,
      ),
      ...Array.from(
        { length: ASTRO_SHARDS },
        (_, i) => `whole astro-matrix (${i + 1}/${ASTRO_SHARDS})`,
      ),
    ])
    expect(BROWSER_JOBS).toBeGreaterThanOrEqual(3)
  })

  it('gives the whole history to the jobs that read it; the unit suite reads none', () => {
    const history = planJobs(buildPlan(full()))
      .filter((job) => job.history === '0')
      .map((job) => job.kind)
    expect(history).toEqual(['checks', 'site', 'gate'])
  })
})

describe('outputs', () => {
  it('gives each layout job its shards with ./-prefixed files, and the planned count of every shard', () => {
    const plan = buildPlan(selected(picked('layout', SUITE[10] as string, SUITE[11] as string)))
    const out = outputs(plan)
    const jobs = JSON.parse(out['jobs'] as string) as CiJob[]
    expect(jobs.filter((job) => job.kind === 'layout')).toEqual([
      {
        name: 'layout (1/1)',
        kind: 'layout',
        history: '1',
        n: 1,
        of: 1,
        lanes: JSON.stringify([
          { n: 1, files: [`./${SUITE[10]}`] },
          { n: 2, files: [`./${SUITE[11]}`] },
        ]),
      },
    ])
    expect(out['layout_planned']).toBe('1,1')
  })
})

describe('summarize', () => {
  it('names what runs and what is left to the batch run', () => {
    const text = summarize(
      buildPlan(
        selected(
          [...picked('layout', SUITE[10] as string), ...picked('quality', '/ui/button')],
          { seconds: 300, left: picked('browser', 'table') },
          3,
        ),
      ),
    )
    expect(text).toContain('5 planned runner minutes of 10')
    expect(text).toContain(SUITE[10] as string)
    expect(text).toContain('3 cells: 1 routes')
    expect(text).toContain('1 left to the batch run')
    expect(text).toContain('browser table')
  })

  it('says a full run is whole', () => {
    expect(summarize(buildPlan(full()))).toContain('the whole suite')
  })
})

describe('candidatesOf', () => {
  const NONE: MatrixAnswer = { mode: 'skip', pages: [], core: false, cost: 0, reasons: [] }
  const change = (changed: string[]) => ({
    root: ROOT,
    changed,
    fields: () => null,
    layout: { files: [], reasons: [] },
    quality: NONE,
    astro: NONE,
    weights: ALL_WEIGHTS,
  })

  it('runs no test for release notes, docs and proof pictures alone', () => {
    expect(
      candidatesOf(change(['docs/release.md', 'packages/basalt-ui/.changes/unreleased/a.yaml'])),
    ).toEqual([])
  })

  it('reads the size budgets first for a change that can move a byte', () => {
    const got = candidatesOf(change(['apps/marketing/src/pages/index.astro']))
    expect(got.find((c) => c.kind === 'bytes')?.rank).toBe(0)
    expect(candidatesOf(change(['scripts/ci-plan.ts'])).map((c) => c.kind)).not.toContain('bytes')
  })

  it('ranks an edited test first', () => {
    const edited = 'scripts/ci-plan.test.ts'
    const own = candidatesOf(change([edited])).find((c) => c.id === edited)
    expect(own?.rank).toBe(0)
  })
})

describe('the workflow and the job list', () => {
  // A step whose `if` names a kind no job has is skipped in every job, and a job whose kind no step names runs nothing: both are green.
  const workflow = readFileSync(join(import.meta.dir, '../.github/workflows/ci.yml'), 'utf8')
  const steps = workflow.slice(workflow.indexOf('\n  parts:\n'), workflow.indexOf('\n  ci:\n'))
  // a full run's jobs, and the size budgets only a selected run has
  const kinds = [
    ...new Set(
      [full(), selected(picked('bytes', 'bytes'))].flatMap((input) =>
        planJobs(buildPlan(input)).map((job): string => job.kind),
      ),
    ),
  ].toSorted()

  it('has steps for every kind of job, and names no other', () => {
    const named = [...steps.matchAll(/matrix\.kind == '([^']+)'/g)].map((m) => m[1] as string)
    expect([...new Set(named)].toSorted()).toEqual(kinds)
    const listed = [...steps.matchAll(/fromJSON\('(\[[^\]]*\])'\), matrix\.kind\)/g)].flatMap(
      (m) => JSON.parse(m[1] as string) as string[],
    )
    expect(listed.filter((kind) => !kinds.includes(kind))).toEqual([])
  })

  it('conditions every step after the setup on a kind', () => {
    const unconditional = steps
      .split(/^      - name: /m)
      .slice(1)
      .filter((step) => !/^        if: .*matrix\.kind/m.test(step))
      .map((step) => step.split('\n')[0])
    expect(unconditional).toEqual(['Checkout', 'Setup'])
  })

  const stepsOf = (kind: string): string[] =>
    steps.split(/^      - name: /m).filter((step) => step.includes(`matrix.kind == '${kind}'`))

  it('gate runs the no-Bun smoke on the pack test tarball, under the engines floor set up after it', () => {
    const gate = stepsOf('gate').map((step) => step.split('\n')[0])
    expect(gate.slice(-3)).toEqual([
      'Pack test (dist resolution gate)',
      'Setup Node.js 22.18.0 (the engines floor)',
      'init, sync, doctor and lint with no Bun on PATH',
    ])
    expect(stepsOf('gate').at(-1)).toContain('scripts/node-cli-smoke.sh')
  })

  it('saves the browser cache off pull requests alone, keyed on the exact playwright-core version', () => {
    expect(steps).not.toMatch(/uses: actions\/cache@/)
    const save = steps.split(/^      - name: /m).at(-1) as string
    expect(save).toStartWith('Save Playwright browsers')
    expect(save).toContain("github.event_name != 'pull_request'")
    const keys = [...workflow.matchAll(/key: (playwright-shell-.*)$/gm)].map((m) => m[1])
    expect(new Set(keys)).toEqual(
      new Set(['playwright-shell-${{ runner.os }}-${{ steps.playwright.outputs.version }}']),
    )
    // a range would key on the text of the range, not on the browser revision installed
    const root = JSON.parse(readFileSync(join(import.meta.dir, '../package.json'), 'utf8')) as {
      devDependencies: Record<string, string>
    }
    expect(root.devDependencies['playwright-core']).toMatch(/^\d+\.\d+\.\d+$/)
  })

  it('runs on no push, and names the commit a dispatch asked for', () => {
    expect(workflow).not.toMatch(/^  push:/m)
    expect(workflow).toMatch(/^run-name: .*CI full run of .*inputs\.sha/m)
  })
})

describe("the workflow's verdict on the newest master head", () => {
  const workflow = readFileSync(join(import.meta.dir, '../.github/workflows/ci.yml'), 'utf8')
  const step = workflow.slice(
    workflow.indexOf("- name: Mark the newest master head with this run's"),
  )
  const script = step.slice(step.indexOf('run: |\n') + 'run: |\n'.length).replace(/^ {10}/gm, '')

  // `gh` answers the tip and echoes the status it would write.
  const writes = (askedSha: string, results = 'success success', state = 'success') => {
    const gh = 'gh() { case "$2" in */commits/master) echo tip ;; *) echo "$2" ;; esac; }'
    const run = Bun.spawnSync(['bash', '-ec', `${gh}\n${script}`], {
      env: {
        PATH: process.env['PATH'] ?? '',
        GITHUB_REPOSITORY: 'o/r',
        GITHUB_REF_NAME: 'master',
        RUN_SHA: askedSha || 'older-tip',
        ASKED_SHA: askedSha,
        STATE: state,
        RESULTS: results,
      },
    })
    expect(run.exitCode).toBe(0)
    return run.stdout.toString().trim()
  }

  it('is written by a run that names no commit, though master moved during it', () => {
    expect(writes('')).toBe('repos/o/r/statuses/tip')
  })

  it('is written by a dispatch that names a commit only while that is the tip', () => {
    expect(writes('tip')).toBe('repos/o/r/statuses/tip')
    expect(writes('older')).toBe('')
  })

  it('gets the results of the jobs it needs from the step env', () => {
    expect(step).toContain("RESULTS: ${{ join(needs.*.result, ' ') }}")
  })

  it('is not written by a cancelled run, and is by a run where a job failed beside a cancelled one', () => {
    expect(writes('', 'success cancelled')).toBe('')
    expect(writes('', 'success failure', 'failure')).toBe('repos/o/r/statuses/tip')
    expect(writes('', 'failure cancelled', 'failure')).toBe('repos/o/r/statuses/tip')
  })
})
