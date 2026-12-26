/**
 * `Page fill="last"` in real Chrome: the last block ends one gutter above the bottom of an 820 px and
 * an 1100 px window with no page scroll, follows the window back down, and in a window it does not fit
 * keeps its floor while the page scrolls.
 *
 * Self-contained like `page-fill-last`: `fixture/page-fill-last.css` is compiled with the Tailwind CLI into
 * a temp directory and `fixture/page-fill-last-fixture.tsx` is bundled in memory.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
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

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'page-fill-last',
      css: join(FIXTURE_DIR, 'page-fill-last.css'),
      entry: join(FIXTURE_DIR, 'page-fill-last-fixture.tsx'),
    }),
  )
})

layout('Page fill="last"', () => {
  for (const block of ['chart', 'section', 'built', 'live', 'built-live', 'section-built-live']) {
    test(`${block}: ends at the bottom, and scrolls only when the floor does not fit`, async () => {
      const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce', 'fine')
      await page.raw.evaluate((hash) => {
        location.hash = hash
      }, block)
      await page.raw.waitForSelector(`body[data-block="${block}"] [data-slot="card"]`)
      // The live region is in the flow where the block says so, or the case proves nothing.
      expect(await page.raw.locator('[data-chart-focus-live]').count()).toBe(
        block.endsWith('live') ? 1 : 0,
      )
      const at = async (height: number) => {
        await page.raw.setViewportSize({ width: 1440, height })
        await page.settle()
        return page.raw.evaluate(() => {
          const main = document.querySelector<HTMLElement>('[data-testid="main"]')!
          const cards = main.querySelectorAll<HTMLElement>('[data-slot="card"]')
          const card = cards[cards.length - 1]!.getBoundingClientRect()
          const inner = main.querySelector('[data-testid="canvas"], [data-slot="chart-box"]')
          return {
            gap: Math.round(window.innerHeight - card.bottom),
            overflow: main.scrollHeight - main.clientHeight,
            card: Math.round(card.height),
            inner: Math.round(inner?.getBoundingClientRect().height ?? 0),
          }
        })
      }
      const low = await at(820)
      const high = await at(1100)
      const back = await at(820)
      const short = await at(360)
      for (const m of [low, high, back]) {
        expect(m.gap).toBe(16)
        expect(m.overflow).toBe(0)
      }
      expect(high.card - low.card).toBe(280)
      expect(high.inner - low.inner).toBe(280)
      expect(back).toEqual(low)
      expect(short.card).toBeGreaterThanOrEqual(250)
      expect(short.overflow).toBeGreaterThan(0)
    })
  }
})
