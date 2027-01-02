/**
 * At 320 and 390 px, light and dark: a one-row `fit` `RowList` is as tall as its row, three tiles
 * with short figures stand in one even row and cut none, and three with long ones stand one under
 * the other. At 496 px the figures are larger and no row cuts one.
 */
import { afterAll, describe, expect, test } from 'bun:test'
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

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

layout("a 'fit' RowList and three tiles on a phone", () => {
  for (const theme of ['light', 'dark'] as const) {
    // 496 px leaves the groups the 480 px where a figure takes the display size.
    for (const width of [320, 390, 496]) {
      test(`${width} px, ${theme}`, async () => {
        const documentPath = serveDocument(
          await compileFixtureDocument({
            name: 'fit-tiles',
            css: join(FIXTURE_DIR, 'fit-tiles.css'),
            entry: join(FIXTURE_DIR, 'fit-tiles-fixture.tsx'),
            sheets: [BUNDLE_CSS],
            define: DEFINE_PROCESS_ENV,
            theme,
          }),
        )
        const page = await openFixture(
          EMPTY_SPEC,
          { name: 'phone', width, height: 700 },
          documentPath,
        )
        await page.raw.waitForSelector('[data-slot="row-list-row"]')
        await page.settle()
        const got = await page.raw.evaluate(() => {
          const rect = (el: Element) => el.getBoundingClientRect()
          const of = (id: string) => document.querySelector(`[data-testid="${id}"]`)!
          const tiles = (id: string) => [...of(id).querySelectorAll('[data-slot="stat-cell"]')]
          return {
            list: rect(of('list')).height,
            row: rect(of('list').querySelector('[data-slot="row-list-row"]')!).height,
            short: tiles('short').map((el) => ({ top: rect(el).top, width: rect(el).width })),
            long: tiles('long').map((el) => ({ top: rect(el).top, width: rect(el).width })),
            cut: [...document.querySelectorAll('[data-basalt-figure]')].filter(
              (el) => el.scrollWidth > el.clientWidth,
            ).length,
            wide: document.documentElement.scrollWidth,
          }
        })
        await page.raw.screenshot({ path: `/tmp/fit-tiles-${width}-${theme}.png`, fullPage: true })
        expect(got.list).toBe(got.row)
        expect(new Set(got.short.map((tile) => tile.top)).size).toBe(1)
        expect(new Set(got.short.map((tile) => Math.round(tile.width))).size).toBe(1)
        expect(new Set(got.long.map((tile) => tile.top)).size).toBe(3)
        expect(new Set(got.long.map((tile) => Math.round(tile.width))).size).toBe(1)
        expect(got.cut).toBe(0)
        expect(got.wide).toBeLessThanOrEqual(width)
      })
    }
  }
})
