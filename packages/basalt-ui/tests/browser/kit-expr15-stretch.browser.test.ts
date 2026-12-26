/**
 * Expression cycle 15 (`v3-expr-15-kit-fixes` 3): a card a grid row stretches puts its extra height where its
 * content can use it. A DataPanel's table takes the box, its rows sharing the extra height (n70 .15; cycle 19
 * reversed the cycle 15 band under the last row), and a StatCard inset takes the extra height too, so its
 * footer follows it (reverses n71 .20, which left that height below the inset).
 * Fixture: `../layout/fixture/kit-expr15-stretch-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const DESKTOP: Viewport = { name: 'desktop', width: 1280, height: 1600 }

const STORY = 'kit-expr15-stretch'

async function open(): Promise<LayoutPage> {
  const page = await openStory(STORY, DESKTOP, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="st-panel"] tbody tr')
  await page.settle()
  return page
}

describe('a card a grid row stretches puts its extra height where its content uses it', () => {
  test('a DataPanel table fills the box: its last row ends at the inset bottom, no band under it (cycle 19)', async () => {
    const page = await open()
    const m = await page.raw.evaluate(() => {
      const panel = document.querySelector('[data-testid="st-panel"] [data-slot="data-panel"]')!
      const card = panel.querySelector('[data-slot="card"]')!.getBoundingClientRect()
      const inset = panel.querySelector('[data-slot="inset"]')!.getBoundingClientRect()
      const rows = [...panel.querySelectorAll('tbody [data-slot="table-row"]')]
      const last = rows.at(-1)!.getBoundingClientRect()
      return { card: card.bottom, inset: inset.bottom, lastRow: last.bottom, rows: rows.length }
    })
    expect(m.rows).toBe(9)
    expect(m.inset - m.lastRow).toBeLessThan(24)
    expect(m.card - m.inset).toBeLessThan(12)
  })

  test('a StatCard inset takes the extra height and its footer follows it', async () => {
    const page = await open()
    const m = await page.raw.evaluate(() => {
      const stat = document.querySelector('[data-testid="st-stat"] [data-slot="stat-card"]')!
      const inset = stat.querySelector('[data-slot="inset"]')!.getBoundingClientRect()
      const footer = stat.querySelector('[data-slot="stat-footer"]')!.getBoundingClientRect()
      return { insetHeight: inset.height, gap: footer.top - inset.bottom }
    })
    expect(m.insetHeight).toBeGreaterThan(500)
    expect(m.gap).toBeLessThan(12)
  })
})
