/**
 * One action declared on a table reaches every place it applies (rc-actions): on the tour's
 * `/table` page the Bookings table declares "Make rule" once, with a chord, and it shows in the
 * row's "..." menu and its right-click menu with the chord printed, in the command palette under
 * the table's label while a row is the reader's, and its chord runs it on that row.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage, Viewport } from './harness'
import { BUILD_BUDGET_MS, servePlayground } from './playground-dist'
import type { PlaygroundServer } from './playground-dist'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const DESKTOP: Viewport = { name: 'desktop', width: 1440, height: 900 }

let server: PlaygroundServer | undefined

beforeAll(() => {
  if (ready) server = servePlayground('row-actions')
}, BUILD_BUDGET_MS)

afterAll(() => server?.stop(true))

/** The Bookings table is the page's first; its first data row. */
const ROW = '[data-slot="table-root"] tbody [data-slot="table-row"]'

layout('a table row action declared once', () => {
  test('is in the "..." menu, the right-click menu and the palette, and its chord runs it', async () => {
    const page: LayoutPage = await openDocument(
      '<!doctype html><html><body></body></html>',
      DESKTOP,
    )
    const raw = page.raw
    await raw.goto(new URL('/table', server!.url).href)
    const row = raw.locator(ROW).first()
    await row.waitFor()
    const rowText = await row.innerText()

    const menuItem = raw.locator('[role="menuitem"]', { hasText: 'Make rule' })
    // The "..." menu prints the chord beside the label.
    await row.locator('[data-slot="table-actions"] button').click()
    await menuItem.waitFor()
    expect(await menuItem.locator('[data-slot="chord-keys"] [data-slot="kbd"]').count()).toBe(3)
    await raw.keyboard.press('Escape')
    await menuItem.waitFor({ state: 'hidden' })

    // The right-click menu draws the same rows.
    await row.click({ button: 'right' })
    await menuItem.waitFor()
    expect(await menuItem.locator('[data-slot="chord-keys"]').count()).toBe(1)
    await raw.keyboard.press('Escape')
    await menuItem.waitFor({ state: 'hidden' })

    // With the row as the reader's, the palette lists the action under the table's label.
    await row.focus()
    await raw.keyboard.press('ControlOrMeta+k')
    const option = raw.locator('[data-slot="command-palette"] [data-slot="option-row"]', {
      hasText: 'Make rule',
    })
    await option.waitFor()
    const groups = await raw
      .locator('[data-slot="command-palette"]')
      .evaluate((el) => el.textContent ?? '')
    expect(groups).toContain('Bookings')
    await raw.keyboard.press('Escape')
    await option.waitFor({ state: 'hidden' })

    // Its chord runs it on that row.
    await row.focus()
    await raw.keyboard.press('ControlOrMeta+Shift+U')
    const output = raw.locator('output', { hasText: 'Rule created for ' })
    await output.waitFor()
    const name = (await output.innerText()).replace('Rule created for ', '').trim()
    expect(name.length).toBeGreaterThan(0)
    expect(rowText).toContain(name)
  })
})
