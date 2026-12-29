/**
 * A change mark's context menu in real Chrome (Issue 12970): the mark's own tooltip never stays or
 * opens over the menu, so one Escape closes the menu.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')

let html = ''

beforeAll(async () => {
  html = await compileFixtureDocument({
    name: 'change-mark-menu',
    css: join(FIXTURE_DIR, 'change-mark-menu.css'),
    entry: join(FIXTURE_DIR, 'change-mark-menu-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
  })
})

const TIP = '[role="tooltip"]:popover-open'
const MENU = '[role="menu"]'

layout('a change mark with a context menu', () => {
  for (const change of ['1', '2']) {
    for (const waited of [true, false]) {
      test(`one Escape closes the menu (mark ${change}, tooltip ${waited ? 'shown' : 'pending'})`, async () => {
        const page = await openDocument(html, DESKTOP_1440, { pointer: 'fine' })
        const mark = `[data-change="${change}"]`
        await page.raw.hover(mark)
        if (waited) await page.raw.waitForSelector(TIP)
        await page.raw.click(mark, { button: 'right' })
        await page.raw.waitForSelector(MENU)
        // past the tooltip's delay, with the pointer still where it was
        await page.raw.waitForTimeout(400)
        // a nudge off the menu, back onto the part of the mark it leaves uncovered
        const box = (await page.raw.locator(mark).boundingBox())!
        await page.raw.mouse.move(box.x + box.width / 2 - 2, box.y + box.height / 2 - 2)
        await page.raw.mouse.move(box.x + 2, box.y + 2)
        await page.raw.waitForTimeout(400)
        expect(await page.raw.locator(TIP).count()).toBe(0)
        await page.raw.keyboard.press('Escape')
        await page.raw.waitForSelector(MENU, { state: 'detached', timeout: 4000 })
      })
    }
  }
})
