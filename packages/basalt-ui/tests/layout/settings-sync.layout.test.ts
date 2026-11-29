/**
 * The playground's synced preferences end to end (rc-foundation-state): `/settings` Preferences runs
 * `createSyncedState` on a stand-in server (`apps/playground/src/demo/settings-server.ts`) whose row
 * lives apart from the client's mirror. In the built app: a change shows Saving then Saved, a second
 * tab shows it, a reload with the mirror removed paints the server's value, and a refused save rolls
 * the switch back, says Not saved and saves on Retry.
 * `apps/playground/dist` is built by `make check` and CI before the layout suite.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { chromium } from 'playwright-core'
import type { Browser, Page } from 'playwright-core'
import { existsSync } from 'node:fs'
import { join, resolve, sep } from 'node:path'
import { readTestBrowser, testBrowserOptions } from '../support/test-browser'

const APP = resolve(import.meta.dir, '../../../../apps/playground')
const dist = join(APP, 'dist')
const MIRROR = 'basalt:demo:settings'
const WAIT = { timeout: 5_000 }

let server: ReturnType<typeof Bun.serve> | null = null
let browser: Browser | null = null
const BUILD_BUDGET_MS = 360_000
beforeAll(async () => {
  browser = await chromium.launch(testBrowserOptions(readTestBrowser()))
  if (!existsSync(join(dist, 'index.html'))) {
    const build = Bun.spawnSync(['bun', '--filter', '@basalt-ui/playground', 'build'], {
      cwd: resolve(APP, '../..'),
      stdout: 'pipe',
      stderr: 'pipe',
    })
    if (build.exitCode !== 0)
      throw new Error(`settings-sync: the playground did not build:\n${build.stderr.toString()}`)
  }
  server = Bun.serve({
    port: 0,
    async fetch(request) {
      const path = decodeURIComponent(new URL(request.url).pathname)
      const target = resolve(dist, `.${path}`)
      if (target !== dist && !target.startsWith(dist + sep))
        return new Response('', { status: 404 })
      const asset = Bun.file(target)
      if (path !== '/' && (await asset.exists())) return new Response(asset)
      if (/\.[a-z0-9]+$/i.test(path)) return new Response('', { status: 404 })
      return new Response(Bun.file(join(dist, 'index.html')), {
        headers: { 'content-type': 'text/html' },
      })
    },
  })
}, BUILD_BUDGET_MS)
afterAll(async () => {
  server?.stop(true)
  await browser?.close()
}, 30_000)

const url = (search = ''): string =>
  `http://localhost:${server!.port}/settings?section=preferences${search}`
const status = (page: Page) => page.locator('[data-shot="preferences"] output')
const toggle = (page: Page, name: string) => page.getByRole('switch', { name })
const checked = async (page: Page, name: string): Promise<boolean> =>
  (await toggle(page, name).getAttribute('aria-checked')) === 'true'

async function open(page: Page, search = ''): Promise<void> {
  await page.goto(url(search))
  await toggle(page, 'Weekly digest').waitFor(WAIT)
}

async function until(read: () => Promise<boolean>, what: string): Promise<void> {
  const end = Date.now() + WAIT.timeout
  while (Date.now() < end) {
    if (await read()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error(`settings-sync: timed out waiting for ${what}`)
}

describe('synced settings on the built playground', () => {
  test('a change saves, shows in a second tab and survives a reload with no mirror', async () => {
    const context = await browser!.newContext({ reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      await open(page)
      expect(await checked(page, 'Weekly digest')).toBe(true)
      await toggle(page, 'Weekly digest').click()
      await until(async () => (await status(page).textContent()) === 'Saving', 'Saving')
      await until(async () => (await status(page).textContent()) === 'Saved', 'Saved')
      expect(await checked(page, 'Weekly digest')).toBe(false)

      // A second tab reads the mirror at once, and follows the first tab's next change live.
      const other = await context.newPage()
      await open(other)
      expect(await checked(other, 'Weekly digest')).toBe(false)
      await toggle(page, 'Reduce motion').click()
      await until(() => checked(other, 'Reduce motion'), 'the second tab to follow')

      // With the mirror gone the value can only come from the stand-in server.
      await until(async () => (await status(page).textContent()) === 'Saved', 'Saved again')
      await page.evaluate((key) => localStorage.removeItem(key), MIRROR)
      await page.reload()
      await toggle(page, 'Weekly digest').waitFor(WAIT)
      expect(await checked(page, 'Weekly digest')).toBe(false)
      expect(await checked(page, 'Reduce motion')).toBe(true)
    } finally {
      await context.close()
    }
  }, 30_000)

  test('a refused save rolls back, says Not saved, and Retry saves it', async () => {
    const context = await browser!.newContext({ reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      await open(page, '&refuse=true')
      expect(await checked(page, 'Weekly digest')).toBe(true)
      await toggle(page, 'Weekly digest').click()
      await until(async () => (await status(page).textContent()) === 'Not saved', 'Not saved')
      expect(await checked(page, 'Weekly digest')).toBe(true)
      await page.getByRole('button', { name: 'Retry' }).click()
      expect(await checked(page, 'Weekly digest')).toBe(false)
      await until(async () => (await status(page).textContent()) === 'Saved', 'Saved')
      expect(await checked(page, 'Weekly digest')).toBe(false)
      expect(await page.getByRole('button', { name: 'Retry' }).count()).toBe(0)
    } finally {
      await context.close()
    }
  }, 30_000)
})
