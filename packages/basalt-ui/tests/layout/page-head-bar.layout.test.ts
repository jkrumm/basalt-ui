/**
 * A page head (`PageSummary size="page"`) over a `PageBar` of link tabs, in real Chrome: the strip
 * scrolls inside the page and shows its open link, the bar's `h1` leads the head's `h2`, the rule keeps
 * to the content's width with the open tab's underline on it, and the room under it does not follow
 * the gutter. The same holds with the summary in the app's own box and under an app's own head with
 * `underHead`; a link's `hint` shows on hover and keyboard focus.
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

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const EMPTY_SPEC = { sections: [] } as FixtureSpec

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'page-head-bar',
      css: join(FIXTURE_DIR, 'page-head-bar.css'),
      entry: join(FIXTURE_DIR, 'page-head-bar-fixture.tsx'),
    }),
  )
})

const FORMS = {
  direct: '[data-slot="page-summary"]',
  wrapped: '[data-slot="page-main"] > div > [data-slot="page-bar"]',
  boxed: '[data-testid="head"] > [data-slot="page-summary"]',
  own: '[data-testid="head"] > h2',
} as const

async function measure(viewport: typeof PHONE, form: keyof typeof FORMS, search = false) {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce')
  if (form !== 'direct' || search) {
    await page.raw.evaluate(
      (hash) => {
        location.hash = hash
      },
      search ? `${form}-search` : form,
    )
  }
  if (search)
    await page.raw.waitForSelector('[data-slot="page-bar-search-line"]', { state: 'attached' })
  await page.raw.waitForSelector(FORMS[form])
  await page.raw.waitForSelector('[data-slot="page-bar"]')
  await page.settle()
  return page.raw.evaluate(() => {
    const one = (selector: string): DOMRect =>
      document.querySelector(selector)!.getBoundingClientRect()
    const main = document.querySelector('main')!
    const list = document.querySelector('[data-slot="tabs-list"]')!
    const bar = one('[data-slot="page-bar"]')
    const open = one('[data-slot="tabs-list"] [aria-current="page"]')
    const view = list.getBoundingClientRect()
    const summary = one('[data-testid="head"], [data-slot="page-summary"]')
    return {
      pageOverflow: main.scrollWidth - main.clientWidth,
      stripOverflow: list.scrollWidth - list.clientWidth,
      openShown: open.left >= view.left - 0.5 && open.right <= view.right + 0.5,
      headings: [...document.querySelectorAll('main h1, main h2')].map((node) => node.tagName),
      room: one('[data-testid="first"]').top - bar.bottom,
      ruleLeft: bar.left - summary.left,
      ruleWidth: bar.width - summary.width,
      underline: bar.bottom - 1 - open.bottom,
      // The search line's field, shown below the wide tier only.
      field: [...document.querySelectorAll('[data-slot="page-bar-search-line"] input')].map(
        (input) => {
          const box = input.getBoundingClientRect()
          return {
            shown: box.height > 0,
            above: box.top - bar.bottom,
            below: one('[data-testid="first"]').top - box.bottom,
          }
        },
      )[0],
    }
  })
}

layout('a page head over a PageBar of link tabs', () => {
  test('a link with a hint shows it on keyboard focus and on hover', async () => {
    const page = await openFixture(EMPTY_SPEC, DESKTOP_1440, documentPath, 'reduce')
    const tip = page.raw.locator('[data-name="tooltip"]')
    const first = page.raw.locator('[data-slot="tabs-list"] a').first()
    await first.hover()
    await tip.waitFor()
    expect(await tip.textContent()).toBe('What has arrived and nobody has read.')
    await page.raw.mouse.move(0, 0)
    await tip.waitFor({ state: 'detached' })
    for (let i = 0; i < 40; i += 1) {
      await page.raw.keyboard.press('Tab')
      if (await first.evaluate((node) => node === document.activeElement)) break
    }
    await tip.waitFor()
    expect(await tip.textContent()).toBe('What has arrived and nobody has read.')
  })

  for (const form of ['direct', 'wrapped', 'boxed', 'own'] as const) {
    test(`${form}: scrolls the strip, orders the headings, keeps one room`, async () => {
      const phone = await measure(PHONE, form)
      const desktop = await measure(DESKTOP_1440, form)
      for (const m of [phone, desktop]) {
        expect(m.pageOverflow).toBe(0)
        expect(m.openShown).toBe(true)
        expect(m.headings).toEqual(['H1', 'H2'])
        expect(Math.abs(m.ruleLeft)).toBeLessThanOrEqual(0.5)
        expect(Math.abs(m.ruleWidth)).toBeLessThanOrEqual(0.5)
        expect(Math.abs(m.underline)).toBeLessThanOrEqual(0.5)
      }
      expect(phone.stripOverflow).toBeGreaterThan(0)
      expect(phone.room).toBe(16)
      expect(desktop.room).toBe(16)
    })

    test(`${form}: keeps as much room under the phone's search field as above it`, async () => {
      const phone = await measure(PHONE, form, true)
      const desktop = await measure(DESKTOP_1440, form, true)
      expect(phone.field).toEqual({ shown: true, above: 16, below: 16 })
      expect(desktop.field?.shown).toBe(false)
      expect(desktop.room).toBe(16)
    })
  }
})
