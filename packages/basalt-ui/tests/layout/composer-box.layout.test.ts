/**
 * `Composer` at phone width in real Chrome: the draft out and in over a chat switch, a dead key as Chrome
 * composes it, pasted and dropped pictures, the refusal of a file over the limit, a chip taken off by
 * keyboard, and nothing wider than the screen. `COMPOSER_SHOTS=<dir>` also writes the box in both
 * themes.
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

const BOX = 'textarea[aria-label="Message"]'
const FILES = '[data-slot="composer-files"] li'
const ABOUT = '[data-slot="composer-about"] li'

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'composer-mention',
    css: join(import.meta.dirname, 'composer-mention.css'),
    entry: join(import.meta.dirname, 'composer-box-fixture.tsx'),
    plugins: [linguiPlugin, basaltSource],
    theme: 'light',
  })
})

async function open(): Promise<LayoutPage> {
  const page = await openDocument(html, PHONE, { pointer: 'coarse' })
  await page.raw.waitForSelector(BOX)
  return page
}

type Given = { name: string; bytes: number }

/** A paste or a drop as Chrome dispatches it, with a real `DataTransfer`. */
const give = (page: LayoutPage, how: 'paste' | 'drop', files: Given[], text = ''): Promise<void> =>
  page.raw.evaluate(
    ({ how, files, text, box }) => {
      const data = new DataTransfer()
      for (const { name, bytes } of files)
        data.items.add(new File(['x'.repeat(bytes)], name, { type: 'image/png' }))
      if (text !== '') data.setData('text/plain', text)
      const init = { bubbles: true, cancelable: true }
      const target = document.querySelector(box)!
      if (how === 'paste') {
        target.dispatchEvent(new ClipboardEvent('paste', { ...init, clipboardData: data }))
        return
      }
      for (const type of ['dragover', 'drop'])
        target.dispatchEvent(new DragEvent(type, { ...init, dataTransfer: data }))
    },
    { how, files, text, box: BOX },
  )

const texts = (page: LayoutPage, selector: string): Promise<string[]> =>
  page.raw.locator(selector).allTextContents()

const overflow = (page: LayoutPage): Promise<number> =>
  page.raw.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)

layout('composer at phone width', () => {
  test('the draft goes out, comes back to its chat and takes a dead key', async () => {
    const page = await open()
    const { raw } = page
    await raw.click(BOX)
    const cdp = await raw.context().newCDPSession(raw)
    await cdp.send('Input.imeSetComposition', { text: '^', selectionStart: 1, selectionEnd: 1 })
    await cdp.send('Input.insertText', { text: 'ê' })
    await raw.keyboard.type('tre')
    await raw.waitForFunction(
      () => document.querySelector('[data-testid="kept"]')?.textContent === 'être',
    )
    await raw.keyboard.type(' ou')
    await raw.click('[data-testid="switch"]')
    expect(await raw.inputValue(BOX)).toBe('')
    await raw.click('[data-testid="switch"]')
    expect(await raw.inputValue(BOX)).toBe('être ou')
  })

  test('three lines at rest', async () => {
    const page = await open()
    expect((await page.raw.locator(BOX).boundingBox())?.height).toBe(72)
  })

  test('pasted and dropped pictures attach; text wins over a picture; a big one is refused', async () => {
    const page = await open()
    await give(page, 'paste', [{ name: 'shot.png', bytes: 10 }])
    await give(page, 'drop', [{ name: 'a-long-photo-name-from-the-camera-roll.png', bytes: 20 }])
    await give(page, 'paste', [{ name: 'cell.png', bytes: 30 }], 'A1')
    await give(page, 'drop', [{ name: 'big.png', bytes: 2000 }])
    await page.raw.waitForSelector('[data-slot="composer-refused"] span')
    expect(await texts(page, FILES)).toEqual([
      'shot.png',
      'a-long-photo-name-from-the-camera-roll.png',
    ])
    expect(await texts(page, '[data-slot="composer-refused"] span')).toEqual([
      'big.png is over 1,000 B.',
    ])
    expect(await overflow(page)).toBe(0)
    const shots = process.env['COMPOSER_SHOTS']
    if (shots === undefined) return
    await page.raw.fill(BOX, 'Why did the margin drop in May?')
    for (const theme of ['light', 'dark']) {
      await page.raw.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
      await page.raw.locator('[data-slot="composer"]').screenshot({
        path: `${shots}/composer-${theme}.png`,
        animations: 'disabled',
      })
    }
  })

  test('the app’s list shows its states, holds the send and fits', async () => {
    const page = await open()
    const { raw } = page
    await raw.click('[data-testid="switch"]')
    await raw.fill(BOX, 'What do these show?')
    const send = raw.getByRole('button', { name: 'Send' })
    expect(await send.isDisabled()).toBe(true)
    expect(await overflow(page)).toBe(0)
    const thumb = raw.locator(`${FILES} [data-slot="photo"][data-image]`)
    await thumb.waitFor()
    expect(await thumb.boundingBox()).toMatchObject({ width: 32, height: 32 })
    const shots = process.env['COMPOSER_SHOTS']
    if (shots !== undefined)
      for (const theme of ['light', 'dark']) {
        await raw.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme)
        await raw.locator('[data-slot="composer"]').screenshot({
          path: `${shots}/composer-states-${theme}.png`,
          animations: 'disabled',
        })
      }
    await raw.getByRole('button', { name: 'Retry whiteboard.png' }).click()
    await raw
      .getByRole('button', { name: 'Remove a-long-photo-name-from-the-camera-roll.png' })
      .click()
    expect(await send.isDisabled()).toBe(false)
  })

  test('Backspace in the empty box takes a chip off', async () => {
    const page = await open()
    expect(await page.raw.locator(ABOUT).count()).toBe(2)
    expect(await overflow(page)).toBe(0)
    await page.raw.click(BOX)
    await page.raw.keyboard.press('Backspace')
    expect(await texts(page, ABOUT)).toEqual(['Revenue, last 30 days'])
  })
})
