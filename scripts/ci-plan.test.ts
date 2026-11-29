import { describe, expect, it } from 'bun:test'

import {
  LAYOUT_SHARDS,
  MATRIX_SHARDS,
  buildPlan,
  layoutJobs,
  medianWeights,
  outputs,
  packLayout,
  parseLayoutLog,
  summarize,
  weightOf,
} from './ci-plan'
import type { MatrixAnswer, PlanInput } from './ci-plan'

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

describe('parseLayoutLog', () => {
  const log = [
    '::group::packages/x/a.layout.test.ts:',
    '[layout] booted in 500ms (bundle 1ms, serve 0ms, chrome 1ms) — budget 60000ms',
    '(pass) a > one [1500.00ms]',
    '(fail) a > two [250.5ms]',
    '(skip) a > three',
    '::endgroup::',
    '::group::packages/x/b.layout.test.ts:',
    '(pass) b > one [10.00ms]',
  ].join('\n')

  it('sums the boot and every timed test per file', () => {
    expect(parseLayoutLog(log)).toEqual({
      'packages/x/a.layout.test.ts': 2.2505,
      'packages/x/b.layout.test.ts': 0.01,
    })
  })

  it('reads nothing from a log without groups', () => {
    expect(parseLayoutLog('(pass) loose [5.00ms]')).toEqual({})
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
  it('earns no job for no file and one per 240 s of tests, at most four', () => {
    expect(layoutJobs([], WEIGHTS)).toBe(0)
    expect(layoutJobs([SUITE[10] as string], WEIGHTS)).toBe(1)
    expect(layoutJobs(SUITE.slice(4, 28), WEIGHTS)).toBe(1)
    expect(layoutJobs(SUITE.slice(4, 29), WEIGHTS)).toBe(2)
    expect(layoutJobs(SUITE, WEIGHTS)).toBe(3)
    expect(
      layoutJobs(
        Array.from({ length: 100 }, (_, i) => `unknown-${i}.layout.test.ts`),
        WEIGHTS,
      ),
    ).toBe(LAYOUT_SHARDS)
  })
})

describe('buildPlan', () => {
  it('a full run is the whole suite: four layout shards, eight matrix shards, every part', () => {
    const plan = buildPlan(input({ mode: 'full' }))
    expect(plan.unit).toBe('all')
    expect(plan.layout.shards).toHaveLength(LAYOUT_SHARDS)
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
    expect(plan.layout.shards).toHaveLength(1)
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
    expect([out['layout_jobs'], out['quality_jobs'], out['astro_jobs']]).toEqual(['0', '0', '0'])
  })

  it('a harness change (the selectors answer all) runs the suites sharded as a full run does', () => {
    const plan = buildPlan(
      input({
        layoutSelected: SUITE,
        quality: { mode: 'all', pages: [], cost: 0, reasons: ['the harness'] },
        astro: { mode: 'all', pages: [], cost: 0, reasons: [] },
      }),
    )
    expect(plan.layout.shards).toHaveLength(LAYOUT_SHARDS)
    expect(plan.layout.whole).toBe(true)
    expect(plan.quality.shards).toHaveLength(MATRIX_SHARDS)
    expect(plan.quality.cells).toBeNull()
    expect(plan.astro.mode).toBe('all')
  })

  it('a long routes list earns a second matrix job', () => {
    const plan = buildPlan(
      input({ quality: { mode: 'pages', pages: ['/a', '/b'], cost: 61, reasons: [] } }),
    )
    expect(plan.quality.shards.map((s) => s.of)).toEqual([2, 2])
  })
})

describe('outputs', () => {
  it('gives each layout job its files as one ./-prefixed line and the planned counts', () => {
    const plan = buildPlan(input({ layoutSelected: [SUITE[10] as string, SUITE[11] as string] }))
    const out = outputs(plan)
    expect(JSON.parse(out['layout_shards'] as string)).toEqual([
      { n: 1, of: 1, files: `./${SUITE[10]} ./${SUITE[11]}`, count: 2 },
    ])
    expect(out['layout_planned']).toBe('2')
    expect(JSON.parse(out['plan'] as string).mode).toBe('selected')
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
