/**
 * One action declared on a table reaches every place it applies (rc-actions): on the tour's
 * `/table` page the Bookings table declares "Make rule" once, with a chord, and it shows in the
 * row's "..." menu and its right-click menu with the chord printed, in the command palette under
 * the table's label while a row is the reader's, and its chord runs it on that row.
 *
 * It serves `apps/playground/dist`, which `make check` and CI build before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { existsSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openDocument } from './harness'
import type { LayoutPage, Viewport } from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip
afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const DIST = resolve(import.meta.dir, '../../../../apps/playground/dist')
const DESKTOP: Viewport = { name: 'desktop', width: 1440, height: 900 }
/** An app build takes about 20 s on a runner; the hook declares its own budget. */
const BUILD_BUDGET_MS = 360_000

let server: ReturnType<typeof Bun.serve> | undefined

beforeAll(() => {
  if (!ready) return
  if (!existsSync(join(DIST, 'index.html'))) {
    const build = Bun.spawnSync(['bun', '--filter', '@basalt-ui/playground', 'build'], {
      cwd: resolve(DIST, '../../..'),
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0 || !existsSync(join(DIST, 'index.html'))) {
      throw new Error(`row-actions: the playground did not build:\n${build.stderr.toString()}`)
    }
  }
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname)
      const target = resolve(DIST, `.${path}`)
      if (target !== DIST && !target.startsWith(DIST + sep))
        return new Response('', { status: 404 })
      const asset = Bun.file(target)
      if (path !== '/' && (await asset.exists())) return new Response(asset)
      if (/\.[a-z0-9]+$/i.test(path)) return new Response('', { status: 404 })
      return new Response(Bun.file(join(DIST, 'index.html')), {
        headers: { 'content-type': 'text/html' },
      })
    },
  })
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
