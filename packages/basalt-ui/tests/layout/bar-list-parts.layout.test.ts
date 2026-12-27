/**
 * `BarList` part sentences in a real browser (Issue 12295): the clipped 8 px track still takes a
 * pointer on one part, Left and Right reach each part of a focused row, and showing a sentence moves
 * nothing, since its line is reserved for the longest one.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import { WIDE } from '../browser/shared'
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

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'bar-list-parts',
      css: join(FIXTURE_DIR, 'bar-list-parts.css'),
      entry: join(FIXTURE_DIR, 'bar-list-parts-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openFixture(
    { sections: [] } as FixtureSpec,
    viewport,
    documentPath,
    'reduce',
    'fine',
  )
  await page.raw.waitForSelector('[data-slot="bar-list-row"]')
  await page.settle()
  return page
}

const measure = (page: LayoutPage): Promise<{ card: number; shown: string }> =>
  page.raw.evaluate(() => ({
    card: document.querySelector('[data-slot="bar-list"]')!.getBoundingClientRect().height,
    shown:
      document.querySelector('[data-slot="bar-list-part-detail"] [data-shown]')?.textContent ?? '',
  }))

layout('a part of a stacked row prints its sentence', () => {
  for (const viewport of [WIDE, PHONE]) {
    test(`by pointer and by key, moving nothing (${viewport.width})`, async () => {
      const page = await open(viewport)
      const rest = await measure(page)
      expect(rest.shown).toBe('')

      await page.raw.hover('[data-slot="bar-list-segment"][data-series="b"]')
      await page.settle()
      const hovered = await measure(page)
      expect(hovered.shown).toStartWith('Thirty files wait')
      expect(hovered.card).toBe(rest.card)

      await page.raw.mouse.move(0, 0)
      await page.settle()
      expect((await measure(page)).shown).toBe('')

      await page.raw.keyboard.press('Tab')
      await page.raw.keyboard.press('ArrowRight')
      await page.settle()
      const stepped = await measure(page)
      expect(stepped.shown).toBe('All finished before noon.')
      expect(stepped.card).toBe(rest.card)
      await page.raw.keyboard.press('ArrowRight')
      await page.settle()
      expect((await measure(page)).shown).toStartWith('Thirty files wait')
      if (process.env['PICTURE'])
        await page.raw.screenshot({
          path: `${process.env['PICTURE']}-${viewport.width}.png`,
          clip: { x: 0, y: 0, width: Math.min(viewport.width, 480), height: 320 },
        })
    })
  }
})
