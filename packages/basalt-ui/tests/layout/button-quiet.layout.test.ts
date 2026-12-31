/**
 * `Button variant="quiet"` on the playground's `/kit/forms/buttons` page with a mouse: no border,
 * shadow or outline at rest, a 1 px inset frame on hover and on keyboard focus, and the same box in
 * all three. Asserted in real Chrome because happy-dom has no computed style.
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
  if (ready) server = servePlayground('button-quiet')
}, BUILD_BUDGET_MS)

afterAll(() => server?.stop())

layout('Button variant="quiet"', () => {
  test('a frame on hover and keyboard focus, none at rest', async () => {
    const page = await openDocument(
      '<!doctype html><html><body></body></html>',
      { name: 'desktop', width: 1280, height: 800 },
      { pointer: 'fine' },
    )
    await page.raw.goto(new URL('/kit/forms/buttons', server!.url).href)
    const button = page.raw.getByRole('button', { name: 'Undo' }).first()
    await button.waitFor()
    await page.settle()
    const read = () =>
      button.evaluate((el) => {
        const style = getComputedStyle(el)
        const box = el.getBoundingClientRect()
        return {
          shadow: style.boxShadow,
          border: style.borderTopWidth,
          outline: style.outlineStyle,
          width: box.width,
          height: box.height,
        }
      })
    const rest = await read()
    await button.hover()
    await page.settle()
    const hover = await read()
    await page.raw.mouse.move(0, 0)
    // Keyboard focus: Tab forward from the button before it, so `:focus-visible` matches.
    await button.focus()
    await page.raw.keyboard.press('Shift+Tab')
    await page.raw.keyboard.press('Tab')
    await page.settle()
    const focus = await read()
    expect(rest.border).toBe('0px')
    expect(rest.outline).toBe('none')
    expect(rest.shadow).not.toContain('inset')
    for (const framed of [hover, focus]) {
      expect(framed.shadow).toContain('0px 0px 0px 1px inset')
      expect(framed.width).toBe(rest.width)
      expect(framed.height).toBe(rest.height)
    }
    expect(focus.outline).toBe('solid')
  })
})
