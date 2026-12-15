/**
 * Expression cycle 14, a DataPanel body with fewer rows than its `rows` count (`v3-expr-14-kit-fixes` 7b, n57 and
 * n60): at 1800 the last row of a short table ends at the panel's padding above the panel's bottom edge, no blank
 * row between them. Fixture: `../layout/fixture/kit-expr14-panel-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const WIDE: Viewport = { name: 'wide 1800', width: 1800, height: 1400 }

const STORY = 'kit-expr14-panel'

async function open(): Promise<LayoutPage> {
  const page = await openStory(STORY, WIDE, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="k14-short"] tbody tr')
  await page.settle()
  return page
}

/** The gap from a panel's last row to its bottom edge, and the panel's own bottom padding (the card gutter and the inset's). */
const blank = (page: LayoutPage, testid: string): Promise<{ gap: number; padding: number }> =>
  page.raw.evaluate((id) => {
    const panel = document.querySelector(`[data-testid="${id}"] [data-slot="data-panel"]`)!
    const card = panel.querySelector<HTMLElement>('[data-slot="card"]')!.getBoundingClientRect()
    const inset = panel.querySelector<HTMLElement>('[data-slot="inset"]')!
    const rows = [...panel.querySelectorAll('tbody [data-slot="table-row"]')]
    const last = rows[rows.length - 1]!.getBoundingClientRect()
    return {
      gap: card.bottom - last.bottom,
      padding:
        card.bottom -
        inset.getBoundingClientRect().bottom +
        parseFloat(getComputedStyle(inset).paddingBottom),
    }
  }, testid)

describe('a DataPanel with fewer rows than its body holds ends at its last row', () => {
  test('the short table ends at the panel padding, with no blank row under it', async () => {
    const page = await open()
    const b = await blank(page, 'k14-short')
    expect(b.gap - b.padding).toBeLessThanOrEqual(1)
  })

  test('the long table is cut after its last whole row, with no blank row under it', async () => {
    const page = await open()
    const b = await blank(page, 'k14-long')
    expect(b.gap - b.padding).toBeLessThanOrEqual(1)
  })
})
