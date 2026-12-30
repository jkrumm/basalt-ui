/**
 * A `reach: 'page'` command in real Chrome: after a click on the rail link of the page already open,
 * focus is in the rail and the page key still runs.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import {
  CLOSE_BUDGET_MS,
  DEFINE_PROCESS_ENV,
  DESKTOP_1440,
  closeLayoutSuite,
  compileFixtureDocument,
  initLayoutSuite,
  openDocument,
} from './harness'

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)

const FIXTURE_DIR = join(import.meta.dirname, 'fixture')

let html = ''
beforeAll(async () => {
  if (!ready) return
  html = await compileFixtureDocument({
    name: 'page-keys',
    css: join(FIXTURE_DIR, 'page-keys.css'),
    entry: join(FIXTURE_DIR, 'page-keys-fixture.tsx'),
    define: DEFINE_PROCESS_ENV,
    theme: 'light',
  })
})

layout('page keys', () => {
  test('a page key runs after a click on the rail link of the open page', async () => {
    const page = await openDocument(html, DESKTOP_1440, { pointer: 'fine' })
    await page.raw.click('[data-slot="shell-rail"] a[href="/"]')
    await page.settle()
    const focus = await page.raw.evaluate(() => ({
      tag: document.activeElement?.tagName,
      area: document.activeElement?.closest('[data-area]')?.getAttribute('data-area') ?? null,
    }))
    expect(focus).toEqual({ tag: 'A', area: null })
    await page.raw.keyboard.press('x')
    await page.settle()
    expect(await page.raw.textContent('[data-testid="rated"]')).toBe('1')
  })
})
