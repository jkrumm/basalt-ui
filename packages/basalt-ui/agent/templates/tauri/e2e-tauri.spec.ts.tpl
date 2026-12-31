/**
 * The desktop shell's browser checks: focus returns after an overlay, every control is reachable at the
 * window's minimum width, visits do not grow the page and no route change calls `Element.animate`.
 * A browser does not see WKWebView's memory: `src-tauri/memory-visits.sh` does.
 */
import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { ux } from 'basalt-ui/testing'

/** The window's minimum width (`min_inner_size` in `src-tauri/src/window.rs`). */
const MIN_WIDTH = 720

/** The routes the page links to, the start page first; a second, unknown one where there is only one. */
async function routes(page: Page): Promise<string[]> {
  // The shell mounts after the document loads.
  await page.locator('a[href^="/"]').first().waitFor()
  const links = await page
    .locator('a[href^="/"]')
    .evaluateAll((elements) => elements.map((el) => el.getAttribute('href') ?? '/'))
  const found = [...new Set(['/', ...links])]
  return found.length > 1 ? found : [...found, '/__tour__']
}

/** A client-side route change, as a click in the app makes it: no document load. */
async function go(page: Page, href: string): Promise<void> {
  const link = page.locator(`a[href="${href}"]`).first()
  if (await link.isVisible()) await link.click()
  else {
    await page.evaluate((to) => {
      history.pushState({}, '', to)
      dispatchEvent(new PopStateEvent('popstate'))
    }, href)
  }
  await expect(page).toHaveURL((url) => url.pathname === href.split('?')[0])
  // The new screen loads its chunk, mounts and starts what arrives with it.
  await page.waitForTimeout(500)
}

test('no route change calls Element.animate', async ({ page }) => {
  await page.addInitScript(() => {
    const calls: string[] = []
    Object.assign(window, { animateCalls: calls })
    const animate = Element.prototype.animate
    Element.prototype.animate = function (this: Element, ...args: Parameters<typeof animate>) {
      calls.push(
        `${this.tagName.toLowerCase()}.${this.getAttribute('data-slot') ?? this.className}`,
      )
      return animate.apply(this, args)
    }
  })
  await page.goto('/')
  const found = await routes(page)
  const calls = () =>
    page.evaluate(() => (window as unknown as { animateCalls: string[] }).animateCalls)
  await page.evaluate(() => {
    ;(window as unknown as { animateCalls: string[] }).animateCalls.length = 0
  })
  for (const href of [...found.slice(1), '/']) {
    await go(page, href)
  }
  expect(await calls(), 'Element.animate keeps removed screens in WKWebView').toEqual([])
})

test('focus returns to what opened an overlay', async ({ page }) => {
  await page.goto('/')
  let checked = 0
  for (const href of await routes(page)) {
    await go(page, href)
    for (const kind of ['dialog', 'menu', 'listbox']) {
      const open = `[aria-haspopup="${kind}"]:visible`
      if ((await page.locator(open).count()) === 0) continue
      // `ux.focusReturns` takes a CSS selector, so mark the first visible one.
      await page
        .locator(open)
        .first()
        .evaluate((el, name) => el.setAttribute('data-ux-open', name), kind)
      await ux.focusReturns(page, { open: `[data-ux-open="${kind}"]` })
      checked++
    }
  }
  test.skip(checked === 0, 'the app has no overlay yet')
})

test('every control is reachable at the minimum window width', async ({ page }) => {
  await page.goto('/')
  for (const href of await routes(page)) {
    if (href === '/__tour__') continue
    await page.goto(href)
    await ux.reachableAt(page, { width: MIN_WIDTH })
  }
})

test('visits do not grow the page', async ({ page }) => {
  await page.goto('/')
  const [start = '/', other = '/__tour__'] = await routes(page)
  await ux.visitsDoNotGrow(page, {
    visit: async () => {
      await go(page, other)
      await go(page, start)
    },
  })
})
