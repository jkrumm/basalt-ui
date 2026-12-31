/**
 * The palette's tiles, row menu and foot line in real Chrome, in the dialog and in the phone sheet:
 * a grid three across the arrows walk by row, a menu on right click, long press and Shift+F10 whose
 * Escape leaves the palette open, and a foot line under the list.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')
const DESKTOP: Viewport = { name: 'expanded', width: 1440, height: 900 }
const PHONE: Viewport = { name: 'phone', width: 390, height: 844 }
const ROW = '[data-name="option-row"]'
const HIGHLIGHTED = `${ROW}[data-highlighted] [data-slot="option-label"]`

let html = ''

beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'palette-tiles',
    css: join(FIXTURE_DIR, 'palette-tiles.css'),
    entry: join(FIXTURE_DIR, 'palette-tiles-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
    theme: 'light',
  })
})

async function open(viewport: Viewport): Promise<LayoutPage> {
  const page = await openDocument(html, viewport, {
    pointer: viewport === PHONE ? 'coarse' : 'fine',
  })
  await page.raw.waitForSelector(`${ROW}[data-highlighted]`)
  await page.settle()
  return page
}

const highlighted = (page: LayoutPage): Promise<string | null> => page.raw.textContent(HIGHLIGHTED)
const ran = (page: LayoutPage): Promise<string | undefined> =>
  page.raw.evaluate(() => document.body.dataset['ran'])
const menuItems = (page: LayoutPage): Promise<string[]> =>
  page.raw.locator('[role="menuitem"]').allTextContents()
const paletteOpen = (page: LayoutPage): Promise<boolean> =>
  page.raw.locator('[data-slot="command-palette"]').isVisible()

/** The items are in the DOM a frame before the menu takes the focus; a key sent between goes to the search field. */
async function openRowMenu(page: LayoutPage): Promise<void> {
  await page.raw.keyboard.press('Shift+F10')
  await page.raw.waitForFunction(() => Boolean(document.activeElement?.closest('[role="menu"]')))
}

layout('command palette tiles, row menu and footer', () => {
  for (const viewport of [DESKTOP, PHONE]) {
    test(`tiles stand three across, icon over name, ${viewport.name}`, async () => {
      const page = await open(viewport)
      const boxes = await page.raw.evaluate(() =>
        [...document.querySelectorAll('[data-name="option-tiles"] > [data-name="option-row"]')].map(
          (tile) => {
            const icon = tile.querySelector('svg')!.getBoundingClientRect()
            const name = tile.querySelector('[data-slot="option-label"]')!.getBoundingClientRect()
            const box = tile.getBoundingClientRect()
            return { x: box.x, y: box.y, height: box.height, over: icon.bottom <= name.top }
          },
        ),
      )
      expect(boxes).toHaveLength(5)
      expect(new Set(boxes.slice(0, 3).map((box) => box.y)).size).toBe(1)
      expect(boxes[3]!.x).toBe(boxes[0]!.x)
      expect(boxes[3]!.y).toBeGreaterThan(boxes[0]!.y)
      expect(boxes.every((box) => box.over && box.height >= 44)).toBe(true)
    })

    test(`no button at rest and the footer under the list, ${viewport.name}`, async () => {
      const page = await open(viewport)
      expect(await page.raw.locator(`${ROW} button`).count()).toBe(0)
      const list = await page.box('list', '[data-name="option-list"]')
      const foot = await page.box('foot', '[data-slot="command-palette-footer"]')
      expect(foot.box.y).toBeGreaterThanOrEqual(list.box.y + list.box.height - 1)
      expect(foot.box.y + foot.box.height).toBeLessThanOrEqual(viewport.height)
    })

    test(`the arrows walk the grid and Enter opens, ${viewport.name}`, async () => {
      const page = await open(viewport)
      const press = async (key: string): Promise<string | null> => {
        await page.raw.keyboard.press(key)
        await page.settle()
        return highlighted(page)
      }
      expect(await highlighted(page)).toBe('Work')
      expect(await press('ArrowRight')).toBe('Chats')
      expect(await press('ArrowDown')).toBe('Settings')
      expect(await press('ArrowUp')).toBe('Chats')
      expect(await press('ArrowLeft')).toBe('Work')
      expect(await press('ArrowDown')).toBe('Products')
      expect(await press('ArrowDown')).toBe('Mail settings')
      await press('ArrowUp')
      await page.raw.keyboard.press('Enter')
      expect(await ran(page)).toBe('open settings')
    })

    test(`Shift+F10 opens the row's menu; Escape closes the menu alone, ${viewport.name}`, async () => {
      const page = await open(viewport)
      for (let i = 0; i < 2; i += 1) await page.raw.keyboard.press('ArrowDown')
      await page.settle()
      expect(await highlighted(page)).toBe('Mail settings')
      await openRowMenu(page)
      expect(await menuItems(page)).toEqual(['Copy link', 'Pin'])
      await page.raw.keyboard.press('Escape')
      await page.raw.waitForSelector('[role="menuitem"]', { state: 'detached' })
      expect(await paletteOpen(page)).toBe(true)
      await openRowMenu(page)
      await page.raw.keyboard.press('ArrowDown')
      await page.raw.keyboard.press('Enter')
      await page.raw.waitForSelector('[data-slot="command-palette"]', { state: 'hidden' })
      expect(await ran(page)).toMatch(/^(copy|pin) Mail settings$/)
    })
  }

  test('a right click on a row opens its actions and does not choose it', async () => {
    const page = await open(DESKTOP)
    await page.raw.click(`${ROW}:has-text("Weekly plan")`, { button: 'right' })
    await page.raw.waitForSelector('[role="menuitem"]')
    expect(await menuItems(page)).toEqual(['Copy link', 'Pin'])
    expect(await ran(page)).toBeUndefined()
    await page.raw.click('[role="menuitem"]:has-text("Pin")')
    await page.raw.waitForSelector('[data-slot="command-palette"]', { state: 'hidden' })
    expect(await ran(page)).toBe('pin Weekly plan')
  })

  test('a picture of each form', async () => {
    for (const viewport of [DESKTOP, PHONE]) {
      const page = await open(viewport)
      await page.raw.screenshot({ path: `/tmp/issue-12948-${viewport.name}.png` })
      await page.raw.click(`${ROW}:has-text("Weekly plan")`, { button: 'right' })
      await page.raw.waitForSelector('[role="menuitem"]')
      await page.settle()
      await page.raw.screenshot({ path: `/tmp/issue-12948-${viewport.name}-menu.png` })
    }
  })

  test('a long press on a row in the sheet opens its actions and does not choose it', async () => {
    const page = await open(PHONE)
    const row = (await page.raw.locator(ROW, { hasText: 'Weekly plan' }).boundingBox())!
    const cdp = await page.raw.context().newCDPSession(page.raw)
    await cdp.send('Input.dispatchTouchEvent', {
      type: 'touchStart',
      touchPoints: [{ x: row.x + 40, y: row.y + row.height / 2 }],
    })
    await page.raw.waitForSelector('[role="menuitem"]')
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    await page.settle()
    expect(await menuItems(page)).toEqual(['Copy link', 'Pin'])
    expect(await ran(page)).toBeUndefined()
    await page.raw.tap('[role="menuitem"]:has-text("Copy link")')
    await page.raw.waitForSelector('[data-slot="command-palette"]', { state: 'hidden' })
    expect(await ran(page)).toBe('copy Weekly plan')
  })
})
