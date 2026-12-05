/**
 * A 352 px column (the card beside a poker table, Issue 5088): a table of a card, its voters and a
 * meter fits without a sideways scroll once its name and meter ask for width; a nested row of names
 * and a row state draw no dash and no repeated text; a row of eight names is written whole by
 * RowList and BarList. Fixture: `fixture/kit-n352-table-fixture.tsx`.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import type { FixtureSpec } from './fixture/spec'
import { buildExpr12Document } from './expr12-support'
import type { Expr12Document } from './expr12-support'
import { CLOSE_BUDGET_MS, PHONE, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)
const EMPTY_SPEC = { sections: [] } as FixtureSpec
let doc: Expr12Document | undefined
beforeAll(async () => {
  doc = await buildExpr12Document('table', 'n352')
})
afterAll(() => doc?.cleanup())

async function open(): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, PHONE, doc!.path, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="n352-wide"] [data-slot="table-row"]')
  await page.settle()
  return page
}

type Table = {
  overflow: number
  right: number
  scrollerRight: number
  widths: number[]
  /** Per body row: the absent dashes and the row-text spans it draws. */
  rows: { dashes: number; texts: number; text: string }[]
}

const table = (page: LayoutPage, id: string): Promise<Table> =>
  page.raw.evaluate((testId: string) => {
    const root = document.querySelector(`[data-testid="${testId}"]`)!
    const scroller = root.querySelector<HTMLElement>('[data-slot="table-scroller"]')!
    const cells = [...root.querySelectorAll('thead th')]
    return {
      overflow: scroller.scrollWidth - scroller.clientWidth,
      right: Math.max(...cells.map((th) => th.getBoundingClientRect().right)),
      scrollerRight: scroller.getBoundingClientRect().right,
      widths: cells.map((th) => Math.round(th.getBoundingClientRect().width)),
      rows: [...root.querySelectorAll('tbody [data-slot="table-row"]')].map((row) => ({
        dashes: row.querySelectorAll('[data-slot="table-absent"]').length,
        texts: row.querySelectorAll('[data-slot="table-row-text"]').length,
        text: (row.textContent ?? '').trim(),
      })),
    }
  }, id) as Promise<Table>

layout('a table of a card, its voters and a meter in a 352 px column', () => {
  test('without a width on the name and the meter it scrolls sideways', async () => {
    const page = await open()
    const wide = await table(page, 'n352-wide')
    expect(wide.overflow).toBeGreaterThan(0)
  })

  test('with a width on the name and the meter it fits and shows all three columns', async () => {
    const page = await open()
    const narrow = await table(page, 'n352-narrow')
    expect(narrow.overflow).toBeLessThanOrEqual(0)
    expect(narrow.widths.length).toBe(3)
    for (const width of narrow.widths) expect(width).toBeGreaterThan(60)
    expect(narrow.right).toBeLessThanOrEqual(narrow.scrollerRight + 1)
  })
})

layout('a nested row of names in a 352 px column', () => {
  test('draws no dash in the child row, and keeps the dash of the roots', async () => {
    const page = await open()
    const { rows } = await table(page, 'n352-nested')
    expect(rows.length).toBe(3)
    expect(rows[1]!.dashes).toBe(0)
    expect(rows[1]!.text).toContain('Hugo Santos')
    expect(rows[0]!.dashes).toBeGreaterThan(0)
  })

  test('a row state is spoken once at 352 px, the copies hidden, and wide it is as it was', async () => {
    const page = await open()
    const { visible, copies } = await page.raw.evaluate(() => {
      const row = document.querySelectorAll(
        '[data-testid="n352-state"] tbody [data-slot="table-row"]',
      )[1]!
      const spans = [...row.querySelectorAll('[data-slot="table-row-text"]')]
      return {
        visible: spans.filter((s) => getComputedStyle(s).display !== 'none').length,
        copies: spans.filter((s) => s.hasAttribute('data-rest')).length,
      }
    })
    expect(visible).toBe(1)
    expect(copies).toBeGreaterThan(0)
    const { rows } = await table(page, 'n352-state')
    expect(rows[1]!.dashes).toBe(0)
    expect(rows[1]!.text).toContain('Hugo Santos')
  })
})

type Detail = { height: number; clipped: boolean; text: string; title: string | null }

const details = (page: LayoutPage, id: string): Promise<{ details: Detail[]; scroll: number }> =>
  page.raw.evaluate((testId: string) => {
    const root = document.querySelector(`[data-testid="${testId}"]`)!
    const region = root.querySelector<HTMLElement>('[data-slot="list-scroll"]')!
    return {
      scroll: region.scrollHeight - region.clientHeight,
      details: [...root.querySelectorAll('[data-slot$="-detail"]')].map((d) => ({
        height: d.getBoundingClientRect().height,
        clipped: d.scrollHeight > d.clientHeight + 1,
        text: d.textContent ?? '',
        title: d.getAttribute('title'),
      })),
    }
  }, id) as Promise<{ details: Detail[]; scroll: number }>

layout('a row of eight names in a 352 px card', () => {
  for (const [id, name] of [
    ['n352-rows', 'RowList'],
    ['n352-bars', 'BarList'],
  ] as const) {
    test(`${name} wraps the whole detail and its body holds the rows`, async () => {
      const page = await open()
      const { details: shown, scroll } = await details(page, id)
      const [short, long, single] = shown as [Detail, Detail, Detail]
      expect(long.text).toContain('Hugo Santos')
      expect(long.clipped).toBe(false)
      expect(long.height).toBeGreaterThan(short.height * 1.5)
      expect(single.height).toBe(short.height)
      expect(scroll).toBeLessThanOrEqual(0)
    })
  }

  test('RowList ends a clamped detail in the lines it was given and keeps the whole text in its title', async () => {
    const page = await open()
    const { details: shown } = await details(page, 'n352-rows-clamped')
    const [only] = shown as [Detail]
    expect(only.clipped).toBe(true)
    expect(only.title).toContain('Hugo Santos')
  })
})
