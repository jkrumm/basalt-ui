/**
 * Expression cycle 16 (`v3-expr-16-kit-fixes` 1, 9): a `phone: 'columns'` table fits its headers whole at 390
 * (n77 .16); a group row is tinted the same across the whole row (in the reading look, not at all) and leaves no blank band under its label at 390
 * (n80 .41); a long DataTable in a DataPanel keeps its own scroll box at 390 (n75 .5, probed: it held).
 * Fixtures: `../layout/fixture/kit-expr16t-columns-fixture.tsx`, `../layout/fixture/kit-expr16t-long-fixture.tsx`.
 */
import { describe, expect, test } from 'vitest'
import { PHONE } from './shared'
import type { Viewport } from './shared'
import { openStory } from './page'
import type { LayoutPage } from './page'

const DESKTOP: Viewport = { name: 'desktop', width: 1280, height: 1600 }

const COLUMNS = 'kit-expr16t-columns'
const LONG = 'kit-expr16t-long'

async function open(story: string, viewport: Viewport): Promise<LayoutPage> {
  const page = await openStory(story, viewport, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-slot="data-panel"] tbody [data-slot="table-row"]')
  await page.settle()
  return page
}

describe("a phone: 'columns' table at 390", () => {
  test('draws every header it keeps whole, none cut to an ellipsis', async () => {
    const page = await open(COLUMNS, PHONE)
    const heads = await page.raw.evaluate(() =>
      [...document.querySelectorAll('[data-testid="e16-columns"] thead th')]
        .filter((th) => th.getBoundingClientRect().width > 0)
        .map((th) => {
          const label = th.querySelector<HTMLElement>('.truncate') ?? (th as HTMLElement)
          return {
            text: (label.textContent ?? '').trim(),
            cut: label.scrollWidth - label.clientWidth,
          }
        }),
    )
    expect(heads.map((h) => h.text)).toEqual(['App', 'Landed, %', 'Failed'])
    for (const head of heads) expect(head.cut).toBeLessThanOrEqual(0)
  })
})

describe('a grouped DataTable in a DataPanel', () => {
  test('a group row in the reading look carries no tint, its pinned cell neither', async () => {
    const page = await open(LONG, DESKTOP)
    const group = await page.raw.evaluate(() => {
      const row = document.querySelector(
        '[data-testid="e16-grouped"] tbody [data-slot="table-row"][data-group]',
      )!
      const pinned = row.querySelector('[data-pin="start"]')!
      return {
        rowBackground: getComputedStyle(row).backgroundColor,
        pinnedImage: getComputedStyle(pinned).backgroundImage,
      }
    })
    // bench-table-reading: the reading look draws a quiet group row, so the pinned cell's tint layer is as
    // clear as the row's ground and the band never stops short at the pinned edge.
    expect(group.rowBackground).toBe('rgba(0, 0, 0, 0)')
    expect(group.pinnedImage).toBe('linear-gradient(rgba(0, 0, 0, 0), rgba(0, 0, 0, 0))')
  })

  test('draws no blank band under the label of a group row on the phone card', async () => {
    const page = await open(LONG, PHONE)
    const { row, label, padding } = await page.raw.evaluate(() => {
      const el = document.querySelector(
        '[data-testid="e16-grouped"] tbody [data-slot="table-row"][data-group]',
      )!
      const style = getComputedStyle(el)
      return {
        row: el.getBoundingClientRect().height,
        label: el.querySelector('[data-slot="table-group"]')!.getBoundingClientRect().height,
        padding: Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom),
      }
    })
    expect(row - padding - label).toBeLessThan(1)
  })
})

describe('a long DataTable in a DataPanel at 390', () => {
  test('keeps its own scroll box, not 200 phone cards down the page', async () => {
    const page = await open(LONG, PHONE)
    const box = await page.raw.evaluate(() => {
      const scroller = document.querySelector<HTMLElement>(
        '[data-testid="e16-long"] [data-slot="table-scroller"]',
      )!
      return {
        scrollHeight: scroller.scrollHeight,
        clientHeight: scroller.clientHeight,
        overflowY: getComputedStyle(scroller).overflowY,
        panel: document.querySelector('[data-testid="e16-long"]')!.getBoundingClientRect().height,
      }
    })
    expect(box.overflowY).toBe('auto')
    expect(box.scrollHeight).toBeGreaterThan(box.clientHeight * 10)
    expect(box.panel).toBeLessThan(2 * PHONE.height)
  })
})
