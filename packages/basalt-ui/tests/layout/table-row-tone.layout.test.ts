/**
 * A row tone is a bar at the row's start edge that runs the row's full height (Issue 5133): in the
 * table tier and in the phone card tier, a row whose names wrap onto several lines has a bar as
 * tall as the row, flush with its edge, and a row with no tone has none.
 *
 * Self-contained like `table-row-tone`: the fixture CSS is compiled with the Tailwind CLI into a temp
 * directory, the tier sheet `src/table/table.css` is inlined beside it, and the fixture bundles in
 * memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openFixture,
  serveDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = import.meta.dirname
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const ROOT = '[data-testid="tt-main"] [data-slot="table-root"]'

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'table-row-tone',
      css: join(FIXTURE_DIR, 'table-row-tone.css'),
      entry: join(FIXTURE_DIR, 'table-row-tone-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css')],
    }),
  )
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector(`${ROOT} tbody tr`)
  await page.settle()
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  await page.settle()
  return page
}

type Geometry = { rows: number; toned: number; flush: boolean; full: boolean; heights: number[] }

async function read(page: LayoutPage): Promise<Geometry> {
  return page.raw.evaluate((sel) => {
    const rows = [...document.querySelectorAll<HTMLElement>(`${sel} tbody tr`)]
    const bars = rows.flatMap((row) => {
      const bar = row.querySelector<HTMLElement>('[data-slot="table-row-tone"]')
      return bar ? [{ row: row.getBoundingClientRect(), bar: bar.getBoundingClientRect() }] : []
    })
    return {
      rows: rows.length,
      toned: bars.length,
      flush: bars.every(({ row, bar }) => Math.abs(bar.left - row.left) < 0.6),
      full: bars.every(
        ({ row, bar }) =>
          Math.abs(bar.top - row.top) < 0.6 && Math.abs(bar.bottom - row.bottom) < 0.6,
      ),
      heights: bars.map(({ row }) => Math.round(row.height)),
    }
  }, ROOT)
}

layout('row tone bar', () => {
  for (const viewport of [DESKTOP_1440, PHONE]) {
    test(`the bar is as tall as its row and flush with its start edge at ${viewport.width}`, async () => {
      const page = await open(viewport)
      const g = await read(page)
      expect(g.rows).toBe(5)
      expect(g.toned).toBe(4)
      expect(g.flush).toBe(true)
      expect(g.full).toBe(true)
      // the case is exercised: at the table tier a wrapping row is taller than a one-line row
      if (viewport.width > 600)
        expect(Math.max(...g.heights)).toBeGreaterThan(Math.min(...g.heights) + 8)
    })
  }
})
