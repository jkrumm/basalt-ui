import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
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
      name: 'table free width',
      css: join(FIXTURE_DIR, 'table-free-width.css'),
      entry: join(FIXTURE_DIR, 'table-free-width-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(width: number): Promise<LayoutPage> {
  const page = await openFixture(
    EMPTY_SPEC,
    { name: `w${width}`, width, height: 900 },
    documentPath,
    'reduce',
    'fine',
  )
  await page.raw.waitForSelector('[data-testid="named"] tbody tr')
  await page.settle()
  return page
}

type Measured = {
  /** The width the longest title is short of, in px; 0 while it is whole. */
  cut: number
  overflow: number
  scrollerRight: number
  heads: { left: number; width: number }[]
}

const measure = (page: LayoutPage, testid: string): Promise<Measured> =>
  page.raw.evaluate((id: string) => {
    const root = document.querySelector(`[data-testid="${id}"]`)!
    const scroller = root.querySelector<HTMLElement>('[data-slot="table-scroller"]')!
    const cells = [...root.querySelectorAll<HTMLElement>('tbody td:first-child *')]
    return {
      cut: Math.max(0, ...cells.map((e) => e.scrollWidth - e.clientWidth)),
      overflow: scroller.scrollWidth - scroller.clientWidth,
      scrollerRight: scroller.getBoundingClientRect().left + scroller.clientWidth,
      heads: [...root.querySelectorAll('thead th')].map((th) => {
        const box = th.getBoundingClientRect()
        return { left: box.left, width: box.width }
      }),
    }
  }, testid)

const right = (m: Measured): number => m.heads.at(-1)!.left + m.heads.at(-1)!.width

layout('a table with free width', () => {
  test('at 1550 px no title is cut and the last column ends at the right edge', async () => {
    const page = await open(1550)
    for (const testid of ['named', 'rest']) {
      const m = await measure(page, testid)
      expect(m.cut).toBe(0)
      expect(m.overflow).toBeLessThanOrEqual(0)
      expect(Math.abs(right(m) - m.scrollerRight)).toBeLessThanOrEqual(1)
    }
  })

  test('the named column takes what the title leaves', async () => {
    const page = await open(1550)
    const [named, rest] = [await measure(page, 'named'), await measure(page, 'rest')]
    expect(rest.heads[1]!.width).toBeGreaterThan(named.heads[1]!.width * 2)
    expect(rest.heads[0]!.width).toBeLessThan(named.heads[0]!.width)
  })

  test('at 700 px the long title is cut inside the table', async () => {
    const m = await measure(await open(700), 'named')
    expect(m.cut).toBeGreaterThan(0)
    expect(m.overflow).toBeLessThanOrEqual(0)
  })

  test('the loading head has the columns of the ready one', async () => {
    const page = await open(1550)
    const [loaded, loading] = [await measure(page, 'named'), await measure(page, 'loading')]
    expect(loading.heads).toEqual(loaded.heads)
  })
})
