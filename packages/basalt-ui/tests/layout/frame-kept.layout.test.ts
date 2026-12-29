/**
 * Kept data in a frame head, in real Chrome at 1440 and 390: a stale card with an age and a cause is
 * as tall as the ready one, the note stays on the title's row inside the card, and a press shows the
 * whole cause. happy-dom has no geometry and no popover.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { FixtureSpec } from './fixture/spec'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  PHONE,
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
      name: 'frame-kept',
      css: join(FIXTURE_DIR, 'frame-kept.css'),
      entry: join(FIXTURE_DIR, 'frame-kept-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

layout('kept data in a frame head', () => {
  for (const viewport of [DESKTOP_1440, PHONE]) {
    test(`one height with ready, the note inside its title row (${viewport.width})`, async () => {
      const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce')
      await page.raw.waitForSelector('[data-slot="card-kept"]')
      await page.settle()
      for (const frame of ['panel', 'stat', 'chart']) {
        const measure = await page.raw.evaluate((name) => {
          const card = (state: string) =>
            document.querySelector(`[data-testid="${name}-${state}"]`)!
          const stale = card('stale')
          const note = stale.querySelector('[data-slot="card-kept"]')!.getBoundingClientRect()
          const outer = stale.getBoundingClientRect()
          return {
            ready: card('ready').getBoundingClientRect().height,
            stale: outer.height,
            noteHeight: note.height,
            inside: note.left >= outer.left && note.right <= outer.right,
            // The note gives way first: a short title is never cut for the cause.
            titleCut:
              stale.querySelector('h3')!.scrollWidth > stale.querySelector('h3')!.clientWidth,
          }
        }, frame)
        expect(measure.stale).toBe(measure.ready)
        expect(measure.noteHeight).toBeLessThanOrEqual(20)
        expect(measure.inside).toBe(true)
        expect(measure.titleCut).toBe(false)
      }
      await page.raw.click('[data-testid="panel-stale"] [data-slot="card-kept"] button')
      await page.raw.waitForSelector('[data-slot="card-kept"] [popover]:popover-open')
    })
  }
})
