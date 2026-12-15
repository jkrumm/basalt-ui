/**
 * Expression cycle 16 kit fixes, end labels (`v3-expr-16-kit-fixes` 3, n79 `?fixture=surge`), in real Chrome at
 * 1800 and 390: eight lines converge on the plot's right edge and every series keeps its end label (the chart
 * names its series by `endLabels` and draws no legend, so a dropped label would leave one unnamed). Fixture:
 * `../layout/fixture/kit-expr16l-ends-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { charts, paths } from './expr13-support'
import type { Chart, Path } from './expr13-support'
import { PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

const STORY = 'kit-expr16l-ends'

const measured = new Map<number, Promise<{ chart: Chart; lines: Path[] }>>()
function measure(viewport: Viewport) {
  const known = measured.get(viewport.width)
  if (known !== undefined) return known
  const found = (async () => {
    const page = await openStory(STORY, viewport, 'reduce', 'fine')
    await page.raw.waitForSelector('[data-testid="x16-ends"] svg.ts-chart')
    await page.settle()
    const [chart] = await charts(page, ['x16-ends'])
    return { chart: chart!, lines: await paths(page, 'x16-ends') }
  })()
  measured.set(viewport.width, found)
  return found
}

const KEYS = ['lint', 'types', 'build', 'deps', 'deploy', 'docs', 'migration', 'flaky']

describe('end labels among converging lines (n79 surge)', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`every series keeps its end label at ${viewport.width}`, async () => {
      const { chart } = await measure(viewport)
      const labels = chart.marks.filter((m) => m.tag === 'text' && m.key.includes('-end-label'))
      const named = KEYS.filter((k) => labels.some((m) => m.key.startsWith(`${k}-end-label`)))
      expect(named).toEqual(KEYS)
      expect(labels.every((m) => m.text.trim() !== '')).toBe(true)
    })
  }
})
