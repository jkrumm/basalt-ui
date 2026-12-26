/**
 * The table toolbar's Display popover and layout switch in real Chrome at 1440x900, with the table in
 * the middle of a page that scrolls (Issue 7286): opening Display anchors its popup below the trigger
 * and moves nothing (the page's scroll, the table's box); each switch item has a tooltip naming its
 * layout when hovered. A column header's menu opens below its trigger by the same rule, from a click
 * and from a right click (Issue 7687).
 *
 * Self-contained like `table-toolbar`: the fixture CSS is compiled with the Tailwind CLI into a temp
 * directory, the tier sheet `src/table/table.css` is inlined beside it, and the fixture bundles in
 * memory.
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
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = import.meta.dirname
const EMPTY_SPEC = { sections: [] } as FixtureSpec
const LAPTOP_900: Viewport = { ...DESKTOP_1440, name: 'desktop 1440x900', height: 900 }
const TABLE = '[data-testid="td-table"]'
const TOOLBAR = `${TABLE} [data-slot="table-toolbar"]`

let documentPath = ''

beforeAll(async () => {
  documentPath = serveDocument(
    await compileFixtureDocument({
      name: 'table-display',
      css: join(FIXTURE_DIR, 'table-display.css'),
      entry: join(FIXTURE_DIR, 'table-display-fixture.tsx'),
      sheets: [join(import.meta.dirname, '..', '..', 'src', 'table', 'table.css')],
    }),
  )
})

/** The page with the toolbar's vertical middle `at` (a fraction of the window's height) down the window. */
async function open(at: number): Promise<LayoutPage> {
  const page = await openFixture(EMPTY_SPEC, LAPTOP_900, documentPath, 'reduce', 'fine')
  await page.raw.waitForSelector(`${TOOLBAR} input[type="search"]`)
  await page.raw.evaluate(
    ([sel, frac]) => {
      const el = document.querySelector<HTMLElement>(sel as string)!
      const r = el.getBoundingClientRect()
      window.scrollBy(0, r.top - window.innerHeight * (frac as number))
    },
    [TOOLBAR, at],
  )
  await page.settle()
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  await page.settle()
  return page
}

type Rect = { top: number; bottom: number; height: number }

const rectOf = (page: LayoutPage, selector: string): Promise<Rect | null> =>
  page.raw.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel)
    if (el === null) return null
    const { top, bottom, height } = el.getBoundingClientRect()
    return { top, bottom, height }
  }, selector)

const scrollOf = (page: LayoutPage): Promise<{ x: number; y: number }> =>
  page.raw.evaluate(() => ({ x: window.scrollX, y: window.scrollY }))

/** Opens Display and reads the popup against the trigger, the page's scroll and the table's box. */
async function openDisplay(at: number) {
  const page = await open(at)
  const trigger = page.raw.locator(TOOLBAR).getByRole('button', { name: /^Display/ })
  const triggerBox = (await trigger.boundingBox())!
  const before = { table: await rectOf(page, TABLE), scroll: await scrollOf(page) }
  await trigger.click()
  await page.raw.waitForSelector('[data-slot="popover-content"]')
  await page.settle()
  await page.raw.evaluate(() => new Promise((done) => requestAnimationFrame(() => done(null))))
  const popup = (await rectOf(page, '[data-slot="popover-content"]'))!
  const side = await page.raw.getAttribute('[data-slot="popover-content"]', 'data-side')
  return {
    triggerBottom: triggerBox.y + triggerBox.height,
    popup,
    side,
    tableMoved: JSON.stringify(await rectOf(page, TABLE)) !== JSON.stringify(before.table),
    scrolled: JSON.stringify(await scrollOf(page)) !== JSON.stringify(before.scroll),
  }
}

layout('table Display and layout switch', () => {
  // The first row is the table in the middle of the window; the second leaves less room under the
  // trigger than the whole popup needs but more than the least one: it scrolls in place.
  for (const at of [0.5, 0.68]) {
    test(`Display at ${at * 100}% of the window opens below its trigger and moves neither the page nor the table`, async () => {
      const opened = await openDisplay(at)
      expect(opened.side).toBe('bottom')
      expect(opened.popup.top).toBeGreaterThanOrEqual(opened.triggerBottom)
      expect(opened.popup.bottom).toBeLessThanOrEqual(900)
      expect(opened.tableMoved).toBe(false)
      expect(opened.scrolled).toBe(false)
    })
  }

  test('Display flips above its trigger only when almost no room is left below it', async () => {
    const opened = await openDisplay(0.85)
    expect(opened.side).toBe('top')
    expect(opened.popup.bottom).toBeLessThanOrEqual(opened.triggerBottom)
    expect(opened.tableMoved).toBe(false)
    expect(opened.scrolled).toBe(false)
  })

  // The table's middle leaves the column menu less than its own height below the header.
  for (const [opens, button] of [
    ['a click', 'left'],
    ['a right click', 'right'],
  ] as const) {
    test(`a column menu from ${opens} opens below its header in the room left there`, async () => {
      const page = await open(0.62)
      const trigger = page.raw.locator(`${TABLE} [data-column-menu]`).filter({ hasText: 'Amount' })
      const box = (await trigger.boundingBox())!
      await trigger.click({ button })
      const menu = '[data-slot="menu-content"]'
      await page.raw.waitForSelector(menu)
      await page.settle()
      const popup = (await rectOf(page, menu))!
      const content = await page.raw.evaluate(
        (sel) => document.querySelector(sel)!.scrollHeight,
        menu,
      )
      // The case under test: the whole menu is taller than the room below the header.
      expect(content).toBeGreaterThan(900 - (box.y + box.height))
      expect(await page.raw.getAttribute(menu, 'data-side')).toBe('bottom')
      expect(popup.top).toBeGreaterThanOrEqual(box.y + box.height)
      expect(popup.bottom).toBeLessThanOrEqual(900)
    })
  }

  // A right click opens the menu without its trigger's event, so it measures the room on its own.
  for (const [opens, button] of [
    ['a click', 'left'],
    ['a right click', 'right'],
  ] as const) {
    test(`a column menu from ${opens} flips above its header when almost no room is left below`, async () => {
      const page = await open(0.82)
      const trigger = page.raw.locator(`${TABLE} [data-column-menu]`).filter({ hasText: 'Amount' })
      const box = (await trigger.boundingBox())!
      expect(900 - (box.y + box.height)).toBeLessThan(192)
      await trigger.click({ button })
      const menu = '[data-slot="menu-content"]'
      await page.raw.waitForSelector(menu)
      await page.settle()
      expect(await page.raw.getAttribute(menu, 'data-side')).toBe('top')
      expect((await rectOf(page, menu))!.bottom).toBeLessThanOrEqual(box.y)
    })
  }

  test('each layout switch item names its layout in a tooltip on hover', async () => {
    const page = await open(0.5)
    const group = `${TOOLBAR} [data-slot="table-layout-toggle"]`
    for (const name of ['Table', 'Board', 'Gallery']) {
      await page.raw.hover(`${group} button[aria-label="${name}"]`)
      await page.raw.waitForSelector('[role="tooltip"]')
      expect(await page.raw.textContent('[role="tooltip"]')).toBe(name)
      await page.raw.mouse.move(0, 0)
      await page.raw.waitForSelector('[role="tooltip"]', { state: 'detached' })
    }
  })
})
