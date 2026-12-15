/**
 * Expression cycle 15 kit fixes (`v3-expr-15-kit-fixes` 6 to 9), chart behaviours in real Chrome.
 * Fixture: `../layout/fixture/kit-expr15-chart-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1200 }

const STORY = 'kit-expr15-chart'

const VARIANTS = ['one', 'same', 'two'] as const

describe('a ChartCard legend on a Bars chart with highlight', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`renders without a loop at ${viewport.name}`, async () => {
      const page = await openStory(STORY, viewport, 'reduce', 'fine')
      await page.raw.waitForSelector('[data-testid="x15-legend-two"]')
      await page.raw.waitForTimeout(500)
      const state = await page.raw.evaluate(
        (ids: string[]) => ({
          error: (window as unknown as { __fixtureError?: string }).__fixtureError ?? null,
          charts: ids.map(
            (id) =>
              document.querySelector(`[data-testid="x15-legend-${id}"] svg.ts-chart`) !== null,
          ),
        }),
        [...VARIANTS],
      )
      expect(state.error).toBeNull()
      expect(state.charts).toEqual([true, true, true])
    })
  }
})
