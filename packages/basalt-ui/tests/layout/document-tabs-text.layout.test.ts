/**
 * `DocumentTabs` on the playground's `/kit/tree` page at 1280 px with a mouse: a tab's label is drawn
 * at the text step of the tree rows beside it, and the strip is one band no taller than 36 px with a
 * hairline under it (a touch pointer draws 44 px tabs: `touch-floor.layout`). Asserted in real Chrome because happy-dom has no computed style.
 *
 * It serves `apps/playground/dist`, which `make check` and CI build before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

let server: PlaygroundServer | undefined

beforeAll(() => {
  if (ready) server = servePlayground('document-tabs-text')
}, BUILD_BUDGET_MS)

afterAll(() => server?.stop())

layout('DocumentTabs beside a Tree at 1280', () => {
  test('a tab label is at the tree row text step and the strip is a band of at most 36 px', async () => {
    const page = await openDocument(
      '<!doctype html><html><body></body></html>',
      { name: 'desktop', width: 1280, height: 800 },
      { pointer: 'fine' },
    )
    await page.raw.goto(new URL('/kit/tree', server!.url).href)
    await page.raw.waitForSelector('[role="treeitem"]')
    await page.raw.evaluate(() => localStorage.clear())
    // Two files open two tabs; a file row is a tree item that does not expand.
    const files = page.raw.locator('[role="treeitem"]:not([aria-expanded])')
    for (const index of [0, 1]) {
      const row = files.nth(index)
      const name = await row.getAttribute('aria-label')
      await row.click()
      // The engine moves DOM focus after a short poll: Enter acts on the focused row.
      await page.raw.waitForFunction(
        (n) => document.activeElement?.getAttribute('aria-label') === n,
        name,
        { timeout: 3000 },
      )
      await page.raw.keyboard.press('Enter')
      await page.settle()
    }
    await page.raw.waitForSelector('[data-slot="document-tabs"] [role="tab"]')
    await page.settle()
    const read = await page.raw.evaluate(() => {
      const strip = document.querySelector<HTMLElement>('[data-slot="document-tabs"]')!
      const tabs = [...strip.querySelectorAll<HTMLElement>('[role="tab"]')]
      const active = tabs.find((tab) => tab.getAttribute('aria-selected') === 'true')!
      const rest = tabs.find((tab) => tab !== active)!
      const rule = getComputedStyle(strip)
      return {
        tabs: tabs.length,
        tab: getComputedStyle(active.querySelector('span')!).fontSize,
        row: getComputedStyle(document.querySelector('[role="treeitem"] [data-tree="name"]')!)
          .fontSize,
        strip: strip.getBoundingClientRect().height,
        rule: rule.borderBottomWidth,
        ruleStyle: rule.borderBottomStyle,
        active: getComputedStyle(active).fontWeight,
        rest: getComputedStyle(rest).fontWeight,
      }
    })
    expect(read.tabs).toBeGreaterThanOrEqual(2)
    expect(read.tab).toBe(read.row)
    expect(read.strip).toBeLessThanOrEqual(36)
    expect(read.rule).toBe('1px')
    expect(read.ruleStyle).toBe('solid')
    expect(Number(read.active)).toBeGreaterThan(Number(read.rest))
  })
})
