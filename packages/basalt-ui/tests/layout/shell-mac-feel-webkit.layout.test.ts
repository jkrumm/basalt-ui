/**
 * The scrollbars of a native window in WebKit, the engine a Mac webview draws with: nothing of the
 * web build's thin bar applies. The harness's Chromium page only gives the fixture's address.
 */
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { join } from 'node:path'
import type { Browser } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import type { ShellChrome } from '../../src/shell/contract'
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

const ready = await initLayoutSuite()
const layout = ready ? describe : describe.skip

type Bar = { width: string; gutter: string; pseudo: string }

layout('the scrollbars of the shell, in WebKit', () => {
  let browser: Browser
  let url = ''

  beforeAll(async () => {
    const path = serveDocument(
      await compileFixtureDocument({
        name: 'shell-mac-feel',
        css: join(import.meta.dirname, 'shell-mac-feel.css'),
        entry: join(import.meta.dirname, 'shell-mac-feel-fixture.tsx'),
      }),
    )
    const spec = { sections: [], chrome: 'web' } as unknown as FixtureSpec
    url = (await openFixture(spec, DESKTOP_1440, path, 'reduce', 'fine')).raw.url()
    browser = await launchWebkit()
  }, 120_000)

  afterAll(async () => {
    await browser?.close()
    await closeLayoutSuite()
  }, CLOSE_BUDGET_MS)

  async function read(chrome: ShellChrome): Promise<Bar> {
    const context = await browser.newContext({ viewport: DESKTOP_1440, reducedMotion: 'reduce' })
    try {
      const page = await context.newPage()
      await page.goto(url)
      await page.waitForFunction(() => typeof window.basaltMountFixture === 'function')
      await page.evaluate((c) => window.basaltMountFixture({ sections: [], chrome: c }), chrome)
      await page.waitForSelector('[data-testid="scroll"]')
      return await page.evaluate(() => {
        const el = document.querySelector('[data-testid="scroll"]')
        if (el === null) throw new Error('no scroll area')
        const style = getComputedStyle(el)
        return {
          width: style.getPropertyValue('scrollbar-width'),
          gutter: style.getPropertyValue('scrollbar-gutter'),
          pseudo: getComputedStyle(el, '::-webkit-scrollbar').width,
        }
      })
    } finally {
      await context.close()
    }
  }

  test("under native-overlay they are the system's", async () => {
    const bar = await read('native-overlay')
    expect(bar.width).toBe('auto')
    expect(bar.gutter).toBe('auto')
    expect(bar.pseudo).not.toBe('9px')
  })

  test('on the web they stay thin', async () => {
    const bar = await read('web')
    expect(bar.width).toBe('thin')
    expect(bar.gutter).toBe('stable')
  })
})
