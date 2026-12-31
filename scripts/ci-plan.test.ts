import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  ASTRO_SHARDS,
  BROWSER_JOBS,
  LAYOUT_JOBS,
  LAYOUT_LANES,
  MATRIX_SHARDS,
  browserJobs,
  buildPlan,
  planJobs,
  layoutJobs,
  medianWeights,
  outputs,
  packLayout,
  parseLayoutJobLog,
  parseUnitJobLog,
  summarize,
  weightOf,
} from './ci-plan'
import type { CiJob, MatrixAnswer, PlanInput } from './ci-plan'
import { STATIC_JOBS } from './ci-proven'
import { SMOKE_PARTS } from './matrix-select'
import { CORE } from '../packages/basalt-ui/tests/quality/matrix/core'

const SUITE = Array.from(
  { length: 40 },
  (_, i) => `t/f${String(i).padStart(2, '0')}.layout.test.ts`,
)
/** every file weighs 10 s except a few heavy ones */
const WEIGHTS = Object.fromEntries(SUITE.map((file, i) => [file, i < 4 ? 80 : 10]))

const SKIP: MatrixAnswer = {
  mode: 'skip',
  pages: [],
  core: false,
  cost: 0,
  reasons: ['no matrix input changed'],
}
const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  mode: 'selected',
  layoutSuite: SUITE,
  layoutSelected: [],
  layoutReasons: [],
  weights: WEIGHTS,
  browserSeconds: 660,
  quality: SKIP,
  astro: SKIP,
  ...over,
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

describe('layoutJobs', () => {
  it('earns no job for no file and one per 600 s of tests, at most four', () => {
    expect(layoutJobs([], WEIGHTS)).toBe(0)
    expect(layoutJobs([SUITE[10] as string], WEIGHTS)).toBe(1)
    // the suite's heavy files weigh 80 s: 4 of them and 28 of 10 s are 600 s
    expect(layoutJobs(SUITE.slice(0, 32), WEIGHTS)).toBe(1)
    expect(layoutJobs(SUITE.slice(0, 33), WEIGHTS)).toBe(2)
    expect(
      layoutJobs(
        Array.from({ length: 300 }, (_, i) => `unknown-${i}.layout.test.ts`),
        WEIGHTS,
      ),
    ).toBe(LAYOUT_JOBS)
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
    const plan = buildPlan(input({ mode: 'full' }))
    expect(plan.layout.shards).toHaveLength(LAYOUT_JOBS * LAYOUT_LANES)
    expect(plan.layout.shards.flatMap((s) => s.files)).toHaveLength(SUITE.length)
    expect(plan.layout.whole).toBe(true)
    expect(plan.browser.jobs).toBe(BROWSER_JOBS)
    expect(plan.quality.mode).toBe('all')
    expect(plan.quality.shards).toHaveLength(MATRIX_SHARDS)
    expect(plan.quality.shards.map((s) => s.run)).toEqual(Array(MATRIX_SHARDS).fill('whole'))
    expect(plan.quality.cells).toBeNull()
    expect(plan.astro.mode).toBe('all')
    expect(outputs(plan)['astro_parts']).toBe('all')
    expect(outputs(plan)['astro_site']).toBe('1')
  })

  it('a push that changes the package source measures every Astro part; any other push one per family', () => {
    const every: MatrixAnswer = {
      mode: 'all',
      pages: [],
      core: false,
      cost: 0,
      reasons: [
        "packages/basalt-ui/src/css/tokens.css: a change under the package's src measures every part",
      ],
    }
    const whole = buildPlan(input({ mode: 'master', pushed: every }))
    expect(whole.astro.mode).toBe('all')
    expect(outputs(whole)['astro_parts']).toBe('all')
    expect(outputs(whole)['astro_site']).toBe('1')
    expect(buildPlan(input({ mode: 'master', pushed: SKIP })).astro.parts).toEqual([...SMOKE_PARTS])
  })

  it('a push measures every Astro part while master stands red on one, or cannot be read', () => {
    for (const standing of ['red', 'unknown'] as const) {
      const plan = buildPlan(input({ mode: 'master', pushed: SKIP, standing }))
      expect(plan.astro.mode).toBe('all')
      expect(outputs(plan)['astro_shards']).not.toBe('0')
    }
  })

  it('a push to master runs the whole unit and layout suites, the core in one job and one Astro part per family', () => {
    const plan = buildPlan(input({ mode: 'master' }))
    expect(plan.layout.whole).toBe(true)
    expect(plan.browser.jobs).toBe(BROWSER_JOBS)
    expect(plan.quality.shards).toEqual([{ n: 1, of: 1, run: 'sampled', routes: '', core: true }])
    expect(plan.quality.cells).toBe(CORE.length)
    expect(plan.astro.parts).toEqual([...SMOKE_PARTS])
    expect(outputs(plan)['astro_site']).toBe('0')
  })

  it('a release commit runs the static jobs and the unit suite, and no browser, layout or matrix job', () => {
    const plan = buildPlan(input({ mode: 'stamp' }))
    expect(planJobs(plan).map((job) => job.name)).toEqual([...STATIC_JOBS])
    const out = outputs(plan)
    expect([out['layout_jobs'], out['quality_jobs'], out['astro_shards']]).toEqual(['0', '0', '0'])
  })

  it('a dispatch on a proven tree runs what a full run does without the static jobs and the unit suite', () => {
    const whole = planJobs(buildPlan(input({ mode: 'full' })))
    const jobs = planJobs(buildPlan(input({ mode: 'browser' })))
    expect(jobs).toEqual(whole.slice(STATIC_JOBS.length))
    expect(whole.slice(0, STATIC_JOBS.length).map((job) => job.name)).toEqual([...STATIC_JOBS])
    expect(summarize(buildPlan(input({ mode: 'browser' })))).toContain('proven by an earlier run')
  })

  it('one component: one layout job, one matrix job, the parts named', () => {
    const plan = buildPlan(
      input({
        layoutSelected: [SUITE[10] as string, SUITE[11] as string],
        quality: {
          mode: 'pages',
          pages: ['/ui/button', '/table'],
          core: false,
          cost: 6,
          reasons: ['routes reached'],
        },
        astro: { mode: 'pages', pages: ['button'], core: false, cost: 1, reasons: [] },
      }),
    )
    expect(plan.layout.shards.map((s) => s.files.length)).toEqual([1, 1])
    expect(outputs(plan)['layout_jobs']).toBe('1')
    // the small selection still runs the whole browser tier, in the jobs its 660 s earn (3), none of them over 300 s
    expect(outputs(plan)['browser_jobs']).toBe('3')
    expect(
      planJobs(plan)
        .filter((job) => job.kind === 'browser')
        .map((job) => [job.name, job.n, job.of]),
    ).toEqual([
      ['browser (1/3)', 1, 3],
      ['browser (2/3)', 2, 3],
      ['browser (3/3)', 3, 3],
    ])
    expect(plan.layout.whole).toBe(false)
    expect(plan.quality.shards).toEqual([
      { n: 1, of: 1, run: 'sampled', routes: '/ui/button,/table', core: false },
    ])
    expect(plan.quality.cells).toBe(6)
    expect(plan.astro.parts).toEqual(['button'])
  })

  it('nothing reached starts no job', () => {
    const plan = buildPlan(input())
    expect(plan.layout.shards).toEqual([])
    expect(plan.quality.shards).toEqual([])
    const out = outputs(plan)
    expect([out['layout_jobs'], out['browser_jobs'], out['quality_jobs']]).toEqual(['0', '0', '0'])
    expect(planJobs(plan).map((job) => job.name)).toEqual(['checks', 'unit', 'site', 'gate'])
  })

  it('a site-only change starts the Astro job with no part to measure', () => {
    const plan = buildPlan(
      input({ astro: { mode: 'pages', pages: [], core: false, cost: 0, site: true, reasons: [] } }),
    )
    expect(planJobs(plan).map((job) => job.name)).toContain('astro-matrix')
    expect(outputs(plan)['astro_parts']).toBe('none')
    expect(outputs(plan)['astro_site']).toBe('1')
  })

  it('a long list of new routes stays one matrix job', () => {
    const plan = buildPlan(
      input({
        quality: { mode: 'pages', pages: ['/a', '/b'], core: true, cost: 200, reasons: [] },
      }),
    )
    expect(plan.quality.shards.map((s) => s.of)).toEqual([1])
  })
})

