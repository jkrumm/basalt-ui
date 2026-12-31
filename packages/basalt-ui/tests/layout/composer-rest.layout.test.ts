/**
 * A collapsing `Composer` at phone and desktop width in real Chrome: 48 px on one line at rest, open
 * on focus, the draft kept when the focus leaves, the model menu inside a screen with the keyboard
 * up. `COMPOSER_SHOTS=<dir>` also writes the states.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import { linguiPlugin } from '../../../../apps/playground/scripts/lingui-bun'
import {
  CLOSE_BUDGET_MS,
  PHONE,
  basaltSource,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'
import type { LayoutPage } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const DESKTOP = { name: 'desktop', width: 1280, height: 800 }
const BOX = '[data-slot="composer"]:has(textarea[aria-label="Message"])'
const AREA = 'textarea[aria-label="Message"]'

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'composer-mention',
    css: join(import.meta.dirname, 'composer-mention.css'),
    entry: join(import.meta.dirname, 'composer-rest-fixture.tsx'),
    plugins: [linguiPlugin, basaltSource],
    theme: 'light',
  })
})

const height = async (page: LayoutPage): Promise<number> =>
  (await page.raw.locator(BOX).boundingBox())!.height

const overflow = (page: LayoutPage): Promise<number> =>
  page.raw.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

async function shoot(page: LayoutPage, name: string): Promise<void> {
  const dir = process.env['COMPOSER_SHOTS']
  if (dir !== undefined)
    await page.raw.screenshot({ path: `${dir}/${name}.png`, animations: 'disabled' })
}

async function open(viewport: typeof PHONE, coarse: boolean): Promise<LayoutPage> {
  const page = await openDocument(html, viewport, coarse ? { pointer: 'coarse' } : {})
  await page.raw.waitForSelector(AREA)
  return page
}

layout('composer at rest', () => {
  for (const [name, viewport, coarse] of [
    ['phone', PHONE, true],
    ['desktop', DESKTOP, false],
  ] as const) {
    test(`${name}: one line of 48 px, opens on focus, keeps the draft, folds when empty`, async () => {
      const page = await open(viewport, coarse)
      const { raw } = page
      expect(await height(page)).toBe(48)
      expect(await overflow(page)).toBe(0)
      await shoot(page, `${name}-rest`)
      await raw.click(AREA)
      expect(await height(page)).toBeGreaterThan(100)
      await raw.keyboard.type('Why did the build wait?')
      await raw.click('[data-testid="elsewhere"]')
      expect(await raw.inputValue(AREA)).toBe('Why did the build wait?')
      expect(await height(page)).toBeGreaterThan(100)
      await shoot(page, `${name}-open`)
      await raw.fill(AREA, '')
      await raw.click('[data-testid="elsewhere"]')
      expect(await height(page)).toBe(48)
      expect(await overflow(page)).toBe(0)
    })
  }

  test('a touch tablet: a tap off the line reaches the folded text box', async () => {
    const page = await open({ name: 'tablet', width: 800, height: 1280 }, true)
    const { raw } = page
    const line = (await raw.locator(AREA).boundingBox())!
    expect(line.height).toBeGreaterThanOrEqual(44)
    const x = line.x + line.width / 2
    for (const off of [-20, 20]) {
      await raw.touchscreen.tap(x, line.y + line.height / 2 + off)
      expect(await raw.locator(AREA).evaluate((el) => el === document.activeElement)).toBe(true)
      await raw.click('[data-testid="elsewhere"]')
    }
  })

  test('one touch tap over the focused empty box reaches its button', async () => {
    const page = await open(PHONE, true)
    const { raw } = page
    const above = raw.locator('[data-testid="above"]')
    await raw.locator(AREA).tap()
    expect(await height(page)).toBeGreaterThan(100)
    await above.tap()
    expect(await above.textContent()).toBe('Tapped 1')
    expect(await height(page)).toBe(48)
  })

  test('a key ends a press no click followed, so the focus it moves folds the box', async () => {
    const page = await open(PHONE, true)
    const { raw } = page
    await raw.locator(AREA).tap()
    await raw.locator('[data-testid="above"]').dispatchEvent('pointerdown')
    await raw.keyboard.press('Shift+Tab')
    expect(await height(page)).toBe(48)
  })

  test('the model menu fits a phone with its keyboard up', async () => {
    const page = await open(PHONE, true)
    const { raw } = page
    await raw.setViewportSize({ width: PHONE.width, height: 420 })
    await raw.click(AREA)
    await raw.locator(BOX).getByRole('button', { name: 'Model: Opus, medium' }).click()
    const menu = raw.getByRole('menu')
    await menu.waitFor()
    await raw.waitForTimeout(400)
    const box = (await menu.boundingBox())!
    expect(box.x).toBeGreaterThanOrEqual(0)
    expect(box.x + box.width).toBeLessThanOrEqual(PHONE.width)
    expect(await overflow(page)).toBe(0)
    await shoot(page, 'phone-menu')
  })

  test('the model menu on a desktop', async () => {
    const page = await open(DESKTOP, false)
    await page.raw.locator(BOX).getByRole('button', { name: 'Model: Opus, medium' }).click()
    await page.raw.getByRole('menu').waitFor()
    await page.raw.waitForTimeout(400)
    await shoot(page, 'desktop-menu')
  })
})
