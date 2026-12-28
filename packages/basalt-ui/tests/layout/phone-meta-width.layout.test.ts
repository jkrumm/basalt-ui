/**
 * The first meta value of a phone card keeps a readable width when its text is long and the answer is a meter:
 * the second meta reserves less beside it (the prospects list at 390 px).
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
      name: 'phone-meta-width',
      css: join(FIXTURE_DIR, 'phone-meta-width.css'),
      entry: join(FIXTURE_DIR, 'phone-meta-width-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css'), BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, PHONE, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector('[data-testid="pmw"] tbody tr')
  await page.settle()
  return page
}

layout('phone card meta at 390', () => {
  for (const table of ['pmw', 'pmw-icon']) {
    test(`${table}: the first meta value keeps a width above 0 when its text is long`, async () => {
      const page = await open()
      const m = await page.raw.evaluate((id) => {
        const row = document.querySelector(`[data-testid="${id}"] tbody tr`)!
        const box = (sel: string) => row.querySelector(sel)!.getBoundingClientRect()
        return {
          meta1: box("[data-phone-meta='1']").width,
          meta2: box("[data-phone-meta='2']").width,
          value: box('[data-phone-value]').width,
          word: box(
            "[data-phone-meta='2'] :is([data-slot='status'], [data-slot='table-status']) > span",
          ).width,
          tracks: getComputedStyle(row).gridTemplateColumns,
          rowRight: row.getBoundingClientRect().right,
          kebabRight: box("[data-kind='actions']").right,
        }
      }, table)
      expect(m.meta1, m.tracks).toBeGreaterThanOrEqual(40)
      // the status word truncates in its cell; it is not replaced whole by an ellipsis
      expect(m.word, m.tracks).toBeGreaterThanOrEqual(16)
      expect(m.word, m.tracks).toBeLessThan(m.meta2)
      expect(m.kebabRight, m.tracks).toBeLessThanOrEqual(m.rowRight + 0.5)
    })
  }
})
