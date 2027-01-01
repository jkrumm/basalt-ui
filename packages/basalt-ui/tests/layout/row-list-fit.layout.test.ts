/**
 * A card `RowList` with `bodyRows="fit"` at 320 px: every row shows its whole text, the list is as
 * tall as its rows and nothing in it scrolls. A long figure wraps beside its name, and a `bare` list
 * draws its rows alone on its host's content edge.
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

layout("a RowList with a 'fit' body at 320 px", () => {
  test('shows every word, grows with its rows and scrolls nothing', async () => {
    const documentPath = serveDocument(
      await compileFixtureDocument({
        name: 'row-list-fit',
        css: join(FIXTURE_DIR, 'row-list-flat.css'),
        entry: join(FIXTURE_DIR, 'row-list-fit-fixture.tsx'),
        sheets: [BUNDLE_CSS],
        define: DEFINE_PROCESS_ENV,
      }),
    )
    const page = await openFixture(
      EMPTY_SPEC,
      { name: 'small-phone', width: 320, height: 640 },
      documentPath,
    )
    await page.raw.waitForSelector('[data-slot="row-list-row"]')
    await page.settle()
    const got = await page.raw.evaluate(() => {
      const box = document.querySelector('[data-testid="fit"]')!
      const all = [...box.querySelectorAll<HTMLElement>('*')]
      return {
        scrollers: all.filter((el) => /auto|scroll/.test(getComputedStyle(el).overflow)).length,
        cut: [
          ...box.querySelectorAll('[data-slot="row-list-label"], [data-slot="row-list-detail"]'),
        ].filter((el) => {
          const line = el.getBoundingClientRect()
          const row = el.closest('[data-slot="row-list-row"]')!.getBoundingClientRect()
          return (
            el.scrollWidth > el.clientWidth || line.right > row.right || line.bottom > row.bottom
          )
        }).length,
        rows: [...box.querySelectorAll('[data-slot="row-list-row"]')].map(
          (row) => row.getBoundingClientRect().height,
        ),
        wide: box.scrollWidth,
      }
    })
    expect(got.scrollers).toBe(0)
    expect(got.cut).toBe(0)
    expect(got.rows).toHaveLength(8)
    expect(got.rows[0]).toBeGreaterThan(96)
    expect(got.wide).toBeLessThanOrEqual(320)
    const bare = await page.raw.evaluate(() => {
      const box = document.querySelector('[data-testid="bare"]')!
      const row = box.querySelector('[data-slot="row-list-row"]')!.getBoundingClientRect()
      const of = (slot: string) =>
        box.querySelector(`[data-slot="${slot}"]`)!.getBoundingClientRect()
      return {
        frames: box.querySelectorAll('[data-slot="card"], [data-slot="card-band"]').length,
        label: of('row-list-label').width,
        value: of('row-list-value').right - row.right,
        start: of('row-list-label').left - box.getBoundingClientRect().left,
        wide: box.scrollWidth,
      }
    })
    expect(bare.frames).toBe(0)
    // The name keeps more than half the row: the long figure wraps beside it.
    expect(bare.label).toBeGreaterThan(130)
    expect(bare.value).toBeLessThanOrEqual(0)
    expect(bare.start).toBe(12)
    expect(bare.wide).toBeLessThanOrEqual(320)
    await page.raw
      .locator('[data-testid="bare"]')
      .screenshot({ path: '/tmp/row-list-bare-14241.png' })
    await page.raw
      .locator('[data-testid="fit"]')
      .screenshot({ path: '/tmp/row-list-fit-14123.png' })
  })
})
