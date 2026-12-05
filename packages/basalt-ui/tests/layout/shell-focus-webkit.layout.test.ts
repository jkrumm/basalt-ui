/**
 * The focus the shell hands to main after a navigation, in WebKit (Issue 5002). WebKit focuses no
 * link on a tap, so focus stays on `<body>`, the shell moves it to main, and WebKit matches
 * `:focus-visible` for that programmatic focus: without a mark, a ring around the whole page. Chromium
 * focuses the tapped link and shows none of this, so these tests drive Playwright's own WebKit. The
 * harness's Chromium page only gives the fixture's address.
 *
 * Safari focuses no link on a tap; Playwright's WebKit for Linux, which CI runs, does. Every page here
 * prevents a link's `mousedown`, so both builds leave focus where an iPhone leaves it.
 *
 * Each tap starts on a fresh page: WebKit stops matching `:focus-visible` once anything has taken
 * focus by a click, which would hide the defect for every later tap.
 *
 * v3 only: the 2.x oracle has no section bar.
 */
import { acquireShellTarget } from './shell-target'
import { afterAll, beforeAll, describe, expect, test } from 'bun:test'
import { devices } from 'playwright-core'
import type { Browser, Page } from 'playwright-core'
import { launchWebkit } from '../quality/webkit/webkit'
import { LAYOUT_TARGET } from './shell-slots'
import type { FixtureSpec } from './fixture/spec'
import { CLOSE_BUDGET_MS, closeLayoutSuite, initLayoutSuite, openFixture } from './harness'
import { slot } from './harness/slots'

acquireShellTarget()
const ready = await initLayoutSuite()
const suite = ready && LAYOUT_TARGET === 'v3' ? describe : describe.skip

const BAR = slot('shell-phone-bar')

const page = (key: string, label: string) => ({ key, label })

/** Three single-page slots (links), one section of two (a drawer) and one behind More. */
const spec: FixtureSpec = {
  sections: [
    { label: 'Home', items: [{ ...page('home', 'Home'), active: true }] },
    { label: 'Cards', items: [page('cards', 'Cards')] },
    { label: 'Table', items: [page('table', 'Table')] },
    { label: 'Kit', items: [page('kit-a', 'Kit one'), page('kit-b', 'Kit two')] },
    { label: 'Solo', items: [page('solo', 'Solo page')] },
  ],
  bodyHeight: 2000,
}

/** Each way to a page from the bar: its taps, in order. */
const ENTRIES = [
  { name: 'a single-page slot', taps: [`${BAR} a[aria-label^="Cards"]`], path: '/cards' },
  { name: 'the next single-page slot', taps: [`${BAR} a[aria-label^="Table"]`], path: '/table' },
  {
    name: 'a drawer row',
    taps: [`${BAR} button[aria-label^="Kit"]`, 'a:has-text("Kit two"):visible'],
    path: '/kit-b',
  },
  {
    name: 'a link behind More',
    taps: [slot('shell-phone-more'), 'a:has-text("Solo page"):visible'],
    path: '/solo',
  },
] as const

type Main = { focused: boolean; scrolls: boolean; outline: string }

const readMain = (p: Page): Promise<Main> =>
  p.evaluate(() => {
    const main = document.getElementById('shell-main')
    if (main === null) throw new Error('LAYOUT: no #shell-main')
    return {
      focused: document.activeElement === main,
      scrolls: main.scrollHeight > main.clientHeight,
      outline: getComputedStyle(main).outlineStyle,
    }
  })

suite('main takes focus after a navigation, in WebKit on a phone', () => {
  let browser: Browser
  let url = ''

  beforeAll(async () => {
    url = (await openFixture(spec)).raw.url()
    browser = await launchWebkit()
  }, 120_000)

  async function onFixture(run: (p: Page) => Promise<void>): Promise<void> {
    const context = await browser.newContext({ ...devices['iPhone 15'], reducedMotion: 'reduce' })
    try {
      const p = await context.newPage()
      await p.goto(url)
      await p.waitForFunction(() => typeof window.basaltMountFixture === 'function')
      await p.evaluate((s) => window.basaltMountFixture(s as FixtureSpec), spec)
      await p.waitForSelector(BAR)
      await p.evaluate(() => {
        document.addEventListener(
          'mousedown',
          (event) => {
            if ((event.target as Element).closest('a') === null) return
            event.preventDefault()
            // What Safari does instead of focusing the link: whatever held focus loses it.
            ;(document.activeElement as HTMLElement | null)?.blur()
          },
          true,
        )
      })
      await run(p)
    } finally {
      await context.close()
    }
  }

  const arrived = async (p: Page, path: string): Promise<void> => {
    await p.waitForFunction((to) => window.basaltNavigations.includes(to), path)
    await p.waitForFunction(() => document.activeElement?.id === 'shell-main')
  }

  for (const entry of ENTRIES) {
    test(`a tap on ${entry.name} focuses main and draws no ring`, async () => {
      await onFixture(async (p) => {
        for (const target of entry.taps) await p.locator(target).first().tap()
        await arrived(p, entry.path)
        expect(await readMain(p)).toEqual({ focused: true, scrolls: true, outline: 'none' })
      })
    })
  }

  test('the same link activated by keyboard draws the ring', async () => {
    await onFixture(async (p) => {
      // Enter on a focused link, then the link is left as a tap leaves it, so main takes the focus.
      await p.evaluate((sel) => {
        const link = document.querySelector<HTMLElement>(sel)
        link?.addEventListener('click', () => link.blur(), { once: true })
        link?.focus()
      }, ENTRIES[0].taps[0])
      await p.keyboard.press('Enter')
      await arrived(p, ENTRIES[0].path)
      expect(await readMain(p)).toEqual({ focused: true, scrolls: true, outline: 'solid' })
    })
  })

  afterAll(async () => {
    await browser?.close()
  })
})

afterAll(closeLayoutSuite, CLOSE_BUDGET_MS)
