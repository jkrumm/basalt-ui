/**
 * A row's sign as a button (`signAct`), rail and flat: 44 px under a finger without covering the
 * row's name, the sign's place under a mouse, and a press by pointer or key that follows no link.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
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
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'sign-act',
      css: join(import.meta.dirname, 'sign-act.css'),
      entry: join(import.meta.dirname, 'fixture', 'sign-act-fixture.tsx'),
      sheets: [BUNDLE_CSS],
      define: DEFINE_PROCESS_ENV,
    }),
  )
})

async function open(pointer: 'fine' | 'coarse'): Promise<LayoutPage> {
  const page = await openFixture(
    { sections: [] } as FixtureSpec,
    { name: 'phone', width: 390, height: 600 },
    documentPath,
    'reduce',
    pointer,
  )
  await page.raw.waitForSelector('[data-slot="row-list-sign-act"]')
  await page.settle()
  return page
}

/** Each sign button's box, the left edge of its row's name, and where its glyph's centre stands. */
const measure = (page: LayoutPage) =>
  page.raw.evaluate(() =>
    [...document.querySelectorAll('button[data-slot$="sign-act"]')].map((button) => {
      const row = button.closest('[data-rail-list-item], [data-slot="row-list-line"]')!
      const name = document.getElementById(button.getAttribute('aria-labelledby')!.split(' ')[1]!)!
      const box = button.getBoundingClientRect()
      const glyph = button.querySelector('svg')!.getBoundingClientRect()
      const words = name.getBoundingClientRect()
      return {
        width: box.width,
        height: box.height,
        overName: Math.max(0, box.right - words.left),
        offLine: Math.abs(glyph.top + glyph.height / 2 - (words.top + words.height / 2)),
        inRow: box.bottom <= row.getBoundingClientRect().bottom + 0.5,
      }
    }),
  )

layout('a sign button', () => {
  test('is 44 px under a finger and stays off the name', async () => {
    const page = await open('coarse')
    const got = await measure(page)
    expect(got).toHaveLength(3)
    for (const one of got) {
      expect(one.width).toBeGreaterThanOrEqual(44)
      expect(one.height).toBeGreaterThanOrEqual(44)
      expect(one.overName).toBeLessThanOrEqual(0.5)
      expect(one.inRow).toBe(true)
    }
    // The flat sign stands beside the middle of the row, the rail's on its title line.
    for (const one of got.slice(0, 2)) expect(one.offLine).toBeLessThanOrEqual(1.5)
    await page.raw.screenshot({ path: '/tmp/sign-act-coarse.png' })
  })

  test('runs its act by click, Enter and Space and follows nothing', async () => {
    const page = await open('fine')
    for (const one of await measure(page)) expect(one.offLine).toBeLessThanOrEqual(1.5)
    const buttons = page.raw.locator('button[data-slot$="sign-act"]')
    for (const button of await buttons.all()) {
      await button.click()
      await button.press('Enter')
      await button.press('Space')
    }
    const log = await page.raw.evaluate(() => (window as unknown as { log: string[] }).log)
    expect(log).toEqual(['rail', 'rail-say', 'flat'].flatMap((id) => [id, id, id]))
    await page.raw.screenshot({ path: '/tmp/sign-act-fine.png' })
  })
})