describe('planJobs', () => {
  it('names a full run as the run shows it: the static jobs, then every shard and the Astro matrix', () => {
    const jobs = planJobs(buildPlan(input({ mode: 'full' })))
    expect(jobs.map((job) => job.name)).toEqual([
      'checks',
      'unit',
      'site',
      'gate',
      ...Array.from({ length: LAYOUT_JOBS }, (_, i) => `layout (${i + 1}/${LAYOUT_JOBS})`),
      ...Array.from({ length: BROWSER_JOBS }, (_, i) => `browser (${i + 1}/${BROWSER_JOBS})`),
      ...Array.from(
        { length: MATRIX_SHARDS },
        (_, i) => `whole quality-matrix (${i + 1}/${MATRIX_SHARDS})`,
      ),
      ...Array.from(
        { length: ASTRO_SHARDS },
        (_, i) => `whole astro-matrix (${i + 1}/${ASTRO_SHARDS})`,
      ),
    ])
  })

  it("gives a push's matrix jobs other names, so its green heals no red of the whole matrices", () => {
    const names = planJobs(buildPlan(input({ mode: 'master' }))).map((job) => job.name)
    expect(names.filter((name) => name.includes('matrix'))).toEqual([
      'quality-matrix (1/1)',
      'astro-matrix',
    ])
  })

  it('gives the whole history to the jobs that read it; the unit suite reads none on any run', () => {
    const whole = (mode: 'selected' | 'full') =>
      planJobs(buildPlan(input({ mode })))
        .filter((job) => job.history === '0')
        .map((job) => job.kind)
    expect(whole('selected')).toEqual(['checks', 'site', 'gate'])
    expect(whole('full')).toEqual(['checks', 'site', 'gate'])
  })
})

