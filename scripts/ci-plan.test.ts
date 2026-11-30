import { readFileSync } from 'node:fs'
import { join } from 'node:path'

import { describe, expect, it } from 'bun:test'

import {
  LAYOUT_JOBS,
  LAYOUT_LANES,
  MATRIX_SHARDS,
  buildPlan,
  planJobs,
  layoutJobs,
  medianWeights,
  outputs,
  packLayout,
  parseLayoutJobLog,
  summarize,
  weightOf,
} from './ci-plan'
import type { CiJob, MatrixAnswer, PlanInput } from './ci-plan'

const SUITE = Array.from(
  { length: 40 },
  (_, i) => `t/f${String(i).padStart(2, '0')}.layout.test.ts`,
)
/** every file weighs 10 s except a few heavy ones */
const WEIGHTS = Object.fromEntries(SUITE.map((file, i) => [file, i < 4 ? 80 : 10]))

const SKIP: MatrixAnswer = {
  mode: 'skip',
  pages: [],
  cost: 0,
  reasons: ['no matrix input changed'],
}
const input = (over: Partial<PlanInput> = {}): PlanInput => ({
  mode: 'selected',
  layoutSuite: SUITE,
  layoutSelected: [],
  layoutReasons: [],
  weights: WEIGHTS,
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
    expect(shards.map((s) => [s.n, s.of])).toEqual([
      [1, 4],
      [2, 4],
      [3, 4],
      [4, 4],
    ])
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

describe('buildPlan', () => {
  it('a full run is the whole suite: four layout jobs of three shards, four matrix shards, every part', () => {
    const plan = buildPlan(input({ mode: 'full' }))
    expect(plan.unit).toBe('all')
    expect(plan.layout.shards).toHaveLength(LAYOUT_JOBS * LAYOUT_LANES)
    expect(plan.layout.shards.flatMap((s) => s.files)).toHaveLength(SUITE.length)
    expect(plan.layout.whole).toBe(true)
    expect(plan.quality.mode).toBe('all')
    expect(plan.quality.shards).toHaveLength(MATRIX_SHARDS)
    expect(plan.quality.cells).toBeNull()
    expect(plan.astro.mode).toBe('all')
  })

  it('one component: one layout job, one matrix job, the parts named', () => {
    const plan = buildPlan(
      input({
        layoutSelected: [SUITE[10] as string, SUITE[11] as string],
        quality: {
          mode: 'pages',
          pages: ['/ui/button', '/table'],
          cost: 6,
          reasons: ['routes reached'],
        },
        astro: { mode: 'pages', pages: ['button'], cost: 1, reasons: [] },
      }),
    )
    expect(plan.unit).toBe('changed')
    expect(plan.layout.shards.map((s) => s.files.length)).toEqual([1, 1])
    expect(outputs(plan)['layout_jobs']).toBe('1')
    expect(plan.layout.whole).toBe(false)
    expect(plan.quality.shards).toEqual([{ n: 1, of: 1, routes: '/ui/button,/table' }])
    expect(plan.quality.cells).toBe(6)
    expect(plan.astro.parts).toEqual(['button'])
  })

  it('nothing reached starts no job', () => {
    const plan = buildPlan(input())
    expect(plan.layout.shards).toEqual([])
    expect(plan.quality.shards).toEqual([])
    const out = outputs(plan)
    expect([out['layout_jobs'], out['quality_jobs']]).toEqual(['0', '0'])
    expect(planJobs(plan).map((job) => job.name)).toEqual([
      'checks',
      'unit',
      'node-cli',
      'site',
      'gate',
    ])
  })

  it('a harness change (the selectors answer all) runs the suites sharded as a full run does', () => {
    const plan = buildPlan(
      input({
        layoutSelected: SUITE,
        quality: { mode: 'all', pages: [], cost: 0, reasons: ['the harness'] },
        astro: { mode: 'all', pages: [], cost: 0, reasons: [] },
      }),
    )
    expect(plan.layout.shards).toHaveLength(LAYOUT_JOBS * LAYOUT_LANES)
    expect(plan.layout.whole).toBe(true)
    expect(plan.quality.shards).toHaveLength(MATRIX_SHARDS)
    expect(plan.quality.cells).toBeNull()
    expect(plan.astro.mode).toBe('all')
  })

  it('a long routes list earns a second matrix job', () => {
    const plan = buildPlan(
      input({ quality: { mode: 'pages', pages: ['/a', '/b'], cost: 151, reasons: [] } }),
    )
    expect(plan.quality.shards.map((s) => s.of)).toEqual([2, 2])
  })
})

describe('planJobs', () => {
  it('names a full run as the run shows it: the static jobs, then every shard and the Astro matrix', () => {
    const jobs = planJobs(buildPlan(input({ mode: 'full' })))
    expect(jobs.map((job) => job.name)).toEqual([
      'checks',
      'unit',
      'node-cli',
      'site',
      'gate',
      ...Array.from({ length: LAYOUT_JOBS }, (_, i) => `layout (${i + 1}/${LAYOUT_JOBS})`),
      ...Array.from(
        { length: MATRIX_SHARDS },
        (_, i) => `quality-matrix (${i + 1}/${MATRIX_SHARDS})`,
      ),
      'astro-matrix',
    ])
  })

  it('gives the whole history to the jobs that read it, and the unit job only on a selected run', () => {
    const whole = (mode: 'selected' | 'full') =>
      planJobs(buildPlan(input({ mode })))
        .filter((job) => job.history === '0')
        .map((job) => job.kind)
    expect(whole('selected')).toEqual(['checks', 'unit', 'site', 'gate'])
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
          quality: { mode: 'pages', pages: ['/ui/button'], cost: 3, reasons: ['button'] },
          astro: { mode: 'pages', pages: ['button'], cost: 1, reasons: [] },
        }),
      ),
    )
    expect(text).toContain(SUITE[10] as string)
    expect(text).toContain('/ui/button')
    expect(text).toContain('1 routes, 3 cells')
    expect(text).toContain('layout-select: 1 of 40')
  })

  it('says a full run is whole', () => {
    expect(summarize(buildPlan(input({ mode: 'full' })))).toContain('the whole suite')
  })
})
