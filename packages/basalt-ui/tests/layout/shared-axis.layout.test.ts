/**
 * Parts stacked on one time axis in real Chrome (`shared-axis-fixture.tsx`): at 1550, 800 and
 * 358 px one line under the pointer runs through every part on one pixel column, an hour's marks
 * stand on it, and event marks join and press. `AXIS_SHOTS=<dir>` also writes each width.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { linguiPlugin } from '../../../../apps/playground/scripts/lingui-bun'
import {
  BUNDLE_CSS,
  CLOSE_BUDGET_MS,
  DESKTOP_1440,
  PHONE,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

/** The fixture pads 16 px a side: the parts are 1550, 800 and 358 px wide. */
const WIDTHS = [
  { parts: 1550, viewport: { ...DESKTOP_1440, width: 1582 } },
  { parts: 800, viewport: { ...DESKTOP_1440, width: 832 } },
  { parts: 358, viewport: { ...PHONE, width: 390 } },
] as const
/** The clock, the band, the track, three lanes, seven rows. */
const PARTS = 13
/** The hour the pointer rests in, of 24. */
const HOUR_AT = 9

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'shared-axis',
    css: join(import.meta.dirname, 'shared-axis.css'),
    entry: join(import.meta.dirname, 'shared-axis-fixture.tsx'),
    plugins: [linguiPlugin, basaltSource],
    // The chart box's own sheet: what sizes it and positions the layers over it.
    sheets: [BUNDLE_CSS],
    theme: 'light',
  })
})

type Opened = Awaited<ReturnType<typeof openDocument>>

/** Where each part's line stands, in viewport px; a part with none or two reads `null`. */
const lines = (page: Opened) =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('[data-part]')].map((part) => {
      const rules = [...part.querySelectorAll('[data-slot="time-rule"]')].map(
        (el) => el.getBoundingClientRect().left + el.getBoundingClientRect().width / 2,
      )
      // A chart draws its line in its picture: the one dashed upright that is not an event's.
      for (const el of part.querySelectorAll('.basalt-chart svg *')) {
        if (!/3[ ,]+3/.test(el.getAttribute('stroke-dasharray') ?? '')) continue
        const box = el.getBoundingClientRect()
        if (box.width < 1 && box.height > 8) rules.push(box.left + box.width / 2)
      }
      return rules.length === 1 ? rules[0]! : null
    }),
  )

/** The x of the middle of `HOUR_AT`, from the small bar standing there. */
const hourX = (page: Opened) =>
  page.raw.evaluate((hour) => {
    const bar = document.querySelector(`[data-part="row"] [data-index="${hour}"]`)!
    const box = bar.getBoundingClientRect()
    return box.left + box.width / 2
  }, HOUR_AT)

async function rest(page: Opened, part: string, x: number): Promise<void> {
  const box = await page.raw.evaluate((selector) => {
    const el = document.querySelector(selector)!
    el.scrollIntoView({ block: 'center' })
    const at = el.getBoundingClientRect()
    return { top: at.top, height: at.height }
  }, part)
  await page.raw.mouse.move(x, box.top + box.height / 2)
  await page.raw.waitForTimeout(150)
}

layout('parts stacked on one time axis', () => {
  for (const { parts, viewport } of WIDTHS) {
    test(`one line runs through all parts to the pixel, ${parts} px`, async () => {
      const page = await openDocument(html, viewport)
      await page.raw.waitForSelector('[data-part="lane"] .basalt-chart svg')
      const x = await hourX(page)
      // The pointer on the clock, on the track and on a row: each writes the one cursor.
      for (const from of ['clock', 'track', 'row']) {
        await rest(page, `[data-part="${from}"]`, x + 3)
        const found = await lines(page)
        expect(found.length).toBe(PARTS)
        expect({ from, missing: found.filter((v) => v === null).length }).toEqual({
          from,
          missing: 0,
        })
        for (const [i, v] of found.entries())
          expect({ from, part: i, off: Math.abs(v! - x) <= 1 ? 0 : v! - x }).toEqual({
            from,
            part: i,
            off: 0,
          })
      }
      // A lane's block of one hour stands on the same column (hour 9 is pressed in `memory`).
      const block = await page.raw.evaluate((at) => {
        const lane = document.querySelector('[data-part="lane"]')!
        const off = [...lane.querySelectorAll('svg rect, svg path')]
          .map((el) => el.getBoundingClientRect())
          .filter((box) => box.width > 2 && box.width < 80 && box.height > 2)
          .map((box) => Math.abs(box.left + box.width / 2 - at))
        return Math.min(...off)
      }, x)
      expect(block).toBeLessThanOrEqual(1)
      const shots = process.env['AXIS_SHOTS']
      if (shots) {
        await rest(page, '[data-part="row"]', x)
        await page.raw.screenshot({ path: join(shots, `axis-${parts}.png`), fullPage: true })
      }
      await page.raw.close()
    }, 30_000)

    test(`events nearer than 20 px are one mark with their number, ${parts} px`, async () => {
      const page = await openDocument(html, viewport)
      await page.raw.waitForSelector('[data-slot="event-mark"]')
      const marks = await page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-slot="event-mark"]')].map((el) => ({
          text: el.textContent,
          tone: el.getAttribute('data-tone'),
        })),
      )
      // The lone plain event stays a rule; 3 + 1 join, in the louder tone.
      expect(marks).toEqual([
        { text: '2', tone: null },
        { text: '1', tone: 'good' },
        { text: '4', tone: 'warn' },
      ])
      await page.raw.locator('[data-slot="event-mark"]').nth(2).click()
      expect(await page.raw.locator('[data-testid="pressed"]').textContent()).toBe('Ramp, Seats')
      await page.raw.close()
    }, 30_000)
  }
})
