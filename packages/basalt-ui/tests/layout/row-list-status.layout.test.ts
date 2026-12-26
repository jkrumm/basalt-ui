/**
 * The `status` of all rows of a `RowList` starts at one x, whatever the width of the figure beside it.
 * Reuses the `lists-focus-gap` stylesheet.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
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

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'row-list-status',
      css: join(FIXTURE_DIR, 'lists-focus-gap.css'),
      entry: join(FIXTURE_DIR, 'row-list-status-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="targets"] [data-slot="row-list-row"]')
  await page.settle()
  return page
}

/** The left edge of every status and the right edge of every row's figure in one list. */
const edges = (page: LayoutPage, list: string) =>
  page.raw.evaluate((id) => {
    const rows = [...document.querySelectorAll(`[data-testid="${id}"] [data-slot="row-list-row"]`)]
    const box = (row: Element, selector: string) =>
      row.querySelector(selector)?.getBoundingClientRect()
    return {
      status: rows.flatMap((row) => box(row, '[data-slot="status"]')?.left ?? []),
      figure: rows.flatMap(
        (row) =>
          box(row, '[data-slot="row-list-value"], [data-slot="row-list-value-detail"]')?.right ??
          [],
      ),
      height: rows.map((row) => row.getBoundingClientRect().height),
    }
  }, list)

const spread = (values: readonly number[]): number => Math.max(...values) - Math.min(...values)

const WIDE: Viewport = { name: 'wide', width: 1800, height: 1000 }

layout('a row list draws its status column at one x', () => {
  for (const [viewport, scheme] of [
    [PHONE, 'light'],
    [PHONE, 'dark'],
    [WIDE, 'light'],
    [WIDE, 'dark'],
  ] as const) {
    for (const [list, statuses] of [
      ['plain', 2],
      ['targets', 3],
    ] as const) {
      test(`${list} rows at ${viewport.width}, ${scheme}`, async () => {
        const page = await open(viewport)
        await page.raw.evaluate(
          (theme) => document.documentElement.setAttribute('data-theme', theme),
          scheme,
        )
        await page.settle()
        const { status, figure, height } = await edges(page, list)
        expect(status).toHaveLength(statuses)
        expect(figure.length).toBeGreaterThan(1)
        expect(height.length).toBeGreaterThan(1)
        expect(spread(status)).toBeLessThan(0.5)
        expect(spread(figure)).toBeLessThan(0.5)
        expect(spread(height)).toBeLessThan(0.5)
      })
    }
  }
})
