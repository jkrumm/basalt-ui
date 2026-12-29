/**
 * A page head (`PageSummary size="page"`) over a `PageBar` of link tabs, in real Chrome: the strip
 * scrolls inside the page and shows its open link, the bar's `h1` leads the head's `h2`, the rule keeps
 * to the content's width with the open tab's underline on it, and the room under it does not follow
 * the gutter.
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

async function measure(viewport: typeof PHONE, wrapped: boolean) {
  const page = await openFixture(EMPTY_SPEC, viewport, documentPath, 'reduce')
  if (wrapped) {
    await page.raw.evaluate(() => {
      location.hash = 'wrapped'
    })
    await page.raw.waitForSelector('[data-slot="page-main"] > div > [data-slot="page-bar"]')
  }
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
    const summary = one('[data-slot="page-summary"]')
    return {
      pageOverflow: main.scrollWidth - main.clientWidth,
      stripOverflow: list.scrollWidth - list.clientWidth,
      openShown: open.left >= view.left - 0.5 && open.right <= view.right + 0.5,
      headings: [...document.querySelectorAll('main h1, main h2')].map((node) => node.tagName),
      room: one('[data-testid="first"]').top - bar.bottom,
      ruleLeft: bar.left - summary.left,
      ruleWidth: bar.width - summary.width,
      underline: bar.bottom - 1 - open.bottom,
    }
  })
}

layout('a page head over a PageBar of link tabs', () => {
  for (const wrapped of [false, true]) {
    test(`${wrapped ? 'wrapped' : 'direct'}: scrolls the strip, orders the headings, keeps one room`, async () => {
      const phone = await measure(PHONE, wrapped)
      const desktop = await measure(DESKTOP_1440, wrapped)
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
  }
})
