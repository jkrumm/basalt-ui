/**
 * Expression cycle 11 (`v3-expr-11-kit-fixes` 2): a chart's focus brings the joined table row into view
 * inside the table's own scroll region, and nothing else scrolls. Two lists: one row per item (`focus`),
 * and rows that each hold a run of items (`{ focus, holds }`), where the row must show for every item it holds.
 * Reuses the `lists-focus-reveal` fixture; the buttons call `focus.set`, the path a key takes. A chart's
 * pointer (Issue 7683) highlights the row and scrolls nothing.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'lists-focus-reveal',
      css: join(FIXTURE_DIR, 'lists-focus-reveal.css'),
      entry: join(FIXTURE_DIR, 'lists-focus-reveal-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="fr-runs"] tbody tr')
  await page.settle()
  return page
}

type Reading = {
  rowTop: number
  rowBottom: number
  regionTop: number
  regionBottom: number
  pageY: number
}

/** Where row `n` of the table in `part` sits against its scroll region, and the page's own offset. */
const reading = (page: LayoutPage, part: string, n: number): Promise<Reading> =>
  page.raw.evaluate(
    ([sel, i]) => {
      const row = document.querySelectorAll(`${sel} tbody tr`)[i as number] as HTMLElement
      const region = row.closest('[data-slot="table-scroller"]') as HTMLElement
      const r = row.getBoundingClientRect()
      const g = region.getBoundingClientRect()
      return {
        rowTop: r.top,
        rowBottom: r.bottom,
        regionTop: g.top,
        regionBottom: g.bottom,
        pageY: window.scrollY,
      }
    },
    [`[data-testid="${part}"]`, n],
  )

const visible = (r: Reading): boolean =>
  r.rowTop >= r.regionTop - 1 && r.rowBottom <= r.regionBottom + 1

layout('a chart focus scrolls the joined row into its own region', () => {
  test('a one-row-per-item table brings the focused row into view', async () => {
    const page = await open()
    expect(visible(await reading(page, 'fr-single', 11))).toBe(false)
    await page.raw.click('[data-testid="fr-a-11"]')
    await page.settle()
    expect(visible(await reading(page, 'fr-single', 11))).toBe(true)
  })

  test('a row holding a run brings the row into view for every item it holds', async () => {
    const page = await open()
    expect(visible(await reading(page, 'fr-runs', 5))).toBe(false)
    await page.raw.click('[data-testid="fr-b-11"]')
    await page.settle()
    expect(visible(await reading(page, 'fr-runs', 5))).toBe(true)
  })

  test('a chart mark on the same index as the row does not hold the row out of reveal', async () => {
    const page = await open()
    expect(visible(await reading(page, 'fr-single', 11))).toBe(false)
    await page.raw.click('[data-testid="fr-a-11"]')
    await page.settle()
    expect(visible(await reading(page, 'fr-single', 11))).toBe(true)
  })

  test("a chart's pointer marks the row and scrolls nothing", async () => {
    const page = await open()
    const before = await reading(page, 'fr-single', 11)
    await page.raw.hover('[data-testid="fr-point-11"]')
    await page.raw.waitForSelector('[data-testid="fr-single"] tbody tr:nth-child(12)[data-focused]')
    await page.settle()
    expect(await reading(page, 'fr-single', 11)).toEqual(before)
  })

  test('a key onto the item a pointer already holds brings its row into view', async () => {
    const page = await open()
    await page.raw.hover('[data-testid="fr-point-11"]')
    await page.raw.waitForSelector('[data-testid="fr-single"] tbody tr:nth-child(12)[data-focused]')
    expect(visible(await reading(page, 'fr-single', 11))).toBe(false)
    await page.raw.click('[data-testid="fr-a-11"]')
    await page.settle()
    expect(visible(await reading(page, 'fr-single', 11))).toBe(true)
  })

  test("a row's key focus brings the run it holds into view beside it", async () => {
    const page = await open()
    const top = () =>
      page.raw.evaluate(
        () => (document.querySelector('[data-testid="fr-marked"]') as HTMLElement).scrollTop,
      )
    expect(await top()).toBe(0)
    await page.raw.locator('[data-testid="fr-runs"] tbody tr').nth(5).focus()
    await page.settle()
    expect(await top()).toBeGreaterThan(0)
  })

  test('the page does not scroll for a row inside its region', async () => {
    const page = await open()
    const before = (await reading(page, 'fr-runs', 5)).pageY
    await page.raw.click('[data-testid="fr-b-11"]')
    await page.settle()
    expect((await reading(page, 'fr-runs', 5)).pageY).toBe(before)
  })
})

/** Row `n` of the `RowList` against its own body, and the page's offset. */
const listed = (page: LayoutPage, n: number): Promise<Reading> =>
  page.raw.evaluate((i) => {
    const row = document.querySelectorAll('[data-testid="fr-rows"] li')[i] as HTMLElement
    const r = row.getBoundingClientRect()
    const g = row.closest('[data-slot="list-scroll"]')!.getBoundingClientRect()
    return {
      rowTop: r.top,
      rowBottom: r.bottom,
      regionTop: g.top,
      regionBottom: g.bottom,
      pageY: window.scrollY,
    }
  }, n)

/** Issue 13403: a `RowList` is the one list a chart's pointer scrolls, inside its own body. */
layout('a chart pointer brings a RowList row into the list body', () => {
  test('the row below the fold comes into view and back, and the page stays', async () => {
    const page = await open()
    // Put the marks on screen first, so the hover itself scrolls nothing.
    await page.raw.locator('[data-testid="fr-rows"]').scrollIntoViewIfNeeded()
    await page.settle()
    const before = await listed(page, 24)
    expect(visible(before)).toBe(false)
    await page.raw.hover('[data-testid="fr-deploy-24"]')
    await page.settle()
    const after = await listed(page, 24)
    expect(visible(after)).toBe(true)
    expect(after.pageY).toBe(before.pageY)
    await page.raw.hover('[data-testid="fr-deploy-0"]')
    await page.settle()
    expect(visible(await listed(page, 0))).toBe(true)
  })
})