describe('the workflow and the job list', () => {
  // A step whose `if` names a kind no job has is skipped in every job, and a job whose kind no step names runs nothing: both are green.
  const workflow = readFileSync(join(import.meta.dir, '../.github/workflows/ci.yml'), 'utf8')
  const steps = workflow.slice(workflow.indexOf('\n  parts:\n'), workflow.indexOf('\n  ci:\n'))
  const kinds = [
    ...new Set(planJobs(buildPlan(input({ mode: 'full' }))).map((job): string => job.kind)),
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

  it('asks a dispatch for planned jobs alone', () => {
    const names = planJobs(buildPlan(input({ mode: 'master' }))).map((job) => job.name)
    expect(STATIC_JOBS.filter((name) => !names.includes(name))).toEqual([])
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
})

describe("the workflow's verdict on the newest master head", () => {
  const workflow = readFileSync(join(import.meta.dir, '../.github/workflows/ci.yml'), 'utf8')
  const step = workflow.slice(
    workflow.indexOf("- name: Mark the newest master head with this run's"),
  )
  const script = step.slice(step.indexOf('run: |\n') + 'run: |\n'.length).replace(/^ {10}/gm, '')

  // `gh` answers the tip and echoes the status it would write.
  const writes = (
    askedSha: string,
    event = 'workflow_dispatch',
    runSha = askedSha || 'older-tip',
    results = 'success success success',
    { mode = '', state = 'success', night = '' } = {},
  ) => {
    const gh = `gh() { case "$2" in */commits/master) echo tip ;; *) echo "$2" ;; esac; }
bun() { ${night ? `echo ${night}` : 'return 1'}; }`
    const run = Bun.spawnSync(['bash', '-ec', `${gh}\n${script}`], {
      env: {
        PATH: process.env['PATH'] ?? '',
        GITHUB_EVENT_NAME: event,
        GITHUB_REPOSITORY: 'o/r',
        GITHUB_REF_NAME: 'master',
        RUN_SHA: runSha,
        ASKED_SHA: askedSha,
        STATE: state,
        MODE: mode,
        CONTEXT: 'nightly-matrix',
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

  it('is written green by a push on the tip, or on its own commit once it is no longer the tip', () => {
    expect(writes('', 'push', 'tip')).toBe('repos/o/r/statuses/tip')
    expect(writes('', 'push', 'older')).toBe('repos/o/r/statuses/older')
    expect(writes('', 'push', 'older', undefined, { state: 'failure' })).toBe(
      'repos/o/r/statuses/tip',
    )
  })

  it("is not written by a release commit's green, and is by its red", () => {
    const stamp = (state: string) => writes('', 'push', 'tip', undefined, { mode: 'stamp', state })
    expect(stamp('success')).toBe('')
    expect(stamp('failure')).toBe('repos/o/r/statuses/tip')
  })

  it('is written green by a reduced dispatch only over a green night, and red always', () => {
    const reduced = (night: string, state = 'success') =>
      writes('tip', 'workflow_dispatch', 'tip', undefined, { mode: 'browser', state, night })
    expect(reduced('success')).toBe('repos/o/r/statuses/tip')
    expect(reduced('failure')).toBe('')
    expect(reduced('')).toBe('')
    expect(reduced('failure', 'failure')).toBe('repos/o/r/statuses/tip')
  })

  it('gets the results of the jobs it needs from the step env', () => {
    expect(step).toContain("RESULTS: ${{ join(needs.*.result, ' ') }}")
  })

  it('is not written by a cancelled run, and is by a run where a job failed beside a cancelled one', () => {
    expect(writes('', 'push', 'tip', 'success cancelled skipped')).toBe('')
    expect(writes('', 'push', 'tip', 'success success failure')).toBe('repos/o/r/statuses/tip')
    expect(writes('', 'push', 'tip', 'success failure cancelled')).toBe('repos/o/r/statuses/tip')
  })
})

describe('outputs', () => {
  it('gives each layout job its shards with ./-prefixed files, and the planned count of every shard', () => {
    const plan = buildPlan(input({ layoutSelected: [SUITE[10] as string, SUITE[11] as string] }))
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
  it('names the selected files, routes and parts', () => {
    const text = summarize(
      buildPlan(
        input({
          layoutSelected: [SUITE[10] as string],
          layoutReasons: ['layout-select: 1 of 40'],
          quality: {
            mode: 'pages',
            pages: ['/ui/button'],
            core: false,
            cost: 3,
            reasons: ['button'],
          },
          astro: { mode: 'pages', pages: ['button'], core: false, cost: 1, reasons: [] },
        }),
      ),
    )
    expect(text).toContain(SUITE[10] as string)
    expect(text).toContain('/ui/button')
    expect(text).toContain('3 cells in one job: 1 routes')
    expect(text).toContain('layout-select: 1 of 40')
  })

  it('says a full run is whole', () => {
    expect(summarize(buildPlan(input({ mode: 'full' })))).toContain('the whole suite')
  })
})
