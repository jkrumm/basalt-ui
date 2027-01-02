import { describe, expect, it } from 'bun:test'
import { join } from 'node:path'

import {
  BUDGET_SECONDS,
  FIXED_SECONDS,
  JOB_SECONDS,
  fit,
  gateRank,
  proseOnly,
  rankTest,
  siteRank,
  stem,
} from './ci-budget'
import type { Candidate } from './ci-budget'
import { createImportGraph } from './import-graph'

const of = (kind: Candidate['kind'], id: string, seconds: number, rank: Candidate['rank']) => ({
  kind,
  id,
  seconds,
  rank,
})
const ids = (candidates: readonly Candidate[]): string[] => candidates.map((c) => c.id)

describe('fit', () => {
  it('counts the fixed jobs, and each kind of job once', () => {
    const { seconds } = fit([of('unit', 'a', 10, 0), of('unit', 'b', 10, 0)])
    expect(seconds).toBe(FIXED_SECONDS + JOB_SECONDS.unit + 20)
  })

  it('takes the nearer rank first and leaves what no longer fits', () => {
    const room = BUDGET_SECONDS - FIXED_SECONDS - JOB_SECONDS.unit
    const taken = fit([of('unit', 'far', 10, 3), of('unit', 'near', room, 1)])
    expect(ids(taken.picked)).toEqual(['near'])
    expect(ids(taken.left)).toEqual(['far'])
    expect(taken.seconds).toBeLessThanOrEqual(BUDGET_SECONDS)
  })

  it('lets the kinds of a rank take turns, the cheapest test of each first', () => {
    const taken = fit(
      [
        of('unit', 'u1', 100, 1),
        of('unit', 'u2', 101, 1),
        of('unit', 'u3', 102, 1),
        of('layout', 'l1', 50, 1),
      ],
      FIXED_SECONDS + JOB_SECONDS.unit + JOB_SECONDS.layout + 160,
    )
    expect(ids(taken.picked).toSorted()).toEqual(['l1', 'u1'])
  })

  it('takes nothing that does not fit beside its job', () => {
    expect(fit([of('quality', 'a', 1, 0)], FIXED_SECONDS + 1).picked).toEqual([])
  })
})

describe('the size budgets', () => {
  it('are read first, before a nearer job could push them out', () => {
    const taken = fit([
      of('unit', 'a', 10, 0),
      of('site', 'site', 400, 0),
      of('bytes', 'bytes', 205, 0),
    ])
    expect(ids(taken.picked)).toEqual(['bytes', 'a'])
    expect(taken.seconds).toBe(FIXED_SECONDS + JOB_SECONDS.unit + JOB_SECONDS.bytes + 215)
  })
})

describe('stem', () => {
  it.each([
    ['packages/basalt-ui/src/ui/button.tsx', 'button'],
    ['tests/browser/button.browser.test.ts', 'button'],
    ['tests/layout/menu.layout.test.ts', 'menu'],
    ['scripts/ci-plan.test.ts', 'ci-plan'],
  ])('names %s %s', (file, name) => {
    expect(stem(file)).toBe(name)
  })
})

describe('rankTest', () => {
  const graph = createImportGraph(join(import.meta.dir, '..'))
  const rank = (test: string, changed: string[], reached = true) =>
    rankTest(test, { changed: new Set(changed), graph, reached })

  it('orders an edited test, a named one, an importing one, a reached one and a blanket one', () => {
    const test = 'scripts/ci-plan.test.ts'
    expect(rank(test, [test])).toBe(0)
    expect(rank(test, ['scripts/ci-plan.ts'])).toBe(1)
    expect(rank('scripts/ci-lanes.test.ts', ['scripts/ci-plan.ts'])).toBe(2)
    expect(rank(test, ['scripts/release.sh'])).toBe(3)
    expect(rank(test, ['scripts/release.sh'], false)).toBe(4)
  })
})

describe('proseOnly', () => {
  it('is release notes, docs and proof pictures, and nothing with code among them', () => {
    expect(
      proseOnly(['docs/validation.md', 'packages/basalt-ui/.changes/unreleased/Fixed-1.yaml']),
    ).toBe(true)
    expect(proseOnly(['docs/validation.md', 'scripts/ci-plan.ts'])).toBe(false)
    expect(proseOnly(['packages/basalt-ui/CHANGELOG.md'])).toBe(true)
    for (const shipped of [
      'agent/rules/basalt-tokens.md',
      'docs/motion.md',
      'MIGRATING.md',
      'README.md',
    ])
      expect(proseOnly([`packages/basalt-ui/${shipped}`])).toBe(false)
  })
})

describe('the ranks of jobs gate and site', () => {
  it('leaves both out for a change they cannot read', () => {
    expect(gateRank(['docs/release.md'])).toBeNull()
    expect(siteRank(['docs/release.md'])).toBeNull()
  })

  it('takes the site job for the site itself first', () => {
    expect(siteRank(['apps/marketing/src/pages/index.astro'])).not.toBeNull()
  })
})
