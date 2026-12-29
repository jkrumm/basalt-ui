/**
 * The G4 freeze (v3-freeze-g4): the `./charts` value-export list is frozen at 13 (12, amended by
 * Issue 2306 for `IntervalTrack`), and the Heatmap and BandStrip marginals hold a capped ceiling
 * that only a raise file can lift; the IntervalTrack marginal is seeded at its own.
 */
import { describe, expect, test } from 'bun:test'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

import { ALLOWED, chartsApiViolations } from './areas/charts-api'
import type { AreaModule } from './lib'
import { raisedRows } from './raises'
import { ratchetViolations } from './ratchet'

const API_AREA = join(import.meta.dir, 'areas/charts-api.ts')
const G4_AREA = join(import.meta.dir, 'areas/charts-g4.ts')
const g4 = (await import('./areas/charts-g4')) as AreaModule
/** Two area files out of the whole set: no raise files, so none is an orphan of a row they lack. */
const NO_RAISES = {
  raisesDir: join(tmpdir(), 'check-budgets-no-raises'),
  readBaseRaises: () => new Map(),
}

describe('charts-api', () => {
  test('the frozen set is 28 names (Issue 3753 adds the six mark constructors, v3-bu-treemap `Treemap`, cl-bu-sankey `Sankey`, loop-lib-waffle `Waffle`, loop-lib-gauge `Gauge`, sites-lib-dots `Scatter`, cl-ui-dots `Strips`)', () => {
    expect(new Set(ALLOWED).size).toBe(28)
  })

  test('useChartFocus and chartLabels are green', () => {
    expect(chartsApiViolations(['useChartFocus', 'chartLabels'])).toEqual([])
  })

  test('a fourteenth value export is red', () => {
    expect(chartsApiViolations([...ALLOWED, 'FourteenthKind'])).toHaveLength(1)
  })
})

const CAPS: Readonly<Record<string, number>> = {
  'charts-heatmap-marginal': 7660,
  'charts-band-strip-marginal': 4700,
}

describe('charts-g4', () => {
  test('both marginals hold their cap: BandStrip 4700 B, Heatmap 7660 B since the fixture no longer brings d3-scale for it (Issue 11871)', () => {
    const frozen = raisedRows(g4.rows).filter(
      (r) => !/interval-track|treemap|sankey|waffle|gauge|scatter|strips/.test(r.id),
    )
    expect(Object.fromEntries(frozen.map((r) => [r.id, r.ceiling <= (CAPS[r.id] ?? 0)]))).toEqual({
      'charts-heatmap-marginal': true,
      'charts-band-strip-marginal': true,
    })
    expect(g4.rows.map((r) => r.id)).toEqual([
      'charts-heatmap-marginal',
      'charts-band-strip-marginal',
      'charts-interval-track-marginal',
      'charts-treemap-marginal',
      'charts-sankey-marginal',
      'charts-waffle-marginal',
      'charts-gauge-marginal',
      'charts-scatter-marginal',
      'charts-strips-marginal',
    ])
  })

  test('a raised marginal ceiling with no raise file fails the ratchet', async () => {
    const source = await Bun.file(G4_AREA).text()
    const lowered = source.replace(
      /(id: 'charts-band-strip-marginal'[\s\S]*?ceiling: )\d+/,
      '$11000',
    )
    expect(lowered).not.toBe(source)
    const violations = await ratchetViolations({
      files: [G4_AREA, API_AREA],
      readBase: (file) => (file === G4_AREA ? lowered : null),
      ...NO_RAISES,
    })
    expect(violations).toHaveLength(1)
    expect(violations[0]).toContain('charts-band-strip-marginal')
  })

  test('a base that imports a module this branch deleted is skipped, not an error', async () => {
    const base = "import { gone } from '../does-not-exist'\nexport const rows = [gone]\n"
    const violations = await ratchetViolations({
      files: [G4_AREA],
      readBase: (file) => (file === G4_AREA ? base : null),
      ...NO_RAISES,
    })
    expect(violations).toEqual([])
  })
})
